import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Header,
  HttpCode,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';

import { AuditService } from '../audit/audit.service.js';
import { AuthGuard, OptionalAuthGuard, Roles, actorOf, type AuthedRequest } from '../auth/auth.guard.js';
import { isLanguage, type Language } from '../extraction/extraction.types.js';
import {
  enqueueReview,
  listReviews,
  resolveReview,
  reviewCount,
  reviewStats,
  REVIEW_REASONS,
  type ReviewInput,
  type ReviewReason,
  type ReviewResolveLabel,
  type ReviewScamLabel,
} from './review.store.js';

const SCAM_LABELS: readonly ReviewScamLabel[] = ['safe', 'suspicious', 'dangerous', 'unsure'];
const RESOLVE_LABELS: readonly ReviewResolveLabel[] = ['safe', 'suspicious', 'dangerous'];

@Controller('review')
export class ReviewController {
  constructor(private readonly audit: AuditService) {}

  @Get('status')
  @Header('cache-control', 'no-store')
  async status() {
    return { open: await reviewCount() };
  }

  @Get('stats')
  @UseGuards(AuthGuard)
  @Roles('admin')
  @Header('cache-control', 'no-store')
  async stats(@Req() req: AuthedRequest) {
    if (req.user?.role !== 'admin') {
      throw new ForbiddenException({ code: 'forbidden', message: 'Admin access required.' });
    }
    return reviewStats();
  }

  @Post()
  @HttpCode(201)
  @UseGuards(OptionalAuthGuard)
  @Header('cache-control', 'no-store')
  async create(@Body() body: unknown, @Req() req: AuthedRequest) {
    const input = parseBody(body);
    const entry = await enqueueReview({ ...input, user_id: req.user?.id ?? null });
    // Codes only: the queue itself has no notice text, so the audit line does not either.
    this.audit.record({
      action: 'review.created',
      actor: actorOf(req),
      targetType: 'review',
      targetId: entry.id,
      meta: { reason: entry.reason },
    });
    return entry;
  }

  @Get('queue')
  @UseGuards(AuthGuard)
  @Roles('admin')
  @Header('cache-control', 'no-store')
  async queue(
    @Req() req: AuthedRequest,
    @Query('status') rawStatus?: unknown,
    @Query('lang') rawLang?: unknown,
  ) {
    if (req.user?.role !== 'admin') {
      throw new ForbiddenException({ code: 'forbidden', message: 'Admin access required.' });
    }
    const status = parseStatusQuery(rawStatus);
    const language = parseLangQuery(rawLang);
    const entries = await listReviews({ consentOnly: true, status, language });
    this.audit.record({
      action: 'admin.review_viewed',
      actor: { id: req.user.id, role: req.user.role },
      meta: { count: entries.length, status },
    });
    return { open: entries.length, entries };
  }

  @Patch(':id/resolve')
  @UseGuards(AuthGuard)
  @Roles('admin')
  @Header('cache-control', 'no-store')
  async resolve(@Param('id') id: string, @Body() body: unknown, @Req() req: AuthedRequest) {
    if (req.user?.role !== 'admin') {
      throw new ForbiddenException({ code: 'forbidden', message: 'Admin access required.' });
    }
    const { label, note } = parseResolveBody(body);
    const updated = await resolveReview(id, label, req.user.id, note);
    if (!updated) {
      throw new NotFoundException({ code: 'not_found', message: 'Review item not found.' });
    }
    this.audit.record({
      action: 'review.resolved',
      actor: { id: req.user.id, role: req.user.role },
      targetType: 'review',
      targetId: updated.id,
      meta: { label },
    });
    return { entry: updated };
  }
}

function parseStatusQuery(raw: unknown): 'open' | 'resolved' {
  if (raw === undefined || raw === '' || raw === 'pending' || raw === 'open') return 'open';
  if (raw === 'resolved') return 'resolved';
  throw new BadRequestException({ code: 'invalid_query', message: 'status must be pending or resolved.' });
}

function parseLangQuery(raw: unknown): Language | undefined {
  if (raw === undefined || raw === '' || raw === 'all') return undefined;
  if (isLanguage(raw)) return raw;
  throw new BadRequestException({ code: 'invalid_query', message: 'lang must be all, te, hi or en.' });
}

function parseResolveBody(body: unknown): { label: ReviewResolveLabel; note?: string } {
  if (!body || typeof body !== 'object') {
    throw new BadRequestException({ code: 'invalid_body', message: 'Expected a JSON body.' });
  }
  const record = body as Record<string, unknown>;
  const label = record.label;
  if (typeof label !== 'string' || !(RESOLVE_LABELS as readonly string[]).includes(label)) {
    throw new BadRequestException({
      code: 'invalid_label',
      message: 'label must be safe, suspicious or dangerous.',
    });
  }
  const note = typeof record.note === 'string' && record.note.trim().length > 0 ? record.note.trim() : undefined;
  return { label: label as ReviewResolveLabel, note };
}

function parseBody(body: unknown): ReviewInput {
  if (!body || typeof body !== 'object') {
    throw new BadRequestException({ code: 'invalid_body', message: 'Expected a JSON body.' });
  }

  const record = body as Record<string, unknown>;
  if (record.consent !== true) {
    // Consent is a hard requirement: nothing is queued for a human without it.
    throw new BadRequestException({ code: 'consent_required', message: 'consent must be true.' });
  }
  if (typeof record.reason !== 'string' || !(REVIEW_REASONS as readonly string[]).includes(record.reason)) {
    throw new BadRequestException({ code: 'invalid_reason', message: 'Unknown review reason.' });
  }
  if (!isLanguage(record.language)) {
    throw new BadRequestException({ code: 'invalid_body', message: 'language must be te, hi or en.' });
  }

  const short = (value: unknown) => (typeof value === 'string' ? value.slice(0, 80) : null);

  const scamLabel =
    typeof record.scam_label === 'string' && (SCAM_LABELS as readonly string[]).includes(record.scam_label)
      ? (record.scam_label as ReviewScamLabel)
      : 'unsure';

  return {
    reason: record.reason as ReviewReason,
    language: record.language,
    department: short(record.department),
    category: short(record.category),
    notice_type: short(record.notice_type),
    scam_label: scamLabel,
  };
}
