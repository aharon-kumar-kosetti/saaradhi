import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { isSupabaseConfigured, supabaseRest } from '../common/supabase.js';
import type { Language } from '../extraction/extraction.types.js';

export const REVIEW_REASONS = [
  'scam_unsure',
  'no_kb_answer',
  'low_ocr_confidence',
  'user_request',
  'wrong_translation',
] as const;
export type ReviewReason = (typeof REVIEW_REASONS)[number];

export type ReviewScamLabel = 'safe' | 'suspicious' | 'dangerous' | 'unsure';
export type ReviewResolveLabel = 'safe' | 'suspicious' | 'dangerous';

export interface ReviewEntry {
  id: string;
  reason: ReviewReason;
  summary: string;
  language: Language;
  scam_label: ReviewScamLabel;
  consent: true;
  status: 'open' | 'resolved';
  created_at: string;
  reviewer_note?: string;
  resolved_label?: ReviewResolveLabel;
  resolved_at?: string;
  resolved_by?: string;
}

export interface ReviewStats {
  pending: number;
  resolvedToday: number;
  dangerous: number;
  unsure: number;
  registryCount: number;
}

export interface ReviewInput {
  reason: ReviewReason;
  language: Language;
  department: string | null;
  category: string | null;
  notice_type: string | null;
  scam_label?: ReviewScamLabel;
  user_id?: string | null;
}

interface SupabaseReviewRow {
  id: string;
  reason: ReviewReason;
  summary: string;
  language?: Language | null;
  scam_label?: ReviewScamLabel | null;
  consent: boolean;
  user_consented: boolean;
  status: 'open' | 'in_review' | 'resolved';
  reviewer_note?: string | null;
  resolved_label?: ReviewResolveLabel | null;
  resolved_at?: string | null;
  resolved_by?: string | null;
  created_at: string;
}

const MAX_ENTRIES = 500;

function queuePath(): string {
  const dir = process.env.API_DATA_DIR?.trim();
  return dir ? path.join(dir, 'review-queue.json') : path.join(process.cwd(), '.data', 'review-queue.json');
}

function readQueue(): ReviewEntry[] {
  const file = queuePath();
  if (!existsSync(file)) return [];
  try {
    const parsed: unknown = JSON.parse(readFileSync(file, 'utf8'));
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isEntry).map((entry) => ({
      ...(entry as ReviewEntry),
      scam_label: (entry as Partial<ReviewEntry>).scam_label ?? 'unsure',
      status: (entry as Partial<ReviewEntry>).status === 'resolved' ? 'resolved' : 'open',
    }));
  } catch {
    return [];
  }
}

function writeQueue(queue: ReviewEntry[]): void {
  const directory = path.dirname(queuePath());
  if (!existsSync(directory)) mkdirSync(directory, { recursive: true });
  writeFileSync(queuePath(), JSON.stringify(queue, null, 2), 'utf8');
}

function isEntry(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const record = value as Partial<ReviewEntry>;
  return typeof record.id === 'string' && typeof record.reason === 'string' && record.consent === true;
}

function mapSupabaseRow(row: SupabaseReviewRow): ReviewEntry {
  return {
    id: row.id,
    reason: row.reason,
    summary: row.summary,
    language: row.language ?? 'en',
    scam_label: row.scam_label ?? 'unsure',
    consent: true,
    status: row.status === 'resolved' ? 'resolved' : 'open',
    created_at: row.created_at,
    ...(row.reviewer_note ? { reviewer_note: row.reviewer_note } : {}),
    ...(row.resolved_label ? { resolved_label: row.resolved_label } : {}),
    ...(row.resolved_at ? { resolved_at: row.resolved_at } : {}),
    ...(row.resolved_by ? { resolved_by: row.resolved_by } : {}),
  };
}

function readRegistryCount(): number {
  const candidates = [
    path.resolve(process.cwd(), 'data', 'trusted_registry.json'),
    path.resolve(process.cwd(), '..', 'data', 'trusted_registry.json'),
  ];
  for (const candidate of candidates) {
    if (!existsSync(candidate)) continue;
    try {
      const parsed: unknown = JSON.parse(readFileSync(candidate, 'utf8'));
      if (Array.isArray(parsed)) return parsed.length;
      if (parsed && typeof parsed === 'object' && Array.isArray((parsed as { entries?: unknown[] }).entries)) {
        return (parsed as { entries: unknown[] }).entries.length;
      }
    } catch {
      return 0;
    }
  }
  return 0;
}

/**
 * The summary is built from codes and department names only. There is deliberately no free-text
 * field, so a notice's contents and the user's details cannot reach the queue from here.
 */
export async function enqueueReview(input: ReviewInput): Promise<ReviewEntry> {
  const summary = [input.department, input.category, input.notice_type].filter(Boolean).join(' / ') || 'none';
  const scamLabel: ReviewScamLabel = input.scam_label ?? 'unsure';

  if (isSupabaseConfigured() && input.user_id) {
    const rows = await supabaseRest<SupabaseReviewRow[]>('review_queue', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        user_id: input.user_id,
        reason: input.reason,
        summary,
        language: input.language,
        scam_label: scamLabel,
        consent: true,
        user_consented: true,
        status: 'open',
      }),
    });
    if (rows[0]) return mapSupabaseRow(rows[0]);
  }

  const entry: ReviewEntry = {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    reason: input.reason,
    summary,
    language: input.language,
    scam_label: scamLabel,
    consent: true,
    status: 'open',
    created_at: new Date().toISOString(),
  };

  const queue = [...readQueue(), entry].slice(-MAX_ENTRIES);
  writeQueue(queue);
  return entry;
}

export async function reviewCount(): Promise<number> {
  if (isSupabaseConfigured()) {
    const rows = await supabaseRest<Pick<SupabaseReviewRow, 'id'>[]>(
      'review_queue?select=id&user_consented=eq.true&status=eq.open',
    );
    return rows.length;
  }
  return readQueue().filter((entry) => entry.consent === true && entry.status === 'open').length;
}

export async function reviewStats(): Promise<ReviewStats> {
  const registryCount = readRegistryCount();
  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);
  const startIso = startOfDay.toISOString();

  const entries = isSupabaseConfigured()
    ? (
        await supabaseRest<SupabaseReviewRow[]>(
          'review_queue?select=id,reason,summary,language,scam_label,consent,user_consented,status,resolved_at,created_at&user_consented=eq.true',
        )
      ).map(mapSupabaseRow)
    : readQueue().filter((entry) => entry.consent === true);

  let pending = 0;
  let resolvedToday = 0;
  let dangerous = 0;
  let unsure = 0;

  for (const entry of entries) {
    if (entry.status === 'open') pending += 1;
    if (entry.status === 'resolved' && entry.resolved_at && entry.resolved_at >= startIso) {
      resolvedToday += 1;
    }
    if (entry.scam_label === 'dangerous') dangerous += 1;
    if (entry.status === 'open' && entry.scam_label === 'unsure') unsure += 1;
  }

  return { pending, resolvedToday, dangerous, unsure, registryCount };
}

export interface ListReviewsOptions {
  limit?: number;
  consentOnly?: boolean;
  status?: 'open' | 'resolved';
  language?: Language;
}

/** Newest first, capped so an admin screen stays small. Entries hold codes only, never notice text. */
export async function listReviews(limitOrOptions: number | ListReviewsOptions = 100): Promise<ReviewEntry[]> {
  const options: ListReviewsOptions =
    typeof limitOrOptions === 'number' ? { limit: limitOrOptions } : limitOrOptions;
  const limit = options.limit ?? 100;

  if (isSupabaseConfigured()) {
    const params = new URLSearchParams({
      select:
        'id,reason,summary,language,scam_label,consent,user_consented,status,reviewer_note,resolved_label,resolved_at,resolved_by,created_at',
      order: 'created_at.desc',
      limit: String(limit),
    });
    if (options.consentOnly) params.set('user_consented', 'eq.true');
    if (options.status) params.set('status', `eq.${options.status}`);
    if (options.language) params.set('language', `eq.${options.language}`);

    const rows = await supabaseRest<SupabaseReviewRow[]>(`review_queue?${params.toString()}`);
    return rows.map(mapSupabaseRow);
  }

  return readQueue()
    .filter((entry) => (options.consentOnly ? entry.consent === true : true))
    .filter((entry) => (options.status ? entry.status === options.status : true))
    .filter((entry) => (options.language ? entry.language === options.language : true))
    .reverse()
    .slice(0, limit);
}

/** Marks a consented review item as resolved with an admin-verified scam label. */
export async function resolveReview(
  id: string,
  label: ReviewResolveLabel,
  actorId: string,
  note?: string,
): Promise<ReviewEntry | null> {
  const cleanNote = typeof note === 'string' && note.trim().length > 0 ? note.trim().slice(0, 240) : undefined;
  const resolvedAt = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const rows = await supabaseRest<SupabaseReviewRow[]>(
      `review_queue?id=eq.${encodeURIComponent(id)}&user_consented=eq.true`,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          scam_label: label,
          status: 'resolved',
          resolved_label: label,
          resolved_at: resolvedAt,
          resolved_by: actorId,
          ...(cleanNote ? { reviewer_note: cleanNote } : {}),
        }),
      },
    );
    return rows[0] ? mapSupabaseRow(rows[0]) : null;
  }

  const queue = readQueue();
  const index = queue.findIndex((entry) => entry.id === id && entry.consent === true);
  if (index === -1) return null;

  const updated: ReviewEntry = {
    ...queue[index],
    scam_label: label,
    status: 'resolved',
    resolved_label: label,
    resolved_at: resolvedAt,
    resolved_by: actorId,
    ...(cleanNote ? { reviewer_note: cleanNote } : {}),
  };
  queue[index] = updated;
  writeQueue(queue);
  return updated;
}
