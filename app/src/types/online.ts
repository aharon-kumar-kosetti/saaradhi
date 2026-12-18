/** Mirrors /api/src/online/online.types.ts. Change both together. */
export const DUE_STATUSES = ['expired', 'due_soon', 'active', 'unknown'] as const;
export type DueStatus = (typeof DUE_STATUSES)[number];

export const NOTICE_AGES = ['new', 'old', 'unknown'] as const;
export type NoticeAge = (typeof NOTICE_AGES)[number];

export const LEGITIMACY_LABELS = ['legit', 'suspicious', 'fraud', 'unknown'] as const;
export type Legitimacy = (typeof LEGITIMACY_LABELS)[number];

export interface OnlineSource {
  title: string;
  url: string;
}

export interface OnlineResult {
  checked: boolean;
  due_status: DueStatus;
  age: NoticeAge;
  legitimacy: Legitimacy;
  summary: string | null;
  sources: OnlineSource[];
  checked_at: string;
}

export function isOnlineResult(value: unknown): value is OnlineResult {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<OnlineResult>;
  if (typeof candidate.checked !== 'boolean') return false;
  if (!DUE_STATUSES.includes(candidate.due_status as DueStatus)) return false;
  if (!NOTICE_AGES.includes(candidate.age as NoticeAge)) return false;
  if (!LEGITIMACY_LABELS.includes(candidate.legitimacy as Legitimacy)) return false;
  return true;
}
