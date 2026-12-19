import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { config } from 'dotenv';
import { json, type NextFunction, type Request, type Response } from 'express';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { AppModule } from './app.module.js';
import { createRateLimit } from './common/rate-limit.js';

// Load api/.env from the package root in both dev (src/) and prod (dist/).
config({ path: resolve(dirname(fileURLToPath(import.meta.url)), '..', '.env'), quiet: true });

async function bootstrap() {
  // Notices arrive inline as base64, so the default 100 kB parser limit is too small.
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  app.use(json({ limit: '12mb' }));
  // The app can run from a phone or a web browser on a different origin.
  app.enableCors();

  // Simple abuse guard; health checks stay open so monitoring never uses the quota.
  app.use(
    createRateLimit({
      windowMs: positiveInt(process.env.RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000),
      max: positiveInt(process.env.RATE_LIMIT_MAX, 200),
      skip: (req) => req.path === '/health',
    }),
  );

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
