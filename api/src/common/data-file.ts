import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

/** Local API state lives in api/.data (gitignored). API_DATA_DIR lets tests pick a temp folder. */
export function dataDir(): string {
  const configured = (process.env.API_DATA_DIR ?? '').trim();
  return configured || path.join(process.cwd(), '.data');
}

export function dataFile(name: string): string {
  return path.join(dataDir(), name);
}

export function readJsonFile<T>(file: string, fallback: T): T {
  if (!existsSync(file)) return fallback;
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as T;
  } catch {
    return fallback;
  }
}

export function writeJsonFile(file: string, value: unknown): void {
  const directory = path.dirname(file);
  if (!existsSync(directory)) mkdirSync(directory, { recursive: true });
  writeFileSync(file, JSON.stringify(value, null, 2), 'utf8');
}
