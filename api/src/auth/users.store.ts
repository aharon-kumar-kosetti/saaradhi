import { Injectable } from '@nestjs/common';

import { dataFile, readJsonFile, writeJsonFile } from '../common/data-file.js';
import type { StoredUser } from './auth.types.js';

function isStoredUser(value: unknown): value is StoredUser {
  if (!value || typeof value !== 'object') return false;
  const record = value as Partial<StoredUser>;
  return (
    typeof record.id === 'string' &&
    typeof record.email === 'string' &&
    typeof record.role === 'string' &&
    typeof record.password_hash === 'string'
  );
}

/** JSON-file user table in api/.data/users.json. Good for one local API instance. */
@Injectable()
export class UserStore {
  private file(): string {
    return dataFile('users.json');
  }

  all(): StoredUser[] {
    const parsed = readJsonFile<unknown>(this.file(), []);
    return Array.isArray(parsed) ? parsed.filter(isStoredUser) : [];
  }

  findById(id: string): StoredUser | null {
    return this.all().find((user) => user.id === id) ?? null;
  }

  findByEmail(email: string): StoredUser | null {
    const wanted = email.trim().toLowerCase();
    return this.all().find((user) => user.email.toLowerCase() === wanted) ?? null;
  }

  saveAll(users: StoredUser[]): void {
    writeJsonFile(this.file(), users);
  }
}
