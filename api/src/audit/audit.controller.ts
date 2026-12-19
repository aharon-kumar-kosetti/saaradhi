import { BadRequestException, Controller, Get, Header, Query, UseGuards } from '@nestjs/common';

import { AuthGuard, CurrentUser, Roles } from '../auth/auth.guard.js';
import type { StoredUser } from '../auth/auth.types.js';
import { AuditService } from './audit.service.js';
import { AUDIT_ACTIONS } from './audit.types.js';

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;

@Controller('audit')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  /** A signed-in user can read their own action history. Other people's rows stay hidden. */
  @Get('me')
  @UseGuards(AuthGuard)
  @Header('cache-control', 'no-store')
  async me(@CurrentUser() user: StoredUser) {
    return { entries: await this.audit.forActor(user.id, DEFAULT_LIMIT) };
  }

  /** Full audit log: admin role only. Every other role gets 403. */
  @Get()
  @UseGuards(AuthGuard)
  @Roles('admin')
  @Header('cache-control', 'no-store')
  async list(
    @CurrentUser() user: StoredUser,
    @Query('limit') rawLimit?: unknown,
    @Query('offset') rawOffset?: unknown,
    @Query('action') rawAction?: unknown,
  ) {
    const limit = parseInteger(rawLimit, DEFAULT_LIMIT, 1, MAX_LIMIT, 'limit');
    const offset = parseInteger(rawOffset, 0, 0, 100_000, 'offset');
    let action: string | undefined;
    if (rawAction !== undefined && rawAction !== '') {
      if (typeof rawAction !== 'string' || !(AUDIT_ACTIONS as readonly string[]).includes(rawAction)) {
        throw new BadRequestException({ code: 'invalid_query', message: 'action is not a known audit action.' });
      }
      action = rawAction;
    }

    const result = await this.audit.list({ limit, offset, action });
    this.audit.record({
      action: 'audit.viewed',
      actor: { id: user.id, role: user.role },
      meta: { limit, offset },
    });
    return result;
  }
}

function parseInteger(raw: unknown, fallback: number, min: number, max: number, field: string): number {
  if (raw === undefined || raw === null || raw === '') return fallback;
  if (typeof raw !== 'string' || !/^\d+$/.test(raw)) {
    throw new BadRequestException({ code: 'invalid_query', message: `${field} must be a whole number.` });
  }
  const value = Number.parseInt(raw, 10);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new BadRequestException({ code: 'invalid_query', message: `${field} must be between ${min} and ${max}.` });
  }
  return value;
}
