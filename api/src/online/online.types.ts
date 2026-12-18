import type { ExtractionFields, Language } from '../extraction/extraction.types.js';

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

export interface OnlineCheckResult {
  /** True only when web search returned results and the model gave an answer. */
  checked: boolean;
  due_status: DueStatus;
  age: NoticeAge;
  legitimacy: Legitimacy;
  /** Short plain-language finding in the user's language. Never notice text. */
  summary: string | null;
  sources: OnlineSource[];
  checked_at: string;
}

export interface OnlineInput {
  fields: ExtractionFields;
  language?: Language;
}
