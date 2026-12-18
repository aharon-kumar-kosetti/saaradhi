import { Injectable } from '@nestjs/common';

import type { ExtractionFields, Language } from '../extraction/extraction.types.js';
import { cleanText } from '../extraction/normalize.js';
import { searchWeb, type SearchResult } from './search.js';
import {
  LEGITIMACY_LABELS,
  NOTICE_AGES,
  type DueStatus,
  type Legitimacy,
  type NoticeAge,
  type OnlineCheckResult,
  type OnlineInput,
  type OnlineSource,
} from './online.types.js';

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';
const TIMEOUT_MS = 30_000;
const DUE_SOON_DAYS = 7;
const MAX_SOURCES = 3;

const LANGUAGE_NAMES: Record<Language, string> = {
  te: 'Telugu',
  hi: 'Hindi',
  en: 'English',
};

export interface OnlineOptions {
  search?: (query: string) => Promise<SearchResult[]>;
  complete?: (prompt: string) => Promise<string | null>;
  now?: Date;
}

@Injectable()
export class OnlineService {
  private readonly apiKey = (process.env.GEMINI_API_KEY ?? '').trim();
  private readonly model = (process.env.GEMINI_MODEL ?? '').trim() || 'gemini-3.5-flash-lite';

  /**
   * Searches the web for the department, link and reference, then asks Gemini to judge the
   * results. Never throws: a failed lookup returns `checked: false` and the app says so.
   */
  async check(input: OnlineInput, options: OnlineOptions = {}): Promise<OnlineCheckResult> {
    const now = options.now ?? new Date();
    const dueStatus = dueStatusOf(input.fields.due_date, now);
    const empty: OnlineCheckResult = {
      checked: false,
      due_status: dueStatus,
      age: 'unknown',
      legitimacy: 'unknown',
      summary: null,
      sources: [],
      checked_at: now.toISOString(),
    };

    const query = buildQuery(input.fields);
    if (!query) return empty;

    const search = options.search ?? searchWeb;
    const results = await search(query).catch(() => []);
    if (results.length === 0) return empty;

    const complete = options.complete ?? ((prompt: string) => this.complete(prompt));
    const answer = await complete(buildPrompt(input, results)).catch(() => null);
    if (!answer) return empty;

    const parsed = parseAnswer(answer, results);
    if (!parsed) return empty;

    return {
      checked: true,
      due_status: dueStatus,
      age: parsed.age,
      legitimacy: parsed.legitimacy,
      summary: parsed.summary,
      sources: parsed.sources,
      checked_at: now.toISOString(),
    };
  }

  private async complete(prompt: string): Promise<string | null> {
    if (!this.apiKey) return null;

    const request = () =>
      fetch(`${ENDPOINT}/${encodeURIComponent(this.model)}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': this.apiKey },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0,
            responseMimeType: 'application/json',
            responseSchema: {
              type: 'OBJECT',
              properties: {
                legitimacy: { type: 'STRING', enum: [...LEGITIMACY_LABELS] },
                age: { type: 'STRING', enum: [...NOTICE_AGES] },
                summary: { type: 'STRING' },
                sources: { type: 'ARRAY', items: { type: 'STRING' } },
              },
              required: ['legitimacy', 'age', 'summary', 'sources'],
            },
          },
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      }).catch(() => null);

    // The free tier sometimes answers 503 "high demand"; one short retry is enough.
    let response = await request();
    if (response && (response.status === 503 || response.status === 429)) {
      await new Promise((resolve) => setTimeout(resolve, 800));
      response = await request();
    }
    if (!response || !response.ok) return null;

    const body = (await response.json().catch(() => null)) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    } | null;
    const text = body?.candidates?.[0]?.content?.parts
      ?.map((part) => part.text ?? '')
      .join('')
      .trim();
    return text || null;
  }
}

export function dueStatusOf(dueDate: string | null, now: Date): DueStatus {
  if (!dueDate) return 'unknown';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dueDate);
  if (!match) return 'unknown';

  const due = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const days = Math.round((due - today) / 86_400_000);
  if (days < 0) return 'expired';
  if (days <= DUE_SOON_DAYS) return 'due_soon';
  return 'active';
}

function buildQuery(fields: ExtractionFields): string {
  const parts: string[] = [];
  if (fields.department) parts.push(fields.department);
  if (fields.notice_type) parts.push(fields.notice_type.replace(/_/g, ' '));
  if (fields.reference_number) parts.push(fields.reference_number);
  const host = fields.urls[0] ? hostOf(fields.urls[0]) : null;
  if (host) parts.push(host);
  if (parts.length === 0) return '';
  parts.push('official website notice fraud');
  return parts.join(' ').slice(0, 200);
}

function hostOf(raw: string): string | null {
  try {
    return new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`).hostname.toLowerCase();
  } catch {
    return null;
  }
}

function buildPrompt(input: OnlineInput, results: SearchResult[]): string {
  const language = LANGUAGE_NAMES[input.language ?? 'en'];
  const details = {
    department: input.fields.department,
    category: input.fields.category,
    notice_type: input.fields.notice_type,
    amount: input.fields.amount,
    due_date: input.fields.due_date,
    reference_number: input.fields.reference_number,
    urls: input.fields.urls,
  };
  const list = results
    .map(
      (result, index) =>
        `${index + 1}. title: ${result.title}\n   url: ${result.url}\n   snippet: ${result.snippet}`,
    )
    .join('\n');

  return `You check Indian government and utility notices using web search results.
Use only the search results below. Do not guess. If the results do not clearly answer, use "unknown".
Return JSON with exactly these four keys:
"legitimacy": one of "legit", "suspicious", "fraud", "unknown".
  "legit" = an official government or department source in the results confirms the department or its website.
  "fraud" = the results show this is a known scam, or the link or domain is reported fake.
  "suspicious" = the results show warnings, complaints or a mismatch with the official website.
  "unknown" = the results do not clearly say.
"age": one of "new", "old", "unknown".
  "new" = the notice, scheme or deadline is current or from the last 30 days.
  "old" = it is from an earlier period or already finished.
  "unknown" = not clear.
"summary": one or two short simple sentences in ${language} for an elderly reader. Say what the search found and what the reader should do. Do not add facts that are not in the results.
"sources": up to 3 URLs copied exactly from the search results below that support your answer.

Notice details:
${JSON.stringify(details)}

Search results:
${list}`;
}

interface ParsedAnswer {
  legitimacy: Legitimacy;
  age: NoticeAge;
  summary: string | null;
  sources: OnlineSource[];
}

function parseAnswer(text: string, results: SearchResult[]): ParsedAnswer | null {
  const json = stripCodeFence(text);
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return null;
  }
  if (!raw || typeof raw !== 'object') return null;

  const record = raw as Record<string, unknown>;
  const legitimacy = normalizeLegitimacy(record.legitimacy);
  const age = normalizeAge(record.age);
  const summary = cleanText(record.summary, 400);

  const byUrl = new Map(results.map((result) => [trimSlash(result.url), result]));
  const sources: OnlineSource[] = [];
  const seen = new Set<string>();
  const rawSources = Array.isArray(record.sources) ? record.sources : [];
  for (const entry of rawSources) {
    const url =
      typeof entry === 'string'
        ? entry
        : entry && typeof entry === 'object' && typeof (entry as { url?: unknown }).url === 'string'
          ? (entry as { url: string }).url
          : null;
    if (!url) continue;
    const match = byUrl.get(trimSlash(url.trim()));
    if (!match) continue;
    const key = trimSlash(match.url);
    if (seen.has(key)) continue;
    seen.add(key);
    sources.push({ title: match.title, url: match.url });
    if (sources.length >= MAX_SOURCES) break;
  }

  return { legitimacy, age, summary, sources };
}

function normalizeLegitimacy(value: unknown): Legitimacy {
  if (typeof value !== 'string') return 'unknown';
  const text = value.trim().toLowerCase();
  if (LEGITIMACY_LABELS.includes(text as Legitimacy)) return text as Legitimacy;
  if (text === 'legitimate' || text === 'genuine' || text === 'real') return 'legit';
  if (text === 'fake' || text === 'scam') return 'fraud';
  return 'unknown';
}

function normalizeAge(value: unknown): NoticeAge {
  if (typeof value !== 'string') return 'unknown';
  const text = value.trim().toLowerCase();
  if (NOTICE_AGES.includes(text as NoticeAge)) return text as NoticeAge;
  if (text === 'recent' || text === 'current') return 'new';
  if (text === 'outdated' || text === 'expired') return 'old';
  return 'unknown';
}

function trimSlash(url: string): string {
  return url.replace(/\/+$/, '');
}

function stripCodeFence(text: string): string {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(text);
  return (fenced?.[1] ?? text).trim();
}
