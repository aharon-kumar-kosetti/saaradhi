import type { Language } from '@/types/notice';

export type LocalizedText = Record<Language, string>;

export const FORM_CODES = ['pension', 'ration_card', 'income_certificate'] as const;
export type FormCode = (typeof FORM_CODES)[number];

export const STATE_CODES = ['AP', 'TG'] as const;
export type StateCode = (typeof STATE_CODES)[number];

/** Bilingual letterhead lines printed on AP and Telangana paper forms. */
export interface OfficialLetterhead {
  stateEn: string;
  stateTe: string;
  departmentEn: string;
  departmentTe: string;
  formEn: string;
  formTe: string;
}

/** One numbered section of the paper form; each inner array is one row of boxes. */
export interface FormSection {
  id: string;
  title: LocalizedText;
  titleEn: string;
  titleTe: string;
  rows: string[][];
}

export type FormFieldKind = 'text' | 'digits' | 'number' | 'date' | 'multiline';

export interface FormFieldDef {
  id: string;
  kind: FormFieldKind;
  required: boolean;
  maxLength: number;
  /** Exact number of digits for Aadhaar or mobile; use minDigits/maxDigits for ranges. */
  digits?: number;
  minDigits?: number;
  maxDigits?: number;
  min?: number;
  max?: number;
  uppercase?: boolean;
  pattern?: string;
  /** Printed tick-box choices, for example APL / BPL / AAY on a ration card form. */
  options?: string[];
  label: LocalizedText;
  /** Spoken question with a short hint on how to answer. */
  question: LocalizedText;
}

export interface FormTemplate {
  code: FormCode;
  title: LocalizedText;
  subtitle: LocalizedText;
  officialTitle: LocalizedText;
  /** Printed header per state, so the PDF mirrors the AP or Telangana form. */
  letterhead: Record<StateCode, OfficialLetterhead>;
  sections: FormSection[];
  fields: FormFieldDef[];
  declaration: LocalizedText;
  explanation: LocalizedText;
}

export function localized(text: LocalizedText, language: Language): string {
  return text[language] || text.en;
}

export function isFormCode(value: unknown): value is FormCode {
  return typeof value === 'string' && (FORM_CODES as readonly string[]).includes(value);
}

export function isStateCode(value: unknown): value is StateCode {
  return typeof value === 'string' && (STATE_CODES as readonly string[]).includes(value);
}
