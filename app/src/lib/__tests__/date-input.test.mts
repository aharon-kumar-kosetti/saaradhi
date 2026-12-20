import assert from 'node:assert/strict';
import test from 'node:test';

import { parseDateInput, toDateInput } from '../date-input.ts';

test('parses Indian DD/MM/YYYY, ISO YYYY-MM-DD, and ISO timestamps', () => {
  assert.equal(parseDateInput('03/04/2026'), '2026-04-03');
  assert.equal(parseDateInput('2026-12-25'), '2026-12-25');
  assert.equal(parseDateInput('2026-12-25T00:00:00Z'), '2026-12-25');
  assert.equal(parseDateInput('2026-12-25T18:30:00+05:30'), '2026-12-25');
  assert.equal(parseDateInput('2026-04-03 10:15:00'), '2026-04-03');
});

test('rejects invalid dates and formats', () => {
  assert.equal(parseDateInput(''), null);
  assert.equal(parseDateInput('31/02/2026'), null);
  assert.equal(parseDateInput('2026-13-01'), null);
  assert.equal(parseDateInput('not a date'), null);
});

test('formats ISO dates back to DD/MM/YYYY for editing', () => {
  assert.equal(toDateInput('2026-12-25'), '25/12/2026');
  assert.equal(toDateInput('2026-12-25T00:00:00Z'), '25/12/2026');
  assert.equal(toDateInput(null), '');
});
