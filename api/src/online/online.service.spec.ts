import { describe, expect, it } from 'vitest';

import { EMPTY_FIELDS, type ExtractionFields } from '../extraction/extraction.types.js';
import { OnlineService, dueStatusOf } from './online.service.js';

function fields(overrides: Partial<ExtractionFields>): ExtractionFields {
  return { ...EMPTY_FIELDS, ...overrides };
}

const RESULTS = [
  { title: 'APSPDCL official', url: 'https://apspdcl.in/', snippet: 'Official website of APSPDCL.' },
  { title: 'Fake bill app warning', url: 'https://example.org/warning', snippet: 'Beware of fake apps.' },
];

describe('dueStatusOf', () => {
  const now = new Date('2026-12-18T10:00:00Z');

  it('classifies expired, due soon, active and missing dates', () => {
    expect(dueStatusOf('2026-12-17', now)).toBe('expired');
    expect(dueStatusOf('2026-12-18', now)).toBe('due_soon');
    expect(dueStatusOf('2026-12-25', now)).toBe('due_soon');
    expect(dueStatusOf('2026-12-26', now)).toBe('active');
    expect(dueStatusOf(null, now)).toBe('unknown');
  });
});

describe('OnlineService', () => {
  const service = new OnlineService();
  const now = new Date('2026-12-18T10:00:00Z');

  it('returns checked false when search finds nothing', async () => {
    const result = await service.check(
      { fields: fields({ department: 'APSPDCL', due_date: '2026-12-01' }) },
      { search: async () => [], complete: async () => null, now },
    );
    expect(result.checked).toBe(false);
    expect(result.due_status).toBe('expired');
    expect(result.legitimacy).toBe('unknown');
  });

  it('keeps only sources that came from the search results', async () => {
    const result = await service.check(
      { fields: fields({ department: 'APSPDCL', due_date: '2026-12-30' }), language: 'en' },
      {
        search: async () => RESULTS,
        complete: async () =>
          JSON.stringify({
            legitimacy: 'legit',
            age: 'new',
            summary: 'APSPDCL is a real electricity company. Pay only on its official website.',
            sources: ['https://apspdcl.in/', 'https://made-up.example/fake'],
          }),
        now,
      },
    );

    expect(result.checked).toBe(true);
    expect(result.due_status).toBe('active');
    expect(result.legitimacy).toBe('legit');
    expect(result.age).toBe('new');
    expect(result.sources).toEqual([{ title: 'APSPDCL official', url: 'https://apspdcl.in/' }]);
  });

  it('falls back to unknown for bad enum values', async () => {
    const result = await service.check(
      { fields: fields({ department: 'APSPDCL' }) },
      {
        search: async () => RESULTS,
        complete: async () => JSON.stringify({ legitimacy: 'totally safe', age: 'ancient', summary: 'x' }),
        now,
      },
    );
    expect(result.checked).toBe(true);
    expect(result.legitimacy).toBe('unknown');
    expect(result.age).toBe('unknown');
  });
});
