import type { Language, NoticeCategory } from '@/types/notice';

/** Mirrors /api/src/extraction/extraction.types.ts. Change both together. */
export const EXTRACTION_FIELDS = [
  'department',
  'category',
  'notice_type',
  'language',
  'amount',
  'due_date',
  'reference_number',
  'urls',
  'required_documents',
] as const;

export type ExtractionFieldName = (typeof EXTRACTION_FIELDS)[number];

export const DOCUMENT_TYPES = ['notice', 'form'] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

/** One box on a form and a short line that says what to write in it, in each app language. */
export interface FormField {
  label: string;
  hint: string;
  hint_te?: string;
  hint_hi?: string;
}

/** What was read off a notice or form. Nothing here is trusted: accuracy is the user's to confirm. */
export interface ExtractionFields {
  document_type: DocumentType | null;
  form_fields: FormField[];
  department: string | null;
  category: NoticeCategory | null;
  notice_type: string | null;
  language: Language | null;
  amount: number | null;
  due_date: string | null;
  reference_number: string | null;
  urls: string[];
  required_documents: string[];
}

export type FieldConfidence = Record<ExtractionFieldName, number>;

export type ExtractionSource = 'gemini' | 'text';

export interface ExtractionResult {
  source: ExtractionSource;
  model: string | null;
  fields: ExtractionFields;
  confidence: FieldConfidence;
  missing: ExtractionFieldName[];
  /** Machine codes only; the app translates them. Never notice text. */
  warnings: string[];
}

export function isDocumentType(value: unknown): value is DocumentType {
  return typeof value === 'string' && (DOCUMENT_TYPES as readonly string[]).includes(value);
}

export function isFormField(value: unknown): value is FormField {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<FormField>;
  const optionalText = (item: unknown): boolean => item === undefined || typeof item === 'string';
  return (
    typeof candidate.label === 'string' &&
    typeof candidate.hint === 'string' &&
    optionalText(candidate.hint_te) &&
    optionalText(candidate.hint_hi)
  );
}

export interface ExtractorStatus {
  configured: boolean;
  model: string | null;
}
