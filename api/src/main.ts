import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { config } from 'dotenv';
import { json, urlencoded, type NextFunction, type Request, type Response } from 'express';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { AppModule } from './app.module.js';
import { AllExceptionsFilter } from './common/http-exception.filter.js';
import { createRateLimit, type RateLimitRule } from './common/rate-limit.js';

// Load api/.env from the package root in both dev (src/) and prod (dist/).
config({ path: resolve(dirname(fileURLToPath(import.meta.url)), '..', '.env'), quiet: true });

async function bootstrap() {
  // Notices arrive inline as base64, so the default 100 kB parser limit is too small.
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  app.use(json({ limit: '12mb' }));
  app.use(urlencoded({ extended: false, limit: '64kb' }));
  // Bad JSON or an oversized body must come back as JSON, never as an HTML error page.
  app.use((error: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      next(error);
      return;
    }
    const status = (error as { status?: number } | null)?.status;
    if (status === 413) {
      res.status(413).json({ statusCode: 413, code: 'too_large', message: 'Request body is too large.' });
      return;
    }
    if (status === 400) {
      res.status(400).json({ statusCode: 400, code: 'invalid_body', message: 'Request body is not valid JSON.' });
      return;
    }
    next(error);
  });
  // The app can run from a phone or a web browser on a different origin.
  app.enableCors();

  const windowMs = positiveInt(process.env.RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000);
  // Main endpoints get their own limits so one hot endpoint cannot be abused. All return 429.
  const rules: RateLimitRule[] = [
    {
      name: 'login',
      match: (req) => req.method === 'POST' && req.path === '/auth/login',
      windowMs,
      max: positiveInt(process.env.RATE_LIMIT_LOGIN_MAX, 10),
    },
    {
      name: 'extract',
      match: (req) => req.method === 'POST' && req.path === '/extract',
      windowMs,
      max: positiveInt(process.env.RATE_LIMIT_EXTRACT_MAX, 30),
    },
    {
      name: 'speech',
      match: (req) => req.method === 'POST' && (req.path === '/speech/tts' || req.path === '/speech/stt'),
      windowMs,
      max: positiveInt(process.env.RATE_LIMIT_SPEECH_MAX, 60),
    },
    {
      name: 'formfill',
      match: (req) => req.method === 'POST' && req.path === '/forms/parse-answer',
      windowMs,
      max: positiveInt(process.env.RATE_LIMIT_FORMFILL_MAX, 60),
    },
    {
      name: 'review',
      match: (req) => req.method === 'POST' && req.path === '/review',
      windowMs,
      max: positiveInt(process.env.RATE_LIMIT_REVIEW_MAX, 20),
    },
    {
      name: 'share',
      match: (req) =>
        req.method === 'POST' && (req.path === '/share' || /^\/share\/[^/]+\/edits$/.test(req.path)),
      windowMs,
      max: positiveInt(process.env.RATE_LIMIT_SHARE_MAX, 20),
    },
  ];

  // Simple abuse guard; health checks stay open so monitoring never uses the quota.
  app.use(
    createRateLimit({
      windowMs,
      max: positiveInt(process.env.RATE_LIMIT_MAX, 200),
      skip: (req) => req.path === '/health',
      rules,
    }),
  );

  app.useGlobalFilters(new AllExceptionsFilter());

  // Path and status only: request bodies hold notice text and images and must never be logged.
  const httpLogger = new Logger('HTTP');
  app.use((req: Request, res: Response, next: NextFunction) => {
    const started = Date.now();
    res.on('finish', () => {
      httpLogger.log(`${req.method} ${req.path} ${res.statusCode} ${Date.now() - started}ms`);
    });
    next();
  });

  const port = positiveInt(process.env.PORT, 3000);

  // All interfaces by default so a phone on the same Wi-Fi can reach the API.
  // Set HOST=127.0.0.1 to restrict the API to this computer only.
  const host = (process.env.HOST ?? '').trim() || '0.0.0.0';

  await app.listen(port, host);
}

/** Some shells export PORT=0; treat anything not a positive integer as the fallback. */
function positiveInt(raw: string | undefined, fallback: number): number {
  const value = Number.parseInt(raw ?? '', 10);
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

await bootstrap();
