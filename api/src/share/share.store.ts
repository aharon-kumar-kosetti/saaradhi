import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { dataDir } from '../common/data-file.js';
import { isLanguage } from '../extraction/extraction.types.js';
import {
  isShareFormCode,
  type ShareEditInput,
  type ShareEditStatus,
  type ShareEditSuggestion,
  type ShareField,
  type ShareInput,
  type ShareMeta,
} from './share.types.js';

const SHARE_ID = /^[A-Za-z0-9_-]{12,40}$/;
const EDIT_ID = /^[A-Za-z0-9_-]{8,32}$/;
const MAX_EDITS_PER_SHARE = 10;
const DEFAULT_TTL_DAYS = 7;

function sharesDir(): string {
  return path.join(dataDir(), 'shares');
}

function ensureDir(): string {
  const dir = sharesDir();
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  return dir;
}

function metaPath(id: string): string {
  return path.join(sharesDir(), `${id}.json`);
}

function pdfPath(id: string): string {
  return path.join(sharesDir(), `${id}.pdf`);
}

function editsPath(id: string): string {
  return path.join(sharesDir(), `${id}.edits.json`);
}

function ttlDays(): number {
  const value = Number.parseInt(process.env.SHARE_TTL_DAYS ?? '', 10);
  return Number.isInteger(value) && value >= 1 && value <= 30 ? value : DEFAULT_TTL_DAYS;
}

/** Removes every expired share so the privacy promise holds even without a cron job. */
export function pruneExpiredShares(now = Date.now()): void {
  const dir = sharesDir();
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    if (!name.endsWith('.json')) continue;
    const id = name.slice(0, -'.json'.length);
    if (!SHARE_ID.test(id)) continue;
    const meta = readMetaFile(id);
    if (!meta || Date.parse(meta.expires_at) <= now) removeShareFiles(id);
  }
}

export function createShare(input: ShareInput): ShareMeta {
  pruneExpiredShares();
  ensureDir();
  const now = Date.now();
  const id = randomBytes(9).toString('base64url');
  const meta: ShareMeta = {
    id,
    form_code: input.form_code,
    title: input.title,
    language: input.language,
    fields: input.fields,
    explanation: input.explanation,
    created_at: new Date(now).toISOString(),
    expires_at: new Date(now + ttlDays() * 24 * 60 * 60 * 1000).toISOString(),
    pdf_bytes: input.pdf.byteLength,
  };
  writeFileSync(metaPath(id), JSON.stringify(meta, null, 2), 'utf8');
  writeFileSync(pdfPath(id), input.pdf);
  return meta;
}

export function isShareId(value: string): boolean {
  return SHARE_ID.test(value);
}

export function readShare(id: string, now = Date.now()): ShareMeta | null {
  if (!isShareId(id)) return null;
  const meta = readMetaFile(id);
  if (!meta) return null;
  if (Date.parse(meta.expires_at) <= now) {
    removeShareFiles(id);
    return null;
  }
  return meta;
}

export function readSharePdf(id: string, now = Date.now()): Buffer | null {
  if (!readShare(id, now)) return null;
  const file = pdfPath(id);
  if (!existsSync(file)) return null;
  try {
    return readFileSync(file);
  } catch {
    return null;
  }
}

function readMetaFile(id: string): ShareMeta | null {
  const file = metaPath(id);
  if (!existsSync(file)) return null;
  try {
    const parsed: unknown = JSON.parse(readFileSync(file, 'utf8'));
    return isShareMeta(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function removeShareFiles(id: string): void {
  for (const file of [metaPath(id), pdfPath(id), editsPath(id)]) {
    try {
      rmSync(file, { force: true });
    } catch {
      // Already gone; nothing to clean up.
    }
  }
}

export function isShareEditId(value: string): boolean {
  return EDIT_ID.test(value);
}

export function listShareEdits(shareId: string, now = Date.now()): ShareEditSuggestion[] {
  if (!readShare(shareId, now)) return [];
  const file = editsPath(shareId);
  if (!existsSync(file)) return [];
  try {
    const parsed: unknown = JSON.parse(readFileSync(file, 'utf8'));
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isShareEditSuggestion);
  } catch {
    return [];
  }
}

/** Stores a family member's suggested edit separately; never modifies the owner's form automatically. */
export function saveShareEdit(
  shareId: string,
  input: ShareEditInput,
  now = Date.now(),
): ShareEditSuggestion | null {
  if (!readShare(shareId, now)) return null;
  const existing = listShareEdits(shareId, now);
  const suggestion: ShareEditSuggestion = {
    id: randomBytes(6).toString('base64url'),
    submitted_at: new Date(now).toISOString(),
    editor_name: input.editor_name,
    note: input.note,
    fields: input.fields,
    status: 'pending',
  };
  const next = [suggestion, ...existing].slice(0, MAX_EDITS_PER_SHARE);
  writeFileSync(editsPath(shareId), JSON.stringify(next, null, 2), 'utf8');
  return suggestion;
}

/** Marks a suggested edit accepted or dismissed. Accepted edits also update the share snapshot. */
export function resolveShareEdit(
  shareId: string,
  editId: string,
  status: Exclude<ShareEditStatus, 'pending'>,
  now = Date.now(),
): ShareEditSuggestion | null {
  const meta = readShare(shareId, now);
  if (!meta || !isShareEditId(editId)) return null;
  const existing = listShareEdits(shareId, now);
  const target = existing.find((item) => item.id === editId);
  if (!target) return null;

  const updated = existing.map((item) => (item.id === editId ? { ...item, status } : item));
  writeFileSync(editsPath(shareId), JSON.stringify(updated, null, 2), 'utf8');

  if (status === 'accepted') {
    const nextMeta: ShareMeta = { ...meta, fields: target.fields };
    writeFileSync(metaPath(shareId), JSON.stringify(nextMeta, null, 2), 'utf8');
  }

  return { ...target, status };
}

function isShareEditSuggestion(value: unknown): value is ShareEditSuggestion {
  if (!value || typeof value !== 'object') return false;
  const record = value as Partial<ShareEditSuggestion>;
  return (
    typeof record.id === 'string' &&
    EDIT_ID.test(record.id) &&
    typeof record.submitted_at === 'string' &&
    typeof record.editor_name === 'string' &&
    typeof record.note === 'string' &&
    (record.status === 'pending' || record.status === 'accepted' || record.status === 'dismissed') &&
    Array.isArray(record.fields) &&
    record.fields.every(isShareField)
  );
}

function isShareMeta(value: unknown): value is ShareMeta {
  if (!value || typeof value !== 'object') return false;
  const record = value as Partial<ShareMeta>;
  return (
    typeof record.id === 'string' &&
    SHARE_ID.test(record.id) &&
    isShareFormCode(record.form_code) &&
    typeof record.title === 'string' &&
    isLanguage(record.language) &&
    Array.isArray(record.fields) &&
    record.fields.every(isShareField) &&
    Array.isArray(record.explanation) &&
    record.explanation.every((line) => typeof line === 'string') &&
    typeof record.created_at === 'string' &&
    typeof record.expires_at === 'string'
  );
}

function isShareField(value: unknown): value is ShareField {
  if (!value || typeof value !== 'object') return false;
  const record = value as Partial<ShareField>;
  return typeof record.label === 'string' && typeof record.value === 'string';
}
