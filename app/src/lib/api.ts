import Constants from 'expo-constants';
import { File } from 'expo-file-system';
import { readAsStringAsync } from 'expo-file-system/legacy';

import { getApiUrlOverride, normalizeApiUrl } from '@/lib/api-config';
import {
  ALLOWED_MIME_TYPES,
  estimateBase64Bytes,
  isLikelyMemoryError,
  isSafeUri,
  MAX_BASE64_LENGTH,
  MAX_FILE_BYTES,
  normalizeMimeType,
} from '@/lib/file-guard';
import type { ExtractionResult, ExtractorStatus } from '@/types/extraction';

export type ApiErrorCode =
  | 'not_configured'
  | 'unreadable'
  | 'too_large'
  | 'unsupported_type'
  | 'upstream_unavailable'
  | 'invalid_response'
  | 'offline'
  | 'server_error'
  | 'unauthorized'
  | 'forbidden'
  | 'rate_limited'
  | 'invalid_credentials'
  | 'auth_not_configured';

/** Bearer token for the signed-in account, when there is one. Guests send no token. */
let authToken: string | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export class ApiError extends Error {
  constructor(
    readonly code: ApiErrorCode,
    /** Technical reason, shown only in dev builds to help debugging. */
    readonly detail?: string,
  ) {
    super(code);
    this.name = 'ApiError';
  }
}

export interface PickedFile {
  uri: string;
  name: string;
  mimeType: string;
  /** Set when the picker already returned base64, so the file does not need a second read. */
  base64?: string;
}

const DEFAULT_BASE_URL = 'http://localhost:3000';
// A phone photo is a few MB and may upload slowly; Gemini needs time after that.
const REQUEST_TIMEOUT_MS = 120_000;

/**
 * In Expo Go the API runs on the same computer as the bundler, so a phone must reach it by the
 * computer's LAN address, not by localhost (which is the phone itself).
 */
function devHost(): string | null {
  const hostUri = Constants.expoConfig?.hostUri;
  if (typeof hostUri !== 'string') return null;
  const host = hostUri.split(':')[0]?.trim();
  if (!host || host === 'localhost' || host === '127.0.0.1') return null;
  return host;
}

function withReachableHost(url: string): string {
  if (!/\/\/(localhost|127\.0\.0\.1)(?=[:/]|$)/.test(url)) return url;
  const host = devHost();
  if (!host) return url;
  return url.replace(/\/\/(localhost|127\.0\.0\.1)/, `//${host}`);
}

function baseUrl(): string {
  const override = getApiUrlOverride();
  const fromEnv = (process.env.EXPO_PUBLIC_API_URL ?? '').trim();
  const configured = Constants.expoConfig?.extra?.apiUrl;
  const value = override || fromEnv || (typeof configured === 'string' ? configured.trim() : '');
  return withReachableHost((value.length > 0 ? value : DEFAULT_BASE_URL).replace(/\/+$/, ''));
}

/** The address currently used for API calls, shown in Settings → Server address. */
export function currentApiBaseUrl(): string {
  return baseUrl();
}

/** Checks a candidate server address without changing the saved one. */
export async function testApiUrl(raw: string): Promise<boolean> {
  const clean = normalizeApiUrl(raw);
  if (!clean) return false;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const response = await fetch(`${clean}/health`, { signal: controller.signal });
    return response.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/** The API only accepts these; anything else is refused before upload. */
const MIME_BY_EXTENSION: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
  heif: 'image/heif',
  pdf: 'application/pdf',
  txt: 'text/plain',
};

export function mimeTypeFor(fileName: string): string {
  const extension = fileName.split('.').pop()?.toLowerCase() ?? '';
  return MIME_BY_EXTENSION[extension] ?? '';
}

const KNOWN_CODES: ApiErrorCode[] = [
  'not_configured',
  'unreadable',
  'too_large',
  'unsupported_type',
  'upstream_unavailable',
  'invalid_response',
  'unauthorized',
  'forbidden',
  'rate_limited',
  'invalid_credentials',
  'auth_not_configured',
];

function toApiError(status: number, payload: unknown): ApiError {
  const code = typeof payload === 'object' && payload !== null ? (payload as { code?: unknown }).code : null;
  if (typeof code === 'string' && (KNOWN_CODES as string[]).includes(code)) {
    return new ApiError(code as ApiErrorCode);
  }
  // Status codes are the fallback so an unexpected body still means something to the user.
  if (status === 503) return new ApiError('not_configured');
  if (status === 413) return new ApiError('too_large');
  if (status === 415) return new ApiError('unsupported_type');
  if (status === 422) return new ApiError('unreadable');
  if (status === 502) return new ApiError('upstream_unavailable');
  if (status === 401) return new ApiError('unauthorized');
  if (status === 403) return new ApiError('forbidden');
  if (status === 429) return new ApiError('rate_limited');
  return new ApiError('server_error');
}

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const callerSignal = init?.signal ?? null;
  const onCallerAbort = () => controller.abort();
  if (callerSignal) {
    if (callerSignal.aborted) {
      clearTimeout(timer);
      throw new ApiError('offline', 'aborted');
    }
    callerSignal.addEventListener('abort', onCallerAbort, { once: true });
  }

  try {
    const headers = new Headers(init?.headers);
    if (authToken) headers.set('authorization', `Bearer ${authToken}`);
    const response = await fetch(`${baseUrl()}${path}`, { ...init, headers, signal: controller.signal });
    const payload: unknown = await response.json().catch(() => null);
    if (!response.ok) throw toApiError(response.status, payload);
    if (payload === null) throw new ApiError('invalid_response');
    return payload as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    const reason = (error as Error)?.message ?? String(error);
    if (__DEV__) console.warn(`[api] request failed: ${path}`, reason);
    // Aborts, DNS failures and offline all look the same to a user: the service was unreachable.
    throw new ApiError('offline', reason);
  } finally {
    clearTimeout(timer);
    if (callerSignal) callerSignal.removeEventListener('abort', onCallerAbort);
  }
}

export function fetchExtractorStatus(): Promise<ExtractorStatus> {
  return apiRequest<ExtractorStatus>('/extract/status');
}

/**
 * Reads a picked or recorded file as base64 after checking its size when exposed.
 * Tries the current Expo file API first, then the legacy one.
 */
export async function readFileAsBase64(uri: string, maxBytes: number = MAX_FILE_BYTES): Promise<string> {
  if (!isSafeUri(uri)) {
    throw new ApiError('unreadable', 'empty uri');
  }

  let knownSize: number | undefined;
  try {
    const size = new File(uri).size;
    if (typeof size === 'number' && Number.isFinite(size) && size >= 0) knownSize = size;
  } catch {
    // Some content:// URIs do not expose size before reading; the readers below still run.
  }

  if (knownSize === 0) throw new ApiError('unreadable', 'empty file');
  if (typeof knownSize === 'number' && knownSize > maxBytes) {
    throw new ApiError('too_large', 'file exceeds max bytes');
  }

  let data: string;
  try {
    data = await new File(uri).base64();
  } catch (first) {
    if (isLikelyMemoryError(first)) {
      throw new ApiError('too_large', 'out of memory');
    }
    const firstReason = (first as Error)?.message ?? String(first);
    if (__DEV__) console.warn('[api] File.base64 failed, trying legacy reader');
    try {
      data = await readAsStringAsync(uri, { encoding: 'base64' });
    } catch (second) {
      if (isLikelyMemoryError(second)) {
        throw new ApiError('too_large', 'out of memory');
      }
      const reason = (second as Error)?.message ?? String(second);
      if (__DEV__) console.warn('[api] could not read picked file');
      throw new ApiError('unreadable', `${firstReason} | ${reason}`);
    }
  }

  if (!data || data.length === 0) throw new ApiError('unreadable', 'empty base64');
  const maxBase64 = Math.ceil((maxBytes * 4) / 3) + 64;
  if (data.length > maxBase64 || estimateBase64Bytes(data) > maxBytes) {
    throw new ApiError('too_large', 'base64 exceeds max bytes');
  }
  return data;
}

export async function extractFile(file: PickedFile, signal?: AbortSignal): Promise<ExtractionResult> {
  const mimeType = normalizeMimeType(file.mimeType);
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    throw new ApiError('unsupported_type');
  }

  let dataBase64: string;
  if (typeof file.base64 === 'string' && file.base64.trim().length > 0) {
    const trimmed = file.base64.trim();
    if (trimmed.length > MAX_BASE64_LENGTH || estimateBase64Bytes(trimmed) > MAX_FILE_BYTES) {
      throw new ApiError('too_large');
    }
    dataBase64 = trimmed;
  } else {
    dataBase64 = await readFileAsBase64(file.uri, MAX_FILE_BYTES);
  }

  if (signal?.aborted) throw new ApiError('offline', 'aborted');

  return apiRequest<ExtractionResult>('/extract', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    signal,
    body: JSON.stringify({ fileName: file.name, mimeType, dataBase64 }),
  });
}


export type ReviewScamLabel = 'safe' | 'suspicious' | 'dangerous' | 'unsure';
export type ReviewResolveLabel = 'safe' | 'suspicious' | 'dangerous';
export type ReviewStatusFilter = 'pending' | 'resolved';
export type ReviewLangFilter = 'all' | 'te' | 'hi' | 'en';

export interface ReviewQueueItem {
  id: string;
  reason: string;
  summary: string;
  language: 'te' | 'hi' | 'en';
  scam_label: ReviewScamLabel;
  consent: boolean;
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

export interface HealthResponse {
  status: string;
  service: string;
  version: string;
}

export function fetchHealth(): Promise<HealthResponse> {
  return apiRequest<HealthResponse>('/health');
}

/** Admin only: fetches live review queue KPI counts and registry size. */
export function fetchReviewStats(): Promise<ReviewStats> {
  return apiRequest<ReviewStats>('/review/stats');
}

/** Admin only: fetches user-consented items from the review queue with optional filters. */
export function fetchReviewQueue(
  status: ReviewStatusFilter = 'pending',
  lang: ReviewLangFilter = 'all',
): Promise<{ open: number; entries: ReviewQueueItem[] }> {
  const params = new URLSearchParams({ status, lang });
  return apiRequest<{ open: number; entries: ReviewQueueItem[] }>(`/review/queue?${params.toString()}`);
}

/** Admin only: resolves a review queue item with a verified scam label and optional reviewer note. */
export function resolveReviewItem(
  id: string,
  label: ReviewResolveLabel,
  note?: string,
): Promise<{ entry: ReviewQueueItem }> {
  const body = note && note.trim().length > 0 ? { label, note: note.trim() } : { label };
  return apiRequest<{ entry: ReviewQueueItem }>(`/review/${encodeURIComponent(id)}/resolve`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}
