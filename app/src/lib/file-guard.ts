/** Shared limits and validation for picked photos and PDFs. Matches API extraction limits. */
export const MAX_FILE_BYTES = 8 * 1024 * 1024;
export const MAX_BASE64_LENGTH = Math.ceil((MAX_FILE_BYTES * 4) / 3) + 64;

export interface ValidatedFile {
  uri: string;
  name: string;
  mimeType: string;
  base64?: string;
}

export type FileValidationFailure = 'empty' | 'too_large' | 'unsupported_type' | 'unreadable';

export type FileValidationResult =
  | { ok: true; file: ValidatedFile }
  | { ok: false; reason: FileValidationFailure };

export const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
  'application/pdf',
]);

const MIME_BY_EXTENSION: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
  heif: 'image/heif',
  pdf: 'application/pdf',
};

const KNOWN_EXTENSION_MIME_TYPES = new Set(Object.values(MIME_BY_EXTENSION));

/** Strips parameters (e.g. "; charset=utf-8") and normalizes aliases like image/jpg. */
export function normalizeMimeType(raw?: string | null): string {
  if (typeof raw !== 'string') return '';
  const base = raw.split(';')[0]?.trim().toLowerCase() ?? '';
  if (base === 'image/jpg') return 'image/jpeg';
  if (base === 'application/x-pdf') return 'application/pdf';
  return base;
}

export function mimeFromExtension(fileName?: string | null): string {
  if (typeof fileName !== 'string') return '';
  const dot = fileName.lastIndexOf('.');
  if (dot < 0) return '';
  const ext = fileName.slice(dot + 1).trim().toLowerCase();
  return MIME_BY_EXTENSION[ext] ?? '';
}

export function isSafeUri(uri: unknown): uri is string {
  return typeof uri === 'string' && uri.trim().length > 0;
}

export function estimateBase64Bytes(base64: string): number {
  const cleaned = base64.replace(/^data:[^;]+;base64,/, '').replace(/\s+/g, '');
  if (cleaned.length === 0) return 0;
  const padding = cleaned.endsWith('==') ? 2 : cleaned.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((cleaned.length * 3) / 4) - padding);
}

/** Detects low-memory or allocation failures across Hermes, V8, and Android native bridges. */
export function isLikelyMemoryError(error: unknown): boolean {
  const message =
    error instanceof Error
      ? `${error.name} ${error.message}`
      : typeof error === 'string'
        ? error
        : '';
  return /out\s*of\s*memory|oom|heap|cannot allocate|allocation failed|string length/i.test(message);
}

function cleanFileName(name: string | null | undefined, fallback: string): string {
  if (typeof name !== 'string') return fallback;
  const trimmed = name.trim();
  return trimmed.length > 0 ? trimmed.slice(0, 200) : fallback;
}

/**
 * Checks a picked photo or PDF before holding base64 in memory or navigating to `/reading`.
 * Never logs URIs, file names, or file content.
 */
export function validatePickedFile(input: {
  uri?: unknown;
  name?: string | null;
  mimeType?: string | null;
  size?: number | null;
  base64?: string | null;
  requirePdf?: boolean;
}): FileValidationResult {
  if (!isSafeUri(input.uri)) return { ok: false, reason: 'unreadable' };

  const declaredMime = normalizeMimeType(input.mimeType);
  const extMime = mimeFromExtension(input.name);
  const hasBase64 = typeof input.base64 === 'string';
  const base64Value = hasBase64 ? input.base64!.trim() : '';

  if (typeof input.size === 'number') {
    if (!Number.isFinite(input.size) || input.size < 0) return { ok: false, reason: 'unreadable' };
    if (input.size === 0) return { ok: false, reason: 'empty' };
    if (input.size > MAX_FILE_BYTES) return { ok: false, reason: 'too_large' };
  }

  if (hasBase64) {
    if (base64Value.length === 0) return { ok: false, reason: 'empty' };
    if (base64Value.length > MAX_BASE64_LENGTH) return { ok: false, reason: 'too_large' };
    if (estimateBase64Bytes(base64Value) > MAX_FILE_BYTES) return { ok: false, reason: 'too_large' };
  }

  // Reject a non-PDF disguised with a .pdf extension when the OS reports a concrete different MIME.
  const mimeType =
    declaredMime && declaredMime !== 'application/octet-stream' ? declaredMime : extMime;

  if (input.requirePdf) {
    if (mimeType !== 'application/pdf') return { ok: false, reason: 'unsupported_type' };
  } else if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    return { ok: false, reason: 'unsupported_type' };
  }

  // Catch mismatches like a video/text file renamed to .jpg or .pdf when OS gave a known non-image type.
  if (
    declaredMime &&
    declaredMime !== 'application/octet-stream' &&
    KNOWN_EXTENSION_MIME_TYPES.has(extMime) &&
    declaredMime !== extMime &&
    !(declaredMime === 'image/jpeg' && base64Value.length > 0)
  ) {
    const bothImages = declaredMime.startsWith('image/') && extMime.startsWith('image/');
    if (!bothImages) return { ok: false, reason: 'unsupported_type' };
  }

  const fallbackName = mimeType === 'application/pdf' ? 'document.pdf' : 'photo.jpg';
  const name = cleanFileName(input.name, fallbackName);

  return {
    ok: true,
    file: {
      uri: input.uri.trim(),
      name,
      mimeType,
      ...(base64Value.length > 0 ? { base64: base64Value } : {}),
    },
  };
}
