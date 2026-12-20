import { Platform } from 'react-native';

import { parseDateInput } from '@/lib/date-input';

/** Days before the due date, largest first, so the screen reads in time order. */
export const REMINDER_OFFSETS = [7, 3, 1, 0] as const;

/** Morning is when an elderly user is most likely to act on it. */
export const REMINDER_HOUR = 9;

const CHANNEL_ID = 'due-reminders';

type NotificationsModule = typeof import('expo-notifications');

let modulePromise: Promise<NotificationsModule> | null = null;

/**
 * Expo Go on Android warns about push support as soon as expo-notifications is imported.
 * Saaradhi only schedules local reminders, so load the module on first use instead of at start.
 */
function notifications(): Promise<NotificationsModule> {
  if (!modulePromise) {
    modulePromise = import('expo-notifications').then((mod) => {
      // Without a handler a due-date reminder is silently dropped while the app is open.
      mod.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: false,
          shouldSetBadge: false,
        }),
      });
      return mod;
    });
  }
  return modulePromise;
}

async function ensureChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  const Notifications = await notifications();
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Due dates',
    importance: Notifications.AndroidImportance.HIGH,
  });
}

/** False means the OS refused; the screen must say so instead of pretending a reminder exists. */
export async function askReminderPermission(): Promise<boolean> {
  try {
    await ensureChannel();
    const Notifications = await notifications();
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    const asked = await Notifications.requestPermissionsAsync();
    return asked.granted;
  } catch {
    return false;
  }
}

export async function cancelReminders(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  try {
    const Notifications = await notifications();
    await Promise.all(
      ids.map(async (id) => {
        try {
          await Notifications.cancelScheduledNotificationAsync(id);
        } catch {
          // Already fired or gone; nothing left to cancel.
        }
      }),
    );
  } catch {
    // Notification module unavailable; nothing to cancel.
  }
}

/** Guest privacy promise: deleting all data must also stop every future reminder. */
export async function cancelAllReminders(): Promise<void> {
  try {
    const Notifications = await notifications();
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    // No notification module available (for example on web); nothing to cancel.
  }
}

export interface ReminderContent {
  title: string;
  body: string;
}

export interface SyncRemindersInput {
  noticeId: string;
  dueDate: string | null;
  /** The offsets the user wants, as shown on the guide screen. */
  offsets: number[];
  /** Ids already scheduled for this notice; they are replaced, not added to. */
  previousIds: string[];
  content: (daysBefore: number, dueDate: string) => ReminderContent;
}

export interface ReminderSchedule {
  offsets: number[];
  ids: string[];
}

function reminderDate(dueDate: string, daysBefore: number): Date | null {
  const normalized = parseDateInput(dueDate);
  if (!normalized) return null;
  const [year, month, day] = normalized.split('-').map(Number);
  if (!year || !month || !day) return null;
  // Local time, because a reminder at 09:00 UTC would be the middle of the night here.
  const date = new Date(year, month - 1, day - daysBefore, REMINDER_HOUR, 0, 0, 0);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * The default reminder offsets that still fall in the future for a due date. Past offsets are
 * skipped so a notice due tomorrow does not silently fail or ask for a pointless notification.
 */
export function upcomingReminderOffsets(dueDate: string | null, now = new Date()): number[] {
  if (!dueDate) return [];
  return REMINDER_OFFSETS.filter((daysBefore) => {
    const date = reminderDate(dueDate, daysBefore);
    return date !== null && date.getTime() > now.getTime();
  });
}

export interface AutoScheduleInput {
  noticeId: string;
  dueDate: string | null;
  previousIds: string[];
  content: (daysBefore: number, dueDate: string) => ReminderContent;
}

/**
 * Automatic deadline reminders: T-7, T-3, T-1 and the due day at 9 in the morning, derived from
 * the due date the user confirmed. Returns null when notification permission was refused.
 */
export async function autoScheduleReminders(input: AutoScheduleInput): Promise<ReminderSchedule | null> {
  const offsets = upcomingReminderOffsets(input.dueDate);
  if (!input.dueDate || offsets.length === 0) {
    await cancelReminders(input.previousIds);
    return { offsets: [], ids: [] };
  }
  return syncReminders({ ...input, offsets });
}

/**
 * Replaces this notice's reminders with exactly `offsets`. Returns null when permission was
 * refused, and keeps only the offsets that actually got a notification (past dates are dropped).
 */
export async function syncReminders(input: SyncRemindersInput): Promise<ReminderSchedule | null> {
  const dueDate = input.dueDate;
  if (!dueDate || input.offsets.length === 0) {
    await cancelReminders(input.previousIds);
    return { offsets: [], ids: [] };
  }

  const granted = await askReminderPermission();
  if (!granted) return null;

  await cancelReminders(input.previousIds);

  let Notifications: NotificationsModule;
  try {
    Notifications = await notifications();
  } catch {
    return null;
  }

  const ids: string[] = [];
  const offsets: number[] = [];
  for (const daysBefore of input.offsets) {
    const date = reminderDate(dueDate, daysBefore);
    if (!date || date.getTime() <= Date.now()) continue;
    try {
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          ...input.content(daysBefore, dueDate),
          sound: false,
          data: { noticeId: input.noticeId, url: `/my-notice/${encodeURIComponent(input.noticeId)}` },
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL_ID },
      });
      ids.push(id);
      offsets.push(daysBefore);
    } catch {
      // One failed reminder must not wipe out the others.
    }
  }

  return { offsets, ids };
}

/**
 * Opens the saved notice when the user taps a due-date reminder. The module stays lazy-loaded so
 * Expo Go does not warn about push support at startup. Returns a cleanup function.
 */
export async function subscribeNotificationResponses(
  onNoticeId: (noticeId: string) => void,
): Promise<() => void> {
  if (Platform.OS === 'web') return () => {};
  let Notifications: NotificationsModule;
  try {
    Notifications = await notifications();
  } catch {
    return () => {};
  }

  const handle = (response: import('expo-notifications').NotificationResponse | null) => {
    if (!response) return;
    const data = response.notification.request.content.data as { noticeId?: unknown } | undefined;
    const noticeId = typeof data?.noticeId === 'string' ? data.noticeId : null;
    // Clear first so a cold start does not open the same notice again on every re-render.
    Notifications.clearLastNotificationResponse();
    if (noticeId) onNoticeId(noticeId);
  };

  handle(Notifications.getLastNotificationResponse());
  const subscription = Notifications.addNotificationResponseReceivedListener((response) => handle(response));
  return () => subscription.remove();
}
