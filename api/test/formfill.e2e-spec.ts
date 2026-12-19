import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';

import { AppModule } from '../src/app.module.js';
import { FormFillService } from '../src/formfill/formfill.service.js';

const FIELD = {
  kind: 'date',
  label: 'Date of birth',
  question: 'What is your date of birth?',
  options: [],
  digits: null,
  minDigits: null,
  maxDigits: null,
  min: null,
  max: null,
  uppercase: false,
};

describe('voice answer structuring (e2e)', () => {
  let app: INestApplication<App>;
  let moduleFixture: TestingModule;

  beforeAll(async () => {
    moduleFixture = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(FormFillService)
      .useValue({
        status: () => ({ configured: true }),
        parseAnswer: async (_text: string, _language: string, field: unknown) => ({
          value: field && typeof field === 'object' && (field as { kind?: unknown }).kind === 'date' ? '15/08/1960' : '',
          model: 'test',
        }),
      })
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('POST /forms/parse-answer structures a spoken date into the box value', async () => {
    const response = await request(app.getHttpServer())
      .post('/forms/parse-answer')
      .send({ text: 'my date of birth is 15 August 1960', language: 'en', field: FIELD })
      .expect(200);

    expect(response.body).toEqual({ value: '15/08/1960', model: 'test' });
    expect(response.headers['cache-control']).toBe('no-store');
  });

  it('rejects a missing or invalid body', async () => {
    await request(app.getHttpServer()).post('/forms/parse-answer').send({ language: 'en', field: FIELD }).expect(400);

    await request(app.getHttpServer()).post('/forms/parse-answer').send({ text: 'hello', language: 'en' }).expect(400);

    await request(app.getHttpServer())
      .post('/forms/parse-answer')
      .send({ text: 'hello', language: 'en', field: { ...FIELD, kind: 'nope' } })
      .expect(400);
  });

  it.skipIf(Boolean(process.env.GEMINI_API_KEY))(
    'explains that structuring needs a key when Gemini is not configured',
    async () => {
      const realModule = await Test.createTestingModule({ imports: [AppModule] }).compile();
      const realApp = realModule.createNestApplication();
      await realApp.init();
      await request(realApp.getHttpServer())
        .post('/forms/parse-answer')
        .send({ text: '15 August 1960', language: 'en', field: FIELD })
        .expect(503)
        .expect((res) => expect(res.body.code).toBe('not_configured'));
      await realApp.close();
    },
  );
});
