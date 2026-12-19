import { mkdtempSync, rmSync } from 'node:fs';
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

const JWT_SECRET = 'e2e-secret-that-is-long-enough';
const dir = mkdtempSync(path.join(tmpdir(), 'saaradhi-access-'));
const previous = { dir: process.env.API_DATA_DIR, secret: process.env.JWT_SECRET };

describe('role access, protection and audit (e2e)', () => {
  let app: INestApplication<App>;
  let elderlyToken = '';
  let helperToken = '';
  let adminToken = '';

  beforeAll(async () => {
    process.env.API_DATA_DIR = dir;
    process.env.JWT_SECRET = JWT_SECRET;

    const users = [
      {
        id: 'usr_elderly',
        name: 'Demo Elderly',
        email: 'elderly@saaradhi.local',
        role: 'elderly_user',
        language: 'te',
        password_hash: await bcrypt.hash('elderly-demo-123', 10),
        linked_elderly_id: null,
        created_at: new Date().toISOString(),
      },
      {
        id: 'usr_helper',
        name: 'Demo Helper',
        email: 'helper@saaradhi.local',
        role: 'family_helper',
        language: 'en',
        password_hash: await bcrypt.hash('helper-demo-123', 10),
        linked_elderly_id: 'usr_elderly',
        created_at: new Date().toISOString(),
      },
      {
        id: 'usr_admin',
        name: 'Demo Admin',
        email: 'admin@saaradhi.local',
        role: 'admin',
        language: 'en',
        password_hash: await bcrypt.hash('admin-demo-123', 10),
        linked_elderly_id: null,
        created_at: new Date().toISOString(),
      },
    ];
    const { writeFileSync } = await import('node:fs');
    writeFileSync(path.join(dir, 'users.json'), JSON.stringify(users), 'utf8');

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();

    elderlyToken = (await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'elderly@saaradhi.local', password: 'elderly-demo-123' })
      .expect(200)).body.token;
    helperToken = (await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'helper@saaradhi.local', password: 'helper-demo-123' })
      .expect(200)).body.token;
    adminToken = (await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'admin@saaradhi.local', password: 'admin-demo-123' })
      .expect(200)).body.token;
  });

  afterAll(async () => {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
    if (previous.dir === undefined) delete process.env.API_DATA_DIR;
    else process.env.API_DATA_DIR = previous.dir;
    if (previous.secret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previous.secret;
  });

  it('logs in and returns public user data only', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'admin@saaradhi.local', password: 'admin-demo-123' })
      .expect(200);
    expect(response.body.user.role).toBe('admin');
    expect(JSON.stringify(response.body)).not.toContain('password_hash');
    expect(response.body.token).toEqual(expect.any(String));
  });

  it('returns 401 without a token and 400 on a bad login body', async () => {
    await request(app.getHttpServer()).get('/audit').expect(401);
    await request(app.getHttpServer()).post('/auth/login').send({ email: 'x', password: 'y' }).expect(400);
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'elderly@saaradhi.local', password: 'wrong' })
      .expect(401)
      .expect((res) => {
        expect(res.body.code).toBe('invalid_credentials');
      });
  });

  it('lets only admin read the audit log: 403 for other roles', async () => {
    await request(app.getHttpServer())
      .get('/audit')
      .set('Authorization', `Bearer ${elderlyToken}`)
      .expect(403);
    await request(app.getHttpServer())
      .get('/audit')
      .set('Authorization', `Bearer ${helperToken}`)
      .expect(403);

    const response = await request(app.getHttpServer())
      .get('/audit?limit=10')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(Array.isArray(response.body.entries)).toBe(true);
    expect(response.body.entries.some((entry: { action: string }) => entry.action === 'auth.login')).toBe(true);
  });

  it('restricts admin endpoints to admin and keeps personal fields out of responses', async () => {
    await request(app.getHttpServer())
      .get('/admin/users')
      .set('Authorization', `Bearer ${elderlyToken}`)
      .expect(403);
    await request(app.getHttpServer())
      .get('/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200)
      .expect((res) => {
        const body = JSON.stringify(res.body);
        expect(body).not.toContain('password');
        expect(body).not.toContain('elderly@saaradhi.local');
        expect(res.body.users.length).toBeGreaterThanOrEqual(3);
      });
  });

  it('lets a helper see the linked elderly user, never for the elderly role', async () => {
    await request(app.getHttpServer())
      .get('/helper/elderly')
      .set('Authorization', `Bearer ${elderlyToken}`)
      .expect(403);

    const response = await request(app.getHttpServer())
      .get('/helper/elderly')
      .set('Authorization', `Bearer ${helperToken}`)
      .expect(200);
    expect(response.body.elderly).toHaveLength(1);
    expect(response.body.elderly[0].name).toBe('Demo Elderly');
    expect(JSON.stringify(response.body)).not.toContain('password');
    expect(JSON.stringify(response.body)).not.toContain('@saaradhi.local');
  });

  it('audits a critical action with user, time and action, and admin can view it', async () => {
    const textNotice = 'Due date: 30/11/2026\nAmount: Rs. 1,850\nSecret line should not be in audit';
    await request(app.getHttpServer())
      .post('/extract')
      .set('Authorization', `Bearer ${elderlyToken}`)
      .send({
        fileName: 'private-name.txt',
        mimeType: 'text/plain',
        dataBase64: Buffer.from(textNotice).toString('base64'),
      })
      .expect(200);

    const response = await request(app.getHttpServer())
      .get('/audit?action=extract.notice')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const entry = response.body.entries.find((item: { actor_id: string }) => item.actor_id === 'usr_elderly');
    expect(entry).toMatchObject({ action: 'extract.notice', actor_id: 'usr_elderly', actor_role: 'elderly_user' });
    expect(typeof entry.at).toBe('string');
    const serialized = JSON.stringify(response.body);
    expect(serialized).not.toContain('private-name');
    expect(serialized).not.toContain('Secret line');
  });

  it('validates audit query input and returns a 400 with a JSON code', async () => {
    await request(app.getHttpServer())
      .get('/audit?limit=9999')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(400);
    await request(app.getHttpServer())
      .get('/audit?action=not_a_real_action')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(400);
  });

  it('protects review queue and resolve endpoints for admin and enforces consent', async () => {
    await request(app.getHttpServer()).get('/review/queue').expect(401);
    await request(app.getHttpServer())
      .get('/review/queue')
      .set('Authorization', `Bearer ${elderlyToken}`)
      .expect(403);
    await request(app.getHttpServer())
      .get('/review/queue')
      .set('Authorization', `Bearer ${helperToken}`)
      .expect(403);

    const created = await request(app.getHttpServer())
      .post('/review')
      .set('Authorization', `Bearer ${elderlyToken}`)
      .send({
        consent: true,
        reason: 'scam_unsure',
        language: 'te',
        department: 'APSPDCL',
        category: 'financial_utility',
        notice_type: 'bill',
      })
      .expect(201);

    const queueBefore = await request(app.getHttpServer())
      .get('/review/queue')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(queueBefore.body.entries.some((e: { id: string; consent: boolean }) => e.id === created.body.id && e.consent === true)).toBe(true);

    await request(app.getHttpServer())
      .patch(`/review/${created.body.id}/resolve`)
      .set('Authorization', `Bearer ${elderlyToken}`)
      .send({ label: 'safe' })
      .expect(403);

    const resolved = await request(app.getHttpServer())
      .patch(`/review/${created.body.id}/resolve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ label: 'suspicious' })
      .expect(200);
    expect(resolved.body.entry.status).toBe('resolved');
    expect(resolved.body.entry.scam_label).toBe('suspicious');

    const queueAfter = await request(app.getHttpServer())
      .get('/review/queue')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(queueAfter.body.entries.some((e: { id: string }) => e.id === created.body.id)).toBe(false);
  });
});
