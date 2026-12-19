import type { NextFunction, Request, Response } from 'express';
import { describe, expect, it } from 'vitest';

import { createRateLimit } from './rate-limit.js';

function fakeRequest(path: string, method = 'POST', ip = '1.2.3.4'): Request {
  return { path, method, ip, socket: { remoteAddress: ip } } as unknown as Request;
}

function fakeResponse() {
  const headers: Record<string, string> = {};
  const result = {
    statusCode: 200,
    body: null as unknown,
    headers,
    setHeader(name: string, value: string) {
      headers[name.toLowerCase()] = value;
    },
    status(code: number) {
      result.statusCode = code;
      return result;
    },
    json(payload: unknown) {
      result.body = payload;
      return result;
    },
  };
  return result;
}

describe('createRateLimit', () => {
  it('returns 429 after the configured max', () => {
    let current = 1_000;
    const limit = createRateLimit({ windowMs: 60_000, max: 2, now: () => current });
    const paths: number[] = [];

    for (let index = 0; index < 3; index += 1) {
      const res = fakeResponse();
      let nextCalled = false;
      limit(fakeRequest('/scam/check'), res as unknown as Response, (() => {
        nextCalled = true;
      }) as NextFunction);
      paths.push(nextCalled ? 200 : res.statusCode);
      if (!nextCalled) {
        expect(res.body).toMatchObject({ statusCode: 429, code: 'rate_limited' });
        expect(res.headers['retry-after']).toBe('60');
      }
    }

    expect(paths).toEqual([200, 200, 429]);
    // After the window passes the same client can call again.
    current += 60_001;
    const after = fakeResponse();
    let nextCalled = false;
    limit(fakeRequest('/scam/check'), after as unknown as Response, (() => {
      nextCalled = true;
    }) as NextFunction);
    expect(nextCalled).toBe(true);
  });

  it('uses a stricter rule for the matched endpoint and keys it per IP', () => {
    const limit = createRateLimit({
      windowMs: 60_000,
      max: 100,
      rules: [{ name: 'login', match: (req) => req.path === '/auth/login', windowMs: 60_000, max: 1 }],
    });

    const first = fakeResponse();
    let firstNext = false;
    limit(fakeRequest('/auth/login', 'POST', '9.9.9.9'), first as unknown as Response, (() => {
      firstNext = true;
    }) as NextFunction);
    expect(firstNext).toBe(true);

    const second = fakeResponse();
    let secondNext = false;
    limit(fakeRequest('/auth/login', 'POST', '9.9.9.9'), second as unknown as Response, (() => {
      secondNext = true;
    }) as NextFunction);
    expect(secondNext).toBe(false);
    expect(second.statusCode).toBe(429);

    // Another client is not affected by the first client's bucket.
    const other = fakeResponse();
    let otherNext = false;
    limit(fakeRequest('/auth/login', 'POST', '8.8.8.8'), other as unknown as Response, (() => {
      otherNext = true;
    }) as NextFunction);
    expect(otherNext).toBe(true);
  });
});
