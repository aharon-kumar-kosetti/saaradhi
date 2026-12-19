import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { BadRequestException, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { AuditService } from '../audit/audit.service.js';
import { AuthService } from './auth.service.js';
import { hashPassword, verifyPassword } from './password.js';
import { signToken, verifyToken } from './token.js';
import { UserStore } from './users.store.js';

const SECRET = 'test-secret-that-is-long-enough';

describe('auth module', () => {
  let dir: string;
  let auth: AuthService;
  let audit: AuditService;
  let previousDir: string | undefined;
  let previousSecret: string | undefined;

  beforeEach(async () => {
    previousDir = process.env.API_DATA_DIR;
    previousSecret = process.env.JWT_SECRET;
    dir = mkdtempSync(path.join(tmpdir(), 'saaradhi-auth-'));
    process.env.API_DATA_DIR = dir;
    process.env.JWT_SECRET = SECRET;
    delete process.env.AUTH_TOKEN_TTL_HOURS;

    const password_hash = await hashPassword('elderly-demo-123');
    writeFileSync(
      path.join(dir, 'users.json'),
      JSON.stringify([
        {
          id: 'usr_elderly_demo',
          name: 'Demo Elderly',
          email: 'Elderly@Saaradhi.local',
          role: 'elderly_user',
          language: 'te',
          password_hash,
          linked_elderly_id: null,
          created_at: new Date().toISOString(),
        },
      ]),
      'utf8',
    );

    audit = new AuditService();
    auth = new AuthService(new UserStore(), audit);
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
    if (previousDir === undefined) delete process.env.API_DATA_DIR;
    else process.env.API_DATA_DIR = previousDir;
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  });

  it('hashes passwords and never keeps the plain text', async () => {
    const hash = await hashPassword('elderly-demo-123');
    expect(hash).not.toContain('elderly-demo-123');
    expect(await verifyPassword('elderly-demo-123', hash)).toBe(true);
    expect(await verifyPassword('wrong', hash)).toBe(false);
  });

  it('signs and checks a token with the right secret only', () => {
    const token = signToken({ sub: 'u1', role: 'admin' }, SECRET, 60);
    expect(verifyToken(token, SECRET)).toEqual({ sub: 'u1', role: 'admin' });
    expect(verifyToken(token, 'another-secret-that-is-long')).toBeNull();
    expect(verifyToken(`${token}x`, SECRET)).toBeNull();
  });

  it('logs in with email in any case and returns no password hash', async () => {
    const result = await auth.login({ email: 'elderly@saaradhi.local', password: 'elderly-demo-123' });
    expect(result.token_type).toBe('Bearer');
    expect(result.user).toMatchObject({ id: 'usr_elderly_demo', role: 'elderly_user' });
    expect(JSON.stringify(result)).not.toContain('password');
    expect(auth.userFromToken(result.token)?.id).toBe('usr_elderly_demo');
    expect(audit.readAll().map((entry) => entry.action)).toEqual(['auth.login']);
  });

  it('rejects a wrong password without telling which field was wrong', async () => {
    await expect(
      auth.login({ email: 'elderly@saaradhi.local', password: 'wrong-password' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(
      auth.login({ email: 'nobody@saaradhi.local', password: 'whatever' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    const entries = audit.readAll();
    expect(entries.map((entry) => entry.action)).toEqual(['auth.login_failed', 'auth.login_failed']);
    // The attempted email is personal detail and must not be in the audit log.
    expect(JSON.stringify(entries)).not.toContain('nobody@saaradhi.local');
    expect(JSON.stringify(entries)).not.toContain('elderly@saaradhi.local');
  });

  it('validates the login body', async () => {
    await expect(auth.login(null)).rejects.toBeInstanceOf(BadRequestException);
    await expect(auth.login({ email: 'not-an-email', password: 'x' })).rejects.toBeInstanceOf(BadRequestException);
    await expect(auth.login({ email: 'a@b.co', password: '' })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuses login when JWT_SECRET is missing', async () => {
    delete process.env.JWT_SECRET;
    await expect(
      auth.login({ email: 'elderly@saaradhi.local', password: 'elderly-demo-123' }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('stops accepting a token after the user is removed', async () => {
    const result = await auth.login({ email: 'elderly@saaradhi.local', password: 'elderly-demo-123' });
    new UserStore().saveAll([]);
    expect(auth.userFromToken(result.token)).toBeNull();
  });
});
