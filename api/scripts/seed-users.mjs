// Creates the three demo accounts in api/.data/users.json with hashed passwords.
// Usage: npm run seed:users   (from the api folder)
// Optional: set SEED_ELDERLY_PASSWORD / SEED_HELPER_PASSWORD / SEED_ADMIN_PASSWORD in api/.env
import bcrypt from 'bcryptjs';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { config } from 'dotenv';

config({ path: path.resolve(process.cwd(), '.env'), quiet: true });

const dataDir = (process.env.API_DATA_DIR ?? '').trim() || path.join(process.cwd(), '.data');
const file = path.join(dataDir, 'users.json');

const accounts = [
  {
    id: 'usr_elderly_demo',
    name: 'Demo Elderly User',
    email: 'elderly@saaradhi.local',
    role: 'elderly_user',
    language: 'te',
    password: process.env.SEED_ELDERLY_PASSWORD || 'elderly-demo-123',
    linked_elderly_id: null,
  },
  {
    id: 'usr_helper_demo',
    name: 'Demo Family Helper',
    email: 'helper@saaradhi.local',
    role: 'family_helper',
    language: 'en',
    password: process.env.SEED_HELPER_PASSWORD || 'helper-demo-123',
    linked_elderly_id: 'usr_elderly_demo',
  },
  {
    id: 'usr_admin_demo',
    name: 'Demo Admin',
    email: 'admin@saaradhi.local',
    role: 'admin',
    language: 'en',
    password: process.env.SEED_ADMIN_PASSWORD || 'admin-demo-123',
    linked_elderly_id: null,
  },
];

const now = new Date().toISOString();
const users = [];

for (const account of accounts) {
  const password_hash = await bcrypt.hash(account.password, 10);
  users.push({
    id: account.id,
    name: account.name,
    email: account.email,
    role: account.role,
    language: account.language,
    password_hash,
    linked_elderly_id: account.linked_elderly_id,
    created_at: now,
  });
}

if (!existsSync(dataDir)) mkdirSync(dataDir, { recursive: true });
writeFileSync(file, JSON.stringify(users, null, 2), 'utf8');

console.log(`Seeded ${users.length} users into ${file}`);
for (const account of accounts) {
  console.log(`  ${account.role.padEnd(14)} ${account.email} / ${account.password}`);
}
console.log('Demo passwords only. Change them before any real use.');
