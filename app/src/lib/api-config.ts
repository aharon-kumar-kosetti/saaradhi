import AsyncStorage from '@react-native-async-storage/async-storage';

export const API_URL_STORAGE_KEY = 'saaradhi.apiUrl.v1';

let override: string | null = null;

/** Returns a clean http(s) base URL without a trailing slash, or null when invalid. */
export function normalizeApiUrl(raw: string): string | null {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return null;
  // Regex avoids relying on React Native's partial URL polyfill.
  if (!/^https?:\/\/[^\s/?#]+(?::\d{1,5})?(?:[/?#][^\s]*)?$/i.test(trimmed)) return null;
  return trimmed;
}

export function getApiUrlOverride(): string | null {
  return override;
}

export async function loadStoredApiUrl(): Promise<string | null> {
  try {
    const raw = await AsyncStorage.getItem(API_URL_STORAGE_KEY);
    override = raw ? normalizeApiUrl(raw) : null;
  } catch {
    override = null;
  }
  return override;
}

/** Saves the API address chosen in Settings so a compiled APK can point at any reachable server. */
export async function saveStoredApiUrl(input: string): Promise<string> {
  const clean = normalizeApiUrl(input);
  if (!clean) throw new Error('invalid_api_url');
  override = clean;
  try {
    await AsyncStorage.setItem(API_URL_STORAGE_KEY, clean);
  } catch {
    // Keep the in-memory override even if storage is unavailable.
  }
  return clean;
}
