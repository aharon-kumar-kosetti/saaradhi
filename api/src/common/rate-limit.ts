import type { NextFunction, Request, Response } from 'express';

export interface RateLimitRule {
  name: string;
  match: (req: Request) => boolean;
  windowMs: number;
  max: number;
}

export interface RateLimitOptions {
  windowMs: number;
  max: number;
  skip?: (req: Request) => boolean;
  /** Stricter limits for hot endpoints (login, extract, speech...). First match wins. */
  rules?: RateLimitRule[];
  /** Test hook: returns the current time in ms. */
  now?: () => number;
}

interface Bucket {
  count: number;
  resetAt: number;
}

interface Policy {
  name: string;
  windowMs: number;
  max: number;
}

const MAX_BUCKETS = 5_000;

/**
 * Fixed-window limit per client IP, kept in memory. One API instance is enough for this app;
 * a shared store (for example Redis) is only needed if we run more than one instance.
 */
export function createRateLimit(options: RateLimitOptions) {
  const { windowMs, max, skip, rules = [], now = () => Date.now() } = options;
  const buckets = new Map<string, Bucket>();

  const prune = (current: number) => {
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= current) buckets.delete(key);
    }
  };

  return (req: Request, res: Response, next: NextFunction): void => {
    if (skip?.(req)) {
      next();
      return;
    }

    const rule = rules.find((candidate) => candidate.match(req));
    const policy: Policy = rule
      ? { name: rule.name, windowMs: rule.windowMs, max: rule.max }
      : { name: 'default', windowMs, max };

    const current = now();
    if (buckets.size > MAX_BUCKETS) prune(current);

    const ip = req.ip ?? req.socket.remoteAddress ?? 'unknown';
    const key = `${policy.name}:${ip}`;
    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= current) {
      bucket = { count: 0, resetAt: current + policy.windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;
    res.setHeader('X-RateLimit-Limit', String(policy.max));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, policy.max - bucket.count)));
    res.setHeader('X-RateLimit-Reset', String(Math.ceil(bucket.resetAt / 1000)));

    if (bucket.count > policy.max) {
      const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - current) / 1000));
      res.setHeader('Retry-After', String(retryAfter));
      res.status(429).json({
        statusCode: 429,
        code: 'rate_limited',
        message: 'Too many requests. Please wait and try again.',
        retry_after: retryAfter,
      });
      return;
    }

    next();
  };
}
