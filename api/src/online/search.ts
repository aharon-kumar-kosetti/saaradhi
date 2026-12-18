/** Small web search client: reads public search result pages. No API key needed. */

export interface SearchResult {
  title: string;
  url: string;
  snippet: string;
}

const BING_URL = 'https://www.bing.com/search';
const DDG_URL = 'https://html.duckduckgo.com/html/';
const TIMEOUT_MS = 10_000;
const MAX_RESULTS = 6;
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';

/** Returns [] on any network or parsing failure; the caller then says "not checked". */
export async function searchWeb(query: string): Promise<SearchResult[]> {
  if (!query.trim()) return [];

  const bing = await fetchPage(`${BING_URL}?q=${encodeURIComponent(query)}&setlang=en&cc=IN`);
  if (bing) {
    const results = parseBingResults(bing);
    if (results.length > 0) return results.slice(0, MAX_RESULTS);
  }

  // Fallback when Bing shows a challenge page.
  const ddg = await fetchPage(`${DDG_URL}?q=${encodeURIComponent(query)}`);
  return ddg ? parseDuckDuckGoResults(ddg).slice(0, MAX_RESULTS) : [];
}

async function fetchPage(url: string): Promise<string | null> {
  const response = await fetch(url, {
    headers: {
      'user-agent': USER_AGENT,
      accept: 'text/html,application/xhtml+xml',
      'accept-language': 'en-IN,en;q=0.9',
    },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  }).catch(() => null);
  if (!response || !response.ok) return null;
  return response.text().catch(() => null);
}

const BING_BLOCK = /<li class="b_algo"[\s\S]*?<\/li>/gi;
const BING_LINK = /<h2[^>]*>\s*<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i;
const BING_SNIPPET = /<p[^>]*class="[^"]*b_lineclamp[^"]*"[^>]*>([\s\S]*?)<\/p>/i;

export function parseBingResults(html: string): SearchResult[] {
  const results: SearchResult[] = [];
  for (const block of html.matchAll(BING_BLOCK)) {
    const link = BING_LINK.exec(block[0]);
    if (!link) continue;
    const url = resolveBingUrl(decodeEntities(link[1] ?? ''));
    if (!url) continue;
    const title = cleanText(link[2] ?? '');
    if (!title) continue;
    const snippet = cleanText(BING_SNIPPET.exec(block[0])?.[1] ?? '');
    results.push({ title, url, snippet });
  }
  return results;
}

function resolveBingUrl(href: string): string | null {
  const raw = href.trim();
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw) && !/^https?:\/\/(?:www\.)?bing\.com\/ck\//i.test(raw)) {
    return raw;
  }

  try {
    const parsed = new URL(raw, 'https://www.bing.com');
    const encoded = parsed.searchParams.get('u');
    if (encoded) {
      // Bing wraps the target in base64url with an "a1" prefix.
      const base64 = encoded.startsWith('a1') ? encoded.slice(2) : encoded;
      const decoded = Buffer.from(base64, 'base64url').toString('utf8');
      if (/^https?:\/\//i.test(decoded)) return decoded;
    }
    return null;
  } catch {
    return null;
  }
}

const DDG_LINK = /<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
const DDG_SNIPPET = /<a[^>]*class="result__snippet"[^>]*>([\s\S]*?)<\/a>/gi;

export function parseDuckDuckGoResults(html: string): SearchResult[] {
  const links = [...html.matchAll(DDG_LINK)];
  const snippets = [...html.matchAll(DDG_SNIPPET)];
  const results: SearchResult[] = [];

  for (let index = 0; index < links.length; index += 1) {
    const match = links[index];
    if (!match) continue;
    const url = resolveDuckDuckGoUrl(decodeEntities(match[1] ?? ''));
    if (!url) continue;
    const title = cleanText(match[2] ?? '');
    if (!title) continue;
    const snippet = cleanText(snippets[index]?.[1] ?? '');
    results.push({ title, url, snippet });
  }
  return results;
}

function resolveDuckDuckGoUrl(href: string): string | null {
  let raw = href.trim();
  if (!raw) return null;
  if (raw.startsWith('//')) raw = `https:${raw}`;
  try {
    const parsed = new URL(raw, 'https://duckduckgo.com');
    const target = parsed.searchParams.get('uddg');
    if (target) {
      const decoded = decodeURIComponent(target);
      return /^https?:\/\//i.test(decoded) ? decoded : null;
    }
    return /^https?:\/\//i.test(parsed.toString()) ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function cleanText(html: string): string {
  return decodeEntities(html.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function decodeEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number.parseInt(dec, 10)));
}
