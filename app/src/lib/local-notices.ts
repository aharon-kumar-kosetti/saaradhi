import AsyncStorage from '@react-native-async-storage/async-storage';

import { defaultChecklist, isChecklistItem, type ChecklistItem } from '@/lib/checklist';
import type { StoredOnline } from '@/lib/online';
import type { StoredScam } from '@/lib/scam';
import {
  isDocumentType,
  isFormField,
  type DocumentType,
  type ExtractionFields,
  type ExtractionSource,
  type FieldConfidence,
} from '@/types/extraction';

/** Guest promise: nothing is kept longer than this. */
export const NOTICE_RETENTION_DAYS = 90;

const NOTICES_KEY = 'saaradhi.notices.v1';

export interface LocalNotice {
  id: string;
  createdAt: string;
  fileName: string;
  source: ExtractionSource;
  /** The values the user confirmed, not the raw model output. */
  fields: ExtractionFields;
  confidence: FieldConfidence;
  warnings: string[];
  /** Null means "not checked", which the screen must say out loud. */
  scam: StoredScam | null;
  /** Null means the online search did not run or failed. */
  online?: StoredOnline | null;
  /** Documents to take, editable by the user. */
  checklist: ChecklistItem[];
  /** Scheduled notification ids, so a change replaces them instead of stacking duplicates. */
  reminderIds: string[];
  reminderOffsets: number[];
}

function isLocalNotice(value: unknown): value is LocalNotice {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Partial<LocalNotice>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.createdAt === 'string' &&
    typeof candidate.fileName === 'string' &&
    typeof candidate.source === 'string' &&
    typeof candidate.fields === 'object' &&
    candidate.fields !== null
  );
}

function isFresh(notice: LocalNotice, now: number): boolean {
  const created = Date.parse(notice.createdAt);
  if (Number.isNaN(created)) return false;
  return now - created < NOTICE_RETENTION_DAYS * 24 * 60 * 60 * 1000;
}

async function write(notices: LocalNotice[]): Promise<void> {
  await AsyncStorage.setItem(NOTICES_KEY, JSON.stringify(notices));
}

export async function loadLocalNotices(): Promise<LocalNotice[]> {
  let raw: string | null;
  try {
    raw = await AsyncStorage.getItem(NOTICES_KEY);
  } catch {
    return [];
  }
  if (!raw) return [];

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];

  const now = Date.now();
  // Older saves predate scam, checklist and reminders, so fill the gaps rather than drop them.
  const all = parsed.filter(isLocalNotice).map((notice) => ({
    ...notice,
    fields: {
      ...notice.fields,
      // Older saves have no document type; they were all notices.
      document_type: isDocumentType(notice.fields.document_type)
        ? notice.fields.document_type
        : ('notice' as DocumentType),
      form_fields:
        Array.isArray(notice.fields.form_fields) && notice.fields.form_fields.every(isFormField)
          ? notice.fields.form_fields
          : [],
    },
    scam: notice.scam ?? null,
    online: notice.online ?? null,
    checklist: Array.isArray(notice.checklist) && notice.checklist.every(isChecklistItem)
      ? notice.checklist
      : defaultChecklist(notice.fields.required_documents),
    reminderIds: Array.isArray(notice.reminderIds) ? notice.reminderIds : [],
    reminderOffsets: Array.isArray(notice.reminderOffsets) ? notice.reminderOffsets : [],
  }));
  const fresh = all.filter((notice) => isFresh(notice, now));
  // Drop expired entries now so the 90-day promise holds even if nobody opens the app for months.
  // A disk-full error during opportunistic pruning must not block reading saved notices.
  if (fresh.length !== all.length) {
    try {
      await write(fresh);
    } catch {
      if (__DEV__) console.warn('[local-notices] failed to prune expired notices');
    }
  }
  return fresh;
}

export async function saveLocalNotice(notice: LocalNotice): Promise<LocalNotice[]> {
  const existing = await loadLocalNotices();
  const withoutDuplicate = existing.filter((item) => item.id !== notice.id);
  const next = [notice, ...withoutDuplicate];
  await write(next);
  return next;
}

export async function findLocalNotice(id: string): Promise<LocalNotice | undefined> {
  const notices = await loadLocalNotices();
  return notices.find((notice) => notice.id === id);
}

export async function deleteLocalNotice(id: string): Promise<LocalNotice[]> {
  const remaining = (await loadLocalNotices()).filter((notice) => notice.id !== id);
  await write(remaining);
  return remaining;
}

export function newNoticeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
