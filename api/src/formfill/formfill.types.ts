export const FORM_FIELD_KINDS = ['text', 'digits', 'number', 'date', 'multiline'] as const;
export type FormFieldKind = (typeof FORM_FIELD_KINDS)[number];

/** What the app sends for one box, so the AI can format the answer for that box. */
export interface FieldSpec {
  kind: FormFieldKind;
  label: string;
  question: string;
  options: string[];
  digits: number | null;
  minDigits: number | null;
  maxDigits: number | null;
  min: number | null;
  max: number | null;
  uppercase: boolean;
}
