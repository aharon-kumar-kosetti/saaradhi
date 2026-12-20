import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module.js';
import { AllExceptionsFilter } from '../src/common/http-exception.filter.js';

const EXPLAIN_SLA_MS = 8_000;
const PDF_BYTES = Buffer.from('%PDF-1.4\nmain flow test pdf\n');
const SAMPLE_NOTICE = [
  'APSPDCL Electricity Bill Overdue Notice',
  'Reference No: APSPDCL-2026-9081',
  'Amount Due: Rs. 1,850',
  'Due date: 30/11/2026',
  'Official portal: https://apspdcl.in/pay',
].join('\n');

const dir = mkdtempSync(path.join(tmpdir(), 'saaradhi-mainflow-'));
const previous = {
  dir: process.env.API_DATA_DIR,
  secret: process.env.JWT_SECRET,
  ttl: process.env.SHARE_TTL_DAYS,
  supabaseUrl: process.env.SUPABASE_URL,
  supabaseKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
};

describe('main user flow (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    process.env.API_DATA_DIR = dir;
    process.env.JWT_SECRET = 'main-flow-e2e-jwt-secret-value';
    process.env.SHARE_TTL_DAYS = '7';
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;

    const users = [
      {
        id: 'usr_admin_flow',
        name: 'Flow Admin',
        email: 'admin@saaradhi.local',
        role: 'admin',
        language: 'en',
        password_hash: await bcrypt.hash('admin-demo-123', 10),
        linked_elderly_id: null,
        created_at: new Date().toISOString(),
      },
    ];
    writeFileSync(path.join(dir, 'users.json'), JSON.stringify(users), 'utf8');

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
    if (previous.secret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previous.secret;
    if (previous.ttl === undefined) delete process.env.SHARE_TTL_DAYS;
    else process.env.SHARE_TTL_DAYS = previous.ttl;
    if (previous.supabaseUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = previous.supabaseUrl;
    if (previous.supabaseKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = previous.supabaseKey;
  });

  it('walks through health -> extract -> scam check -> explain (< 8s) -> review -> share -> audit', async () => {
    const server = app.getHttpServer();

    await request(server)
      .get('/health')
      .expect(200)
      .expect({ status: 'ok', service: 'saaradhi-api', version: '0.1.0' });

    const extracted = await request(server)
      .post('/extract')
      .send({
        fileName: 'apspdcl-bill.txt',
        mimeType: 'text/plain',
        dataBase64: Buffer.from(SAMPLE_NOTICE).toString('base64'),
      })
      .expect(200);

    expect(extracted.body.fields).toMatchObject({
      department: 'APSPDCL',
      amount: 1850,
      due_date: '2026-11-30',
    });

    const scam = await request(server)
      .post('/scam/check')
      .send({ fields: extracted.body.fields })
      .expect(200);

    expect(['safe', 'suspicious', 'dangerous', 'unsure']).toContain(scam.body.label);
    expect(scam.body.registry).toMatchObject({ entry_found: true, verified: false });

    const started = performance.now();
    const explained = await request(server)
      .post('/explain')
      .send({
        language: 'te',
        fields: {
          ...extracted.body.fields,
          category: 'financial_utility',
          notice_type: 'bill_overdue_disconnection',
        },
      })
      .expect(200);
    const explainMs = performance.now() - started;

    expect(explainMs).toBeLessThan(EXPLAIN_SLA_MS);
    expect(explained.body.no_answer).toBe(false);
    expect(explained.body.advice.length).toBeGreaterThan(0);
    expect(explained.body.citations.length).toBeGreaterThan(0);

    const review = await request(server)
      .post('/review')
      .send({
        reason: 'scam_unsure',
        language: 'te',
        consent: true,
        department: extracted.body.fields.department,
        category: 'financial_utility',
      })
      .expect(201);

    expect(review.body).toMatchObject({ status: 'open', consent: true });

    const share = await request(server)
      .post('/share')
      .send({
        consent: true,
        form_code: 'pension',
        title: 'APSPDCL Notice Summary',
        language: 'te',
        fields: [
          { label: 'Department', value: 'APSPDCL' },
          { label: 'Amount', value: '1850' },
          { label: 'Due date', value: '2026-11-30' },
        ],
        explanation: ['Check the official portal or visit the local office before paying.'],
        pdfBase64: PDF_BYTES.toString('base64'),
      })
      .expect(201);

    const sharePage = await request(server).get(`/share/${share.body.id}`).expect(200);
    expect(sharePage.text).toContain('APSPDCL Notice Summary');

    const sharePdf = await request(server).get(`/share/${share.body.id}/form.pdf`).expect(200);
    expect(sharePdf.headers['content-type']).toBe('application/pdf');
    expect(Buffer.compare(sharePdf.body as Buffer, PDF_BYTES)).toBe(0);

    const login = await request(server)
      .post('/auth/login')
      .send({ email: 'admin@saaradhi.local', password: 'admin-demo-123' })
      .expect(200);

    const audit = await request(server)
      .get('/audit')
      .set('Authorization', `Bearer ${login.body.token}`)
      .expect(200);

    const actions = (audit.body.entries as { action: string }[]).map((entry) => entry.action);
    expect(actions).toEqual(expect.arrayContaining(['share.created', 'share.viewed', 'auth.login']));
    expect(JSON.stringify(audit.body.entries)).not.toContain('APSPDCL-2026-9081');
  });
});
