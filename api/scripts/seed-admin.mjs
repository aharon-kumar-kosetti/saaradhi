// Provisions or updates a real admin account in api/.data/users.json from api/.env.
// Usage: npm run seed:admin   (from the api folder)
// Required env vars in api/.env: ADMIN_EMAIL (or ADMIN_USERNAME) and ADMIN_PASSWORD
import bcrypt from 'bcryptjs';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { config } from 'dotenv';

config({ path: path.resolve(process.cwd(), '.env'), quiet: true });

const rawEmail = (process.env.ADMIN_EMAIL ?? process.env.ADMIN_USERNAME ?? '').trim().toLowerCase();
const rawPassword = process.env.ADMIN_PASSWORD ?? '';
const rawName = (process.env.ADMIN_NAME ?? 'Saaradhi Admin').trim();

if (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
  console.error('Error: Set a valid ADMIN_EMAIL in api/.env before running npm run seed:admin.');
  process.exit(1);
}

if (rawPassword.length < 8) {
  console.error('Error: Set ADMIN_PASSWORD (at least 8 characters) in api/.env before running npm run seed:admin.');
  process.exit(1);
}

const dataDir = (process.env.API_DATA_DIR ?? '').trim() || path.join(process.cwd(), '.data');
const file = path.join(dataDir, 'users.json');

let existing = [];
if (existsSync(file)) {
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8'));
    if (Array.isArray(parsed)) existing = parsed;
  } catch {
    existing = [];
  }
}

const password_hash = await bcrypt.hash(rawPassword, 10);
const now = new Date().toISOString();
const idx = existing.findIndex((u) => typeof u?.email === 'string' && u.email.toLowerCase() === rawEmail);

if (idx >= 0) {
  existing[idx] = {
    ...existing[idx],
    name: rawName || existing[idx].name,
    role: 'admin',
    password_hash,
  };
  console.log(`Updated existing admin user (${rawEmail}) in ${file}`);
} else {
  existing.push({
    id: `usr_admin_${Date.now().toString(36)}`,
    name: rawName || 'Saaradhi Admin',
    email: rawEmail,
    role: 'admin',
    language: 'en',
    password_hash,
    linked_elderly_id: null,
    created_at: now,
  });
  console.log(`Created admin user (${rawEmail}) in ${file}`);
}

if (!existsSync(dataDir)) mkdirSync(dataDir, { recursive: true });
writeFileSync(file, JSON.stringify(existing, null, 2), 'utf8');
