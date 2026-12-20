import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  createShare,
  isShareId,
  listShareEdits,
  pruneExpiredShares,
  readShare,
  readSharePdf,
  resolveShareEdit,
  saveShareEdit,
} from './share.store.js';
import type { ShareInput } from './share.types.js';

const dir = mkdtempSync(path.join(tmpdir(), 'saaradhi-share-store-'));
const previous = { dir: process.env.API_DATA_DIR, ttl: process.env.SHARE_TTL_DAYS };
const PDF = Buffer.from('%PDF-1.4 test');

function input(overrides: Partial<ShareInput> = {}): ShareInput {
  return {
    form_code: 'pension',
    title: 'Pension form',
    language: 'te',
    fields: [{ label: 'Name', value: 'Ravi' }],
    explanation: ['Check all details.'],
    pdf: PDF,
    ...overrides,
  };
}

beforeEach(() => {
  process.env.API_DATA_DIR = dir;
  process.env.SHARE_TTL_DAYS = '7';
});

afterEach(() => {
  rmSync(path.join(dir, 'shares'), { recursive: true, force: true });
  if (previous.dir === undefined) delete process.env.API_DATA_DIR;
  else process.env.API_DATA_DIR = previous.dir;
  if (previous.ttl === undefined) delete process.env.SHARE_TTL_DAYS;
  else process.env.SHARE_TTL_DAYS = previous.ttl;
});

describe('share store', () => {
  it('creates, reads and serves the PDF for a valid share id', () => {
    const meta = createShare(input());
    expect(isShareId(meta.id)).toBe(true);
    expect(meta.pdf_bytes).toBe(PDF.byteLength);

    expect(readShare(meta.id)).toMatchObject({
      id: meta.id,
      form_code: 'pension',
      language: 'te',
      fields: [{ label: 'Name', value: 'Ravi' }],
    });
    expect(readSharePdf(meta.id)?.toString()).toBe(PDF.toString());
    expect(readSharePdf('../../etc/passwd')).toBeNull();
    expect(readShare('too-short')).toBeNull();
  });

  it('prunes expired shares and refuses to read them', () => {
    process.env.SHARE_TTL_DAYS = '1';
    const meta = createShare(input());
    const expiredNow = Date.now() + 2 * 24 * 60 * 60 * 1000;
    expect(readShare(meta.id, expiredNow)).toBeNull();
    expect(readSharePdf(meta.id, expiredNow)).toBeNull();

    createShare(input());
    pruneExpiredShares(Date.now() + 3 * 24 * 60 * 60 * 1000);
    expect(readShare(meta.id)).toBeNull();
  });

  it('clamps invalid TTL values to the seven-day default', () => {
    process.env.SHARE_TTL_DAYS = '9999';
    const meta = createShare(input());
    const days = (Date.parse(meta.expires_at) - Date.parse(meta.created_at)) / 86_400_000;
    expect(Math.round(days)).toBe(7);
  });

  it('stores, lists, resolves, and prunes family edit suggestions', () => {
    const meta = createShare(input());
    const saved = saveShareEdit(meta.id, {
      editor_name: 'Daughter',
      note: 'Corrected spelling',
      fields: [{ label: 'Name', value: 'Ravi Kumar' }],
    });
    expect(saved).not.toBeNull();
    expect(saved?.status).toBe('pending');
    expect(listShareEdits(meta.id)).toHaveLength(1);
    // Owner snapshot stays unchanged until explicitly accepted.
    expect(readShare(meta.id)?.fields).toEqual([{ label: 'Name', value: 'Ravi' }]);

    const resolved = resolveShareEdit(meta.id, saved!.id, 'accepted');
    expect(resolved?.status).toBe('accepted');
    expect(readShare(meta.id)?.fields).toEqual([{ label: 'Name', value: 'Ravi Kumar' }]);

    const expiredNow = Date.now() + 8 * 24 * 60 * 60 * 1000;
    expect(listShareEdits(meta.id, expiredNow)).toEqual([]);
  });
});
