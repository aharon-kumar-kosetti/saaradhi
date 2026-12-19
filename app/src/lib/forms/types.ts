import type { Language } from '@/types/notice';

export type LocalizedText = Record<Language, string>;

export const FORM_CODES = ['pension', 'ration_card', 'income_certificate'] as const;
export type FormCode = (typeof FORM_CODES)[number];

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
  label: LocalizedText;
  /** Spoken question with a short hint on how to answer. */
  question: LocalizedText;
}

export interface FormTemplate {
  code: FormCode;
  title: LocalizedText;
  subtitle: LocalizedText;
  officialTitle: LocalizedText;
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
