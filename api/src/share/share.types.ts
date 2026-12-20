import type { Language } from '../extraction/extraction.types.js';

export const SHARE_FORM_CODES = ['pension', 'ration_card', 'income_certificate'] as const;
export type ShareFormCode = (typeof SHARE_FORM_CODES)[number];

export function isShareFormCode(value: unknown): value is ShareFormCode {
  return typeof value === 'string' && (SHARE_FORM_CODES as readonly string[]).includes(value);
}

export interface ShareField {
  label: string;
  value: string;
}

export interface ShareInput {
  form_code: ShareFormCode;
  title: string;
  language: Language;
  fields: ShareField[];
  explanation: string[];
  pdf: Buffer;
}

export interface ShareMeta {
  id: string;
  form_code: ShareFormCode;
  title: string;
  language: Language;
  fields: ShareField[];
  explanation: string[];
  created_at: string;
  expires_at: string;
  pdf_bytes: number;
}

export type ShareEditStatus = 'pending' | 'accepted' | 'dismissed';

export interface ShareEditSuggestion {
  id: string;
  submitted_at: string;
  editor_name: string;
  note: string;
  fields: ShareField[];
  status: ShareEditStatus;
}

export interface ShareEditInput {
  editor_name: string;
  note: string;
  fields: ShareField[];
}
