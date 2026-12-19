/**
 * Minimal Supabase PostgREST helper for server-side modules.
 * Uses SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from env when both are configured.
 */
export function isSupabaseConfigured(): boolean {
  const url = (process.env.SUPABASE_URL ?? '').trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim();
  return url.length > 0 && key.length > 0;
}

export async function supabaseRest<T>(
  pathWithQuery: string,
  init: RequestInit = {},
): Promise<T> {
  const baseUrl = (process.env.SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim();
  if (!baseUrl || !serviceKey) {
    throw new Error('Supabase is not configured');
  }

  const headers = new Headers(init.headers);
  headers.set('apikey', serviceKey);
  headers.set('Authorization', `Bearer ${serviceKey}`);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${baseUrl}/rest/v1/${pathWithQuery}`, {
    ...init,
    headers,
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`Supabase REST ${response.status}: ${detail}`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}
