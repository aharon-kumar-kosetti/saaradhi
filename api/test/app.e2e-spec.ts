import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';

import { AppModule } from './../src/app.module.js';

describe('API (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('GET /health', () => {
    return request(app.getHttpServer())
      .get('/health')
      .expect(200)
      .expect({ status: 'ok', service: 'saaradhi-api', version: '0.1.0' });
  });

  it('GET /extract/status says whether photo reading is configured', async () => {
    const response = await request(app.getHttpServer()).get('/extract/status').expect(200);
    expect(response.body.configured).toEqual(expect.any(Boolean));
    if (response.body.configured) expect(response.body.model).toEqual(expect.any(String));
    else expect(response.body.model).toBeNull();
    expect(response.headers['cache-control']).toBe('no-store');
  });

  it('POST /extract reads plain text without any key', async () => {
    const response = await request(app.getHttpServer())
      .post('/extract')
      .send({
        fileName: 'sample.txt',
        mimeType: 'text/plain',
        dataBase64: Buffer.from('Due date: 30/11/2026\nAmount: Rs. 1,850').toString('base64'),
      })
      .expect(200);

    expect(response.body.fields).toMatchObject({ amount: 1850, due_date: '2026-11-30' });
  });

  it('POST /extract rejects a body with no file', () => {
    return request(app.getHttpServer()).post('/extract').send({ mimeType: 'image/jpeg' }).expect(400);
  });

  it('POST /scam/check labels a lookalike link as dangerous', async () => {
    const response = await request(app.getHttpServer())
      .post('/scam/check')
      .send({
        fields: { department: 'APSPDCL', urls: ['https://apspdcl-bill.xyz/pay'] },
        warnings: ['urgent_language'],
      })
      .expect(200);

    expect(response.body).toMatchObject({ label: 'dangerous' });
    expect(response.body.reasons).toEqual(expect.arrayContaining(['lookalike_domain', 'urgent_language']));
    expect(response.headers['cache-control']).toBe('no-store');
  });

  it('POST /scam/check is unsure about an unverified official link', async () => {
    const response = await request(app.getHttpServer())
      .post('/scam/check')
      .send({ fields: { department: 'APSPDCL', urls: ['https://apspdcl.in/pay'] } })
      .expect(200);

    expect(response.body.label).toBe('unsure');
    expect(response.body.registry).toMatchObject({ entry_found: true, verified: false });
  });

  it('POST /scam/check rejects a body without fields', () => {
    return request(app.getHttpServer()).post('/scam/check').send({ warnings: [] }).expect(400);
  });

  it('GET /explain/status reports the local hybrid corpus', async () => {
    const response = await request(app.getHttpServer()).get('/explain/status').expect(200);
    expect(response.body).toMatchObject({ backend: 'local-hybrid', verified_sources: 0 });
    expect(response.body.chunks).toBeGreaterThan(0);
  });

  it('POST /explain explains an electricity notice with citations', async () => {
    const response = await request(app.getHttpServer())
      .post('/explain')
      .send({
        language: 'te',
        fields: {
          department: 'APSPDCL',
          category: 'financial_utility',
          notice_type: 'bill_overdue_disconnection',
        },
      })
      .expect(200);

    expect(response.body.no_answer).toBe(false);
    expect(response.body.advice).toContain('pay_at_listed_office');
    expect(response.body.citations[0].chunk_id).toBeTruthy();
    expect(response.headers['cache-control']).toBe('no-store');
  });

  it('POST /explain says it does not know when there is nothing to match', async () => {
    const response = await request(app.getHttpServer())
      .post('/explain')
      .send({ language: 'hi', fields: { urls: [], required_documents: [] } })
      .expect(200);

    expect(response.body).toMatchObject({ no_answer: true, review_reason: 'no_kb_answer' });
  });

  it('POST /explain rejects an unsupported language', () => {
    return request(app.getHttpServer())
      .post('/explain')
      .send({ language: 'fr', fields: {} })
      .expect(400);
  });

  it('POST /review refuses to queue without consent', () => {
    return request(app.getHttpServer())
      .post('/review')
      .send({ reason: 'no_kb_answer', language: 'te', consent: false })
      .expect(400);
  });

  it('POST /review queues a consented request', async () => {
    const response = await request(app.getHttpServer())
      .post('/review')
      .send({
        reason: 'no_kb_answer',
        language: 'te',
        consent: true,
        department: 'APSPDCL',
        category: 'financial_utility',
      })
      .expect(201);

    expect(response.body).toMatchObject({ status: 'open', consent: true });
    expect(response.body.summary).toBe('APSPDCL / financial_utility');
  });

  it('POST /speech/stt validates its body', async () => {
    await request(app.getHttpServer()).post('/speech/stt').send({ mimeType: 'audio/mp4' }).expect(400);
    await request(app.getHttpServer())
      .post('/speech/stt')
      .send({ audioBase64: 'not base64!', mimeType: 'audio/mp4', language: 'te' })
      .expect(400);
    await request(app.getHttpServer())
      .post('/speech/stt')
      .send({ audioBase64: Buffer.from('audio').toString('base64'), mimeType: 'text/plain' })
      .expect(400);
  });

  it.skipIf(Boolean(process.env.SARVAM_API_KEY))(
    'POST /speech/stt explains that voice input needs a key',
    async () => {
      await request(app.getHttpServer())
        .post('/speech/stt')
        .send({
          audioBase64: Buffer.from('audio').toString('base64'),
          mimeType: 'audio/mp4',
          language: 'te',
        })
        .expect(503)
        .expect((res) => expect(res.body.code).toBe('not_configured'));
    },
  );

  it.skipIf(Boolean(process.env.GEMINI_API_KEY))(
    'POST /extract explains that photos need a key',
    async () => {
      const response = await request(app.getHttpServer())
        .post('/extract')
        .send({
          fileName: 'photo.jpg',
          mimeType: 'image/jpeg',
          dataBase64: Buffer.from('not-a-real-photo').toString('base64'),
        })
        .expect(503);

      expect(response.body).toMatchObject({ code: 'not_configured' });
    },
  );

  afterEach(async () => {
    await app.close();
  });
});
