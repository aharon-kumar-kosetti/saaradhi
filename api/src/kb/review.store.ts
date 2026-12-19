import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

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
  resolved_label?: ReviewResolveLabel;
  resolved_at?: string;
  resolved_by?: string;
}

export interface ReviewInput {
  reason: ReviewReason;
  language: Language;
  department: string | null;
  category: string | null;
  notice_type: string | null;
  scam_label?: ReviewScamLabel;
}

const MAX_ENTRIES = 500;

/**
 * Development queue: a JSON file next to the API package, gitignored. There is no admin table
 * wired yet (M6), and the queue must survive an API restart so a request is not silently lost.
 */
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

/**
 * The summary is built from codes and department names only. There is deliberately no free-text
 * field, so a notice's contents and the user's details cannot reach the queue from here.
 */
export function enqueueReview(input: ReviewInput): ReviewEntry {
  const entry: ReviewEntry = {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    reason: input.reason,
    summary: [input.department, input.category, input.notice_type].filter(Boolean).join(' / ') || 'none',
    language: input.language,
    scam_label: input.scam_label ?? 'unsure',
    consent: true,
    status: 'open',
    created_at: new Date().toISOString(),
  };

  const queue = [...readQueue(), entry].slice(-MAX_ENTRIES);
  writeQueue(queue);
  return entry;
}

export function reviewCount(): number {
  return readQueue().filter((entry) => entry.consent === true && entry.status === 'open').length;
}

export interface ListReviewsOptions {
  limit?: number;
  consentOnly?: boolean;
  status?: 'open' | 'resolved';
}

/** Newest first, capped so an admin screen stays small. Entries hold codes only, never notice text. */
export function listReviews(limitOrOptions: number | ListReviewsOptions = 100): ReviewEntry[] {
  const options: ListReviewsOptions =
    typeof limitOrOptions === 'number' ? { limit: limitOrOptions } : limitOrOptions;
  const limit = options.limit ?? 100;
  return readQueue()
    .filter((entry) => (options.consentOnly ? entry.consent === true : true))
    .filter((entry) => (options.status ? entry.status === options.status : true))
    .reverse()
    .slice(0, limit);
}

/** Marks a consented review item as resolved with an admin-verified scam label. */
export function resolveReview(id: string, label: ReviewResolveLabel, actorId: string): ReviewEntry | null {
  const queue = readQueue();
  const index = queue.findIndex((entry) => entry.id === id && entry.consent === true);
  if (index === -1) return null;

  const updated: ReviewEntry = {
    ...queue[index],
    scam_label: label,
    status: 'resolved',
    resolved_label: label,
    resolved_at: new Date().toISOString(),
    resolved_by: actorId,
  };
  queue[index] = updated;
  writeQueue(queue);
  return updated;
}
