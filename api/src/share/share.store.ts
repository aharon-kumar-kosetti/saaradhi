import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { dataDir } from '../common/data-file.js';
import { isLanguage } from '../extraction/extraction.types.js';
import {
  isShareFormCode,
  type ShareField,
  type ShareInput,
  type ShareMeta,
} from './share.types.js';

const SHARE_ID = /^[A-Za-z0-9_-]{12,40}$/;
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
  for (const file of [metaPath(id), pdfPath(id)]) {
    try {
      rmSync(file, { force: true });
    } catch {
      // Already gone; nothing to clean up.
    }
  }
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
