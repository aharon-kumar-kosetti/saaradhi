import { apiRequest } from '@/lib/api';
import type { ExtractionFields } from '@/types/extraction';
import type { Language } from '@/types/notice';
import {
  isOnlineResult,
  type DueStatus,
  type Legitimacy,
  type NoticeAge,
  type OnlineResult,
  type OnlineSource,
} from '@/types/online';

/** Null means the online check could not be made; the screen says so instead of guessing. */
export async function checkOnline(
  fields: ExtractionFields,
  language: Language,
): Promise<OnlineResult | null> {
  try {
    const result = await apiRequest<unknown>('/online/check', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ fields, language }),
    });
    return isOnlineResult(result) ? result : null;
  } catch {
    return null;
  }
}

export interface StoredOnline {
  checked: boolean;
  due_status: DueStatus;
  age: NoticeAge;
  legitimacy: Legitimacy;
  summary: string | null;
  sources: OnlineSource[];
  checkedAt: string;
}

export function toStoredOnline(result: OnlineResult): StoredOnline {
  return {
    checked: result.checked,
    due_status: result.due_status,
    age: result.age,
    legitimacy: result.legitimacy,
    summary: result.summary,
    sources: result.sources,
    checkedAt: new Date().toISOString(),
  };
}
