import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module.js';
import { AllExceptionsFilter } from '../src/common/http-exception.filter.js';

const dir = mkdtempSync(path.join(tmpdir(), 'saaradhi-share-'));
const previous = { dir: process.env.API_DATA_DIR, ttl: process.env.SHARE_TTL_DAYS };
const PDF_BASE64 = Buffer.from('%PDF-1.4\nfake test pdf\n').toString('base64');

function payload(overrides: Record<string, unknown> = {}) {
  return {
    consent: true,
    form_code: 'pension',
    title: 'Pension form',
    language: 'te',
    fields: [
      { label: 'Full name', value: 'Ravi Kumar' },
      { label: 'Aadhaar', value: '123456789012' },
    ],
    explanation: ['Check every detail before you submit at the office.'],
    pdfBase64: PDF_BASE64,
    ...overrides,
  };
}

describe('family share links (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    process.env.API_DATA_DIR = dir;
    process.env.SHARE_TTL_DAYS = '7';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
    if (previous.dir === undefined) delete process.env.API_DATA_DIR;
    else process.env.API_DATA_DIR = previous.dir;
    if (previous.ttl === undefined) delete process.env.SHARE_TTL_DAYS;
    else process.env.SHARE_TTL_DAYS = previous.ttl;
  });

  it('requires consent and a real PDF', async () => {
    await request(app.getHttpServer())
      .post('/share')
      .send(payload({ consent: false }))
      .expect(400)
      .expect((res) => expect(res.body.code).toBe('consent_required'));

    await request(app.getHttpServer())
      .post('/share')
      .send(payload({ pdfBase64: Buffer.from('not a pdf').toString('base64') }))
      .expect(400)
      .expect((res) => expect(res.body.code).toBe('invalid_body'));

    await request(app.getHttpServer())
      .post('/share')
      .send(payload({ form_code: 'unknown' }))
      .expect(400);
  });

  it('creates a link, escapes the HTML page, serves the PDF and writes an audit line', async () => {
    const created = await request(app.getHttpServer())
      .post('/share')
      .send(
        payload({
          fields: [
            { label: 'Name', value: 'Ravi Kumar' },
            { label: 'Address', value: '<script>alert(1)</script>' },
          ],
        }),
      )
      .expect(201);

    expect(created.body.id).toEqual(expect.any(String));
    expect(created.body.url).toContain(`/share/${created.body.id}`);
    expect(new Date(created.body.expires_at).getTime()).toBeGreaterThan(Date.now());

    const page = await request(app.getHttpServer()).get(`/share/${created.body.id}`).expect(200);
    expect(page.headers['content-type']).toContain('text/html');
    expect(page.headers['content-security-policy']).toContain("default-src 'none'");
    expect(page.text).toContain('Pension form');
    expect(page.text).toContain('Ravi Kumar');
    expect(page.text).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(page.text).not.toContain('<script>alert(1)</script>');

    const pdf = await request(app.getHttpServer())
      .get(`/share/${created.body.id}/form.pdf`)
      .expect(200);
    expect(pdf.headers['content-type']).toBe('application/pdf');
    expect(Buffer.compare(pdf.body as Buffer, Buffer.from('%PDF-1.4\nfake test pdf\n'))).toBe(0);

    const auditPath = path.join(dir, 'audit-log.json');
    const audit = JSON.parse(readFileSync(auditPath, 'utf8')) as { action: string; target_id: string }[];
    expect(audit.some((entry) => entry.action === 'share.created' && entry.target_id === created.body.id)).toBe(
      true,
    );
    expect(audit.some((entry) => entry.action === 'share.viewed' && entry.target_id === created.body.id)).toBe(
      true,
    );
  });

  it('returns 404 for unknown or expired links', async () => {
    await request(app.getHttpServer()).get('/share/not-a-valid-id').expect(404);

    const created = await request(app.getHttpServer()).post('/share').send(payload()).expect(201);
    const metaFile = path.join(dir, 'shares', `${created.body.id}.json`);
    const meta = JSON.parse(readFileSync(metaFile, 'utf8')) as Record<string, unknown>;
    writeFileSync(metaFile, JSON.stringify({ ...meta, expires_at: '2020-01-01T00:00:00.000Z' }), 'utf8');

    await request(app.getHttpServer()).get(`/share/${created.body.id}`).expect(404);
    await request(app.getHttpServer()).get(`/share/${created.body.id}/form.pdf`).expect(404);
  });
});
