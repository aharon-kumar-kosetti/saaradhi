import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { AuditService } from './audit.service.js';

describe('AuditService', () => {
  let dir = '';
  let previousDir: string | undefined;
  let previousSupabaseUrl: string | undefined;
  let previousSupabaseKey: string | undefined;
  const service = new AuditService();

  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), 'saaradhi-audit-unit-'));
    previousDir = process.env.API_DATA_DIR;
    previousSupabaseUrl = process.env.SUPABASE_URL;
    previousSupabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    process.env.API_DATA_DIR = dir;
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
    if (previousDir === undefined) delete process.env.API_DATA_DIR;
    else process.env.API_DATA_DIR = previousDir;
    if (previousSupabaseUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = previousSupabaseUrl;
    if (previousSupabaseKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = previousSupabaseKey;
  });

  it('records entries with sanitized metadata and defaults guest actor', () => {
    const longValue = 'x'.repeat(120);
    const entry = service.record({
      action: 'notice.extracted',
      targetType: 'notice',
      targetId: 'ntc_1',
      meta: {
        category: 'financial_utility',
        count: 2,
        ok: true,
        'Invalid-Key!': 'dropped',
        long_note: longValue,
      },
    });

    expect(entry.id).toMatch(/^aud_/);
    expect(entry.actor_id).toBeNull();
    expect(entry.actor_role).toBe('guest');
    expect(entry.meta).toEqual({
      category: 'financial_utility',
      count: 2,
      ok: true,
      long_note: 'x'.repeat(80),
    });
  });

  it('returns null meta when no valid metadata keys remain', () => {
    const entry = service.record({
      action: 'auth.login',
      meta: { 'BAD-KEY': 'ignored' },
    });
    expect(entry.meta).toBeNull();
  });

  it('lists newest-first with pagination and optional action filter', async () => {
    service.record({
      action: 'auth.login',
      actor: { id: 'usr_1', role: 'elderly_user' },
    });
    service.record({
      action: 'share.created',
      actor: { id: 'usr_1', role: 'elderly_user' },
      targetType: 'share',
      targetId: 'shr_1',
    });
    service.record({
      action: 'auth.login',
      actor: { id: 'usr_2', role: 'admin' },
    });

    const page = await service.list({ limit: 2, offset: 0 });
    expect(page.total).toBe(3);
    expect(page.entries).toHaveLength(2);
    expect(page.entries[0]?.actor_id).toBe('usr_2');
    expect(page.entries[1]?.action).toBe('share.created');

    const filtered = await service.list({ limit: 10, offset: 0, action: 'auth.login' });
    expect(filtered.total).toBe(2);
    expect(filtered.entries.every((e) => e.action === 'auth.login')).toBe(true);
  });

  it('returns recent entries for a specific actor newest-first', async () => {
    service.record({ action: 'auth.login', actor: { id: 'usr_a', role: 'elderly_user' } });
    service.record({ action: 'auth.login', actor: { id: 'usr_b', role: 'family_helper' } });
    service.record({ action: 'share.created', actor: { id: 'usr_a', role: 'elderly_user' } });

    const mine = await service.forActor('usr_a', 5);
    expect(mine).toHaveLength(2);
    expect(mine[0]?.action).toBe('share.created');
    expect(mine[1]?.action).toBe('auth.login');
  });
});
