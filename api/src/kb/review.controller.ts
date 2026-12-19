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
  Req,
  UseGuards,
} from '@nestjs/common';

import { AuditService } from '../audit/audit.service.js';
import { AuthGuard, OptionalAuthGuard, Roles, actorOf, type AuthedRequest } from '../auth/auth.guard.js';
import { isLanguage } from '../extraction/extraction.types.js';
import {
  enqueueReview,
  listReviews,
  resolveReview,
  reviewCount,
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
  status() {
    return { open: reviewCount() };
  }

  @Post()
  @HttpCode(201)
  @UseGuards(OptionalAuthGuard)
  @Header('cache-control', 'no-store')
  create(@Body() body: unknown, @Req() req: AuthedRequest) {
    const entry = enqueueReview(parseBody(body));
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
  queue(@Req() req: AuthedRequest) {
    if (req.user?.role !== 'admin') {
      throw new ForbiddenException({ code: 'forbidden', message: 'Admin access required.' });
    }
    const entries = listReviews({ consentOnly: true, status: 'open' });
    this.audit.record({
      action: 'admin.review_viewed',
      actor: { id: req.user.id, role: req.user.role },
      meta: { count: entries.length },
    });
    return { open: entries.length, entries };
  }

  @Patch(':id/resolve')
  @UseGuards(AuthGuard)
  @Roles('admin')
  @Header('cache-control', 'no-store')
  resolve(@Param('id') id: string, @Body() body: unknown, @Req() req: AuthedRequest) {
    if (req.user?.role !== 'admin') {
      throw new ForbiddenException({ code: 'forbidden', message: 'Admin access required.' });
    }
    const label = parseResolveLabel(body);
    const updated = resolveReview(id, label, req.user.id);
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

function parseResolveLabel(body: unknown): ReviewResolveLabel {
  if (!body || typeof body !== 'object') {
    throw new BadRequestException({ code: 'invalid_body', message: 'Expected a JSON body.' });
  }
  const label = (body as Record<string, unknown>).label;
  if (typeof label !== 'string' || !(RESOLVE_LABELS as readonly string[]).includes(label)) {
    throw new BadRequestException({
      code: 'invalid_label',
      message: 'label must be safe, suspicious or dangerous.',
    });
  }
  return label as ReviewResolveLabel;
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
