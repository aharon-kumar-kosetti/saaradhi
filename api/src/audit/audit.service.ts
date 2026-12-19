import { randomBytes } from 'node:crypto';

import { Injectable } from '@nestjs/common';

import { dataFile, readJsonFile, writeJsonFile } from '../common/data-file.js';
import { isSupabaseConfigured, supabaseRest } from '../common/supabase.js';
import type { AuditEntry, AuditInput } from './audit.types.js';

const MAX_ENTRIES = 5_000;
const META_KEY = /^[a-z_]{1,30}$/;
const META_VALUE_MAX = 80;

function cleanMeta(meta: AuditInput['meta']): AuditEntry['meta'] {
  if (!meta) return null;
  const clean: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(meta)) {
    if (!META_KEY.test(key)) continue;
    if (typeof value === 'number' || typeof value === 'boolean') clean[key] = value;
    else if (typeof value === 'string') clean[key] = value.slice(0, META_VALUE_MAX);
  }
  return Object.keys(clean).length > 0 ? clean : null;
}

/** Append-only JSON file in api/.data/audit-log.json, newest last on disk. */
@Injectable()
export class AuditService {
  private file(): string {
    return dataFile('audit-log.json');
  }

  record(input: AuditInput): AuditEntry {
    const entry: AuditEntry = {
      id: `aud_${Date.now().toString(36)}_${randomBytes(4).toString('hex')}`,
      at: new Date().toISOString(),
      action: input.action,
      actor_id: input.actor?.id ?? null,
      actor_role: input.actor?.role ?? 'guest',
      target_type: input.targetType ?? null,
      target_id: input.targetId ?? null,
      meta: cleanMeta(input.meta),
    };
    const entries = [...this.readAll(), entry].slice(-MAX_ENTRIES);
    writeJsonFile(this.file(), entries);

    if (isSupabaseConfigured()) {
      void supabaseRest('audit_logs', {
        method: 'POST',
        body: JSON.stringify(entry),
      }).catch(() => {
        // Keep local audit-log.json durable even if Supabase write fails transiently.
      });
    }
    return entry;
  }

  readAll(): AuditEntry[] {
    const parsed = readJsonFile<unknown>(this.file(), []);
    return Array.isArray(parsed) ? parsed.filter(isEntry) : [];
  }

  async list(options: {
    limit: number;
    offset: number;
    action?: string;
  }): Promise<{ entries: AuditEntry[]; total: number }> {
    if (isSupabaseConfigured()) {
      const params = new URLSearchParams({
        select: 'id,at,action,actor_id,actor_role,target_type,target_id,meta',
        order: 'at.desc',
        limit: String(options.limit),
        offset: String(options.offset),
      });
      if (options.action) params.set('action', `eq.${options.action}`);
      const rows = await supabaseRest<AuditEntry[]>(`audit_logs?${params.toString()}`);
      return { entries: rows, total: rows.length + options.offset };
    }

    const all = this.readAll();
    const filtered = options.action ? all.filter((entry) => entry.action === options.action) : all;
    const newestFirst = [...filtered].reverse();
    return {
      entries: newestFirst.slice(options.offset, options.offset + options.limit),
      total: filtered.length,
    };
  }

  /** Recent entries made by one user, for their own view. */
  async forActor(actorId: string, limit: number): Promise<AuditEntry[]> {
    if (isSupabaseConfigured()) {
      const params = new URLSearchParams({
        select: 'id,at,action,actor_id,actor_role,target_type,target_id,meta',
        actor_id: `eq.${actorId}`,
        order: 'at.desc',
        limit: String(limit),
      });
      return supabaseRest<AuditEntry[]>(`audit_logs?${params.toString()}`);
    }
    return this.readAll()
      .filter((entry) => entry.actor_id === actorId)
      .reverse()
      .slice(0, limit);
  }
}

function isEntry(value: unknown): value is AuditEntry {
  if (!value || typeof value !== 'object') return false;
  const record = value as Partial<AuditEntry>;
  return (
    typeof record.id === 'string' &&
    typeof record.at === 'string' &&
    typeof record.action === 'string' &&
    typeof record.actor_role === 'string'
  );
}
