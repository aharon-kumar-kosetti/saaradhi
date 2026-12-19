import AsyncStorage from '@react-native-async-storage/async-storage';

import { isStateCode, type FormCode, type StateCode } from './types';

const DRAFTS_KEY = 'saaradhi.formdrafts.v1';
const FORM_STATE_KEY = 'saaradhi.formstate.v1';
const DRAFT_RETENTION_DAYS = 90;

interface StoredDraft {
  code: FormCode;
  answers: Record<string, string>;
  updatedAt: string;
}

function isDraft(value: unknown): value is StoredDraft {
  if (!value || typeof value !== 'object') return false;
  const draft = value as Partial<StoredDraft>;
  return (
    (draft.code === 'pension' || draft.code === 'ration_card' || draft.code === 'income_certificate') &&
    typeof draft.updatedAt === 'string' &&
    !!draft.answers &&
    typeof draft.answers === 'object' &&
    Object.values(draft.answers).every((entry) => typeof entry === 'string')
  );
}

async function loadAll(): Promise<StoredDraft[]> {
  const raw = await AsyncStorage.getItem(DRAFTS_KEY);
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    return parsed.filter(isDraft).filter((draft) => {
      const updated = Date.parse(draft.updatedAt);
      return !Number.isNaN(updated) && now - updated < DRAFT_RETENTION_DAYS * 24 * 60 * 60 * 1000;
    });
  } catch {
    return [];
  }
}

async function writeAll(drafts: StoredDraft[]): Promise<void> {
  await AsyncStorage.setItem(DRAFTS_KEY, JSON.stringify(drafts));
}

export async function loadFormDraft(code: FormCode): Promise<Record<string, string>> {
  const drafts = await loadAll();
  return drafts.find((draft) => draft.code === code)?.answers ?? {};
}

export async function saveFormDraft(code: FormCode, answers: Record<string, string>): Promise<void> {
  const drafts = await loadAll();
  const next: StoredDraft = { code, answers, updatedAt: new Date().toISOString() };
  await writeAll([next, ...drafts.filter((draft) => draft.code !== code)]);
}

export async function clearFormDraft(code: FormCode): Promise<void> {
  const drafts = await loadAll();
  await writeAll(drafts.filter((draft) => draft.code !== code));
}

/** Last chosen state for the official AP / Telangana layout, so it is not asked again. */
export async function loadFormState(): Promise<StateCode> {
  try {
    const raw = await AsyncStorage.getItem(FORM_STATE_KEY);
    return isStateCode(raw) ? raw : 'AP';
  } catch {
    return 'AP';
  }
}

export async function saveFormState(state: StateCode): Promise<void> {
  try {
    await AsyncStorage.setItem(FORM_STATE_KEY, state);
  } catch {
    // The choice stays in memory for this session even if storage is unavailable.
  }
}
