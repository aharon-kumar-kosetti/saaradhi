import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const csvPath = path.join(root, 'official_gov_domains_500.csv');
const registryPath = path.join(root, 'data', 'trusted_registry.json');

const KEEP_JURISDICTIONS = new Map([
  ['Andhra Pradesh', 'AP'],
  ['Telangana', 'TS'],
  ['Central', 'IN'],
]);

/** Small CSV reader that handles quoted fields and commas inside quotes. */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      cell = '';
      if (row.some((value) => value.trim().length > 0)) rows.push(row);
      row = [];
    } else if (ch !== '\r') {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  const [header, ...body] = rows;
  if (!header) return [];
  return body.map((cells) =>
    Object.fromEntries(header.map((name, index) => [name.trim(), (cells[index] ?? '').trim()])),
  );
}

const HOST = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const PLACEHOLDER = /^todo\b/i;

function cleanDomain(value) {
  const host = value.trim().toLowerCase().replace(/\.$/, '');
  if (!HOST.test(host)) return null;
  return host;
}

function hasRealDomain(entry) {
  return Array.isArray(entry?.domains) && entry.domains.some((value) => typeof value === 'string' && value.trim() && !PLACEHOLDER.test(value.trim()));
}

const existing = JSON.parse(readFileSync(registryPath, 'utf8'));
const manualEntries = Array.isArray(existing.departments)
  ? existing.departments.filter((entry) => entry && typeof entry === 'object' && hasRealDomain(entry))
  : [];
const manualDomains = new Set(
  manualEntries.flatMap((entry) => entry.domains).map((value) => cleanDomain(String(value))).filter(Boolean),
);

const rows = parseCsv(readFileSync(csvPath, 'utf8').replace(/^\uFEFF/, ''));
const imported = [];
const seenDomains = new Set(manualDomains);
let skippedOther = 0;
let skippedDuplicate = 0;
let skippedBad = 0;

for (const row of rows) {
  const state = KEEP_JURISDICTIONS.get(row.jurisdiction ?? '');
  if (!state) {
    skippedOther += 1;
    continue;
  }
  const domain = cleanDomain(row.domain ?? '');
  if (!domain) {
    skippedBad += 1;
    continue;
  }
  if (seenDomains.has(domain)) {
    skippedDuplicate += 1;
    continue;
  }
  seenDomains.add(domain);

  const department = (row.department ?? '').replace(/\s+/g, ' ').trim();
  if (!department) {
    skippedBad += 1;
    continue;
  }

  imported.push({
    department,
    state,
    domains: [domain],
    payment_gateways: [],
    ref_regex: null,
    helpline: row.helpline || null,
    portal_url: `https://${domain}`,
    verified: false,
    last_verified: null,
  });
}

const readme =
  'Every entry starts with verified=false. Only the owner sets verified=true and last_verified after ' +
  'checking the department site. Entries imported from official_gov_domains_500.csv are unverified ' +
  'candidates and must not be treated as official.';

const lines = [
  '{',
  `  "_readme": ${JSON.stringify(readme)},`,
  '  "departments": [',
  ...[...manualEntries, ...imported].map((entry, index, list) => {
    const comma = index === list.length - 1 ? '' : ',';
    return `    ${JSON.stringify(entry)}${comma}`;
  }),
  '  ],',
  `  "global_rules": ${JSON.stringify(existing.global_rules ?? {}, null, 2).replace(/\n/g, '\n  ')}`,
  '}',
  '',
];

writeFileSync(registryPath, lines.join('\n'), 'utf8');
console.log(
  `registry: ${manualEntries.length} manual + ${imported.length} imported = ${manualEntries.length + imported.length} entries ` +
    `(skipped: ${skippedOther} other states, ${skippedDuplicate} duplicate, ${skippedBad} bad)`,
);
