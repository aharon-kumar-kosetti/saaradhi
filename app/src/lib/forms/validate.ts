import type { FormFieldDef } from './types';

export type ValidationErrorCode =
  | 'required'
  | 'too_long'
  | 'digits'
  | 'aadhaar'
  | 'mobile'
  | 'number'
  | 'range'
  | 'date'
  | 'invalid';

export type ValidationResult =
  | { ok: true; value: string }
  | { ok: false; error: ValidationErrorCode };

/** Converts Telugu, Hindi and other Indic digits to plain 0-9 so spoken numbers can be checked. */
export function toAsciiDigits(input: string): string {
  let out = '';
  for (const char of input) {
    const code = char.codePointAt(0) ?? 0;
    if (code >= 0x0c66 && code <= 0x0c6f) out += String(code - 0x0c66);
    else if (code >= 0x0966 && code <= 0x096f) out += String(code - 0x0966);
    else out += char;
  }
  return out;
}

export function normalizeAnswer(field: FormFieldDef, raw: string): string {
  const trimmed = raw.trim();
  if (field.kind === 'digits' || field.kind === 'number') {
    return toAsciiDigits(trimmed).replace(/[^\d]/g, '').slice(0, field.maxLength);
  }
  if (field.kind === 'date') {
    return normalizeDate(trimmed) ?? trimmed.slice(0, field.maxLength);
  }
  const cleaned = cleanedText(trimmed);
  return field.uppercase ? cleaned.toUpperCase() : cleaned;
}

export function validateAnswer(field: FormFieldDef, raw: string): ValidationResult {
  const value = normalizeAnswer(field, raw);

  if (value.length === 0) {
    return field.required ? { ok: false, error: 'required' } : { ok: true, value: '' };
  }
  if (value.length > field.maxLength) return { ok: false, error: 'too_long' };

  if (field.kind === 'digits') {
    if (field.digits != null) {
      if (value.length !== field.digits) {
        return {
          ok: false,
          error: field.digits === 12 ? 'aadhaar' : field.digits === 10 ? 'mobile' : 'digits',
        };
      }
    } else {
      const min = field.minDigits ?? 1;
      const max = field.maxDigits ?? field.maxLength;
      if (value.length < min || value.length > max) return { ok: false, error: 'digits' };
    }
  }

  if (field.kind === 'number') {
    const number = Number(value);
    if (!Number.isFinite(number)) return { ok: false, error: 'number' };
    if ((field.min != null && number < field.min) || (field.max != null && number > field.max)) {
      return { ok: false, error: 'range' };
    }
  }

  if (field.kind === 'date' && !isValidDate(value)) {
    return { ok: false, error: 'date' };
  }

  if (field.pattern) {
    try {
      if (!new RegExp(field.pattern).test(value)) return { ok: false, error: 'invalid' };
    } catch {
      return { ok: false, error: 'invalid' };
    }
  }

  return { ok: true, value };
}

export function normalizeDate(raw: string): string | null {
  const text = toAsciiDigits(raw).trim().replace(/[.\-]/g, '/');
  const dmy = /^(\d{1,2})[\s/]+(\d{1,2})[\s/]+(\d{4})$/.exec(text);
  const ymd = /^(\d{4})[\s/]+(\d{1,2})[\s/]+(\d{1,2})$/.exec(text);
  let day = 0;
  let month = 0;
  let year = 0;
  if (dmy) {
    day = Number(dmy[1]);
    month = Number(dmy[2]);
    year = Number(dmy[3]);
  } else if (ymd) {
    year = Number(ymd[1]);
    month = Number(ymd[2]);
    day = Number(ymd[3]);
  } else {
    return null;
  }
  return isValidDateParts(year, month, day) ? formatParts(year, month, day) : null;
}

function cleanedText(value: string): string {
  return value
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .filter((line) => line.length > 0)
    .join('\n');
}

function isValidDate(value: string): boolean {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!match) return false;
  return isValidDateParts(Number(match[3]), Number(match[2]), Number(match[1]));
}

function isValidDateParts(year: number, month: number, day: number): boolean {
  if (year < 1900 || year > new Date().getFullYear()) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return false;
  }
  const today = new Date();
  const todayUtc = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  return date.getTime() <= todayUtc;
}

function formatParts(year: number, month: number, day: number): string {
  return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
}
