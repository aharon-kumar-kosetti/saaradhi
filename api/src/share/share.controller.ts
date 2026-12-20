import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  NotFoundException,
  Param,
  PayloadTooLargeException,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';

import { AuditService } from '../audit/audit.service.js';
import { OptionalAuthGuard, actorOf, type AuthedRequest } from '../auth/auth.guard.js';
import { isLanguage, type Language } from '../extraction/extraction.types.js';
import { renderSharePage } from './share.html.js';
import {
  createShare,
  listShareEdits,
  readShare,
  readSharePdf,
  resolveShareEdit,
  saveShareEdit,
} from './share.store.js';
import { isShareFormCode, type ShareField, type ShareInput } from './share.types.js';

const MAX_FIELDS = 30;
const MAX_EXPLANATION_LINES = 15;
const MAX_PDF_BYTES = 5_000_000;
const MAX_PDF_BASE64 = Math.ceil((MAX_PDF_BYTES * 4) / 3) + 64;
const MAX_LABEL = 120;
const MAX_VALUE = 500;
const MAX_LINE = 600;
const MAX_TITLE = 140;
const MAX_EDITOR_NAME = 60;
const MAX_NOTE = 400;

@Controller('share')
export class ShareController {
  constructor(private readonly audit: AuditService) {}

  @Post()
  @HttpCode(201)
  @UseGuards(OptionalAuthGuard)
  @Header('cache-control', 'no-store')
  create(@Body() body: unknown, @Req() req: AuthedRequest) {
    const input = parseShareBody(body);
    const meta = createShare(input);
    const origin = requestOrigin(req);
    this.audit.record({
      action: 'share.created',
      actor: actorOf(req),
      targetType: 'share',
      targetId: meta.id,
      meta: { form: meta.form_code, language: meta.language },
    });
    return {
      id: meta.id,
      url: `${origin}/share/${meta.id}`,
      expires_at: meta.expires_at,
    };
  }

  @Get(':id/form.pdf')
  pdf(@Param('id') id: string, @Res() res: Response): void {
    const meta = readShare(id);
    const pdf = meta ? readSharePdf(id) : null;
    if (!meta || !pdf) {
      throw new NotFoundException({ code: 'not_found', message: 'This share link is not available.' });
    }
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Length', String(pdf.byteLength));
    res.setHeader('Content-Disposition', `inline; filename="saaradhi-${meta.form_code}.pdf"`);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.end(pdf);
  }

  @Get(':id/edits')
  @Header('cache-control', 'no-store')
  getEdits(@Param('id') id: string) {
    const meta = readShare(id);
    if (!meta) {
      throw new NotFoundException({ code: 'not_found', message: 'This share link is not available.' });
    }
    return { edits: listShareEdits(id) };
  }

  @Post(':id/edits')
  @Header('cache-control', 'no-store')
  suggestEdit(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: AuthedRequest,
    @Res() res: Response,
  ): void {
    const meta = readShare(id);
    if (!meta) {
      throw new NotFoundException({ code: 'not_found', message: 'This share link is not available.' });
    }
    if (!body || typeof body !== 'object') {
      throw new BadRequestException({ code: 'invalid_body', message: 'Expected a body.' });
    }
    const record = body as Record<string, unknown>;
    const consented = record.consent === true || record.consent === 'true' || record.consent === 'on';
    if (!consented) {
      throw new BadRequestException({ code: 'consent_required', message: 'consent must be true.' });
    }

    const editor_name = cleanText(record.editor_name, MAX_EDITOR_NAME) ?? '';
    const note = cleanText(record.note, MAX_NOTE) ?? '';
    const fields = parseSuggestedFields(meta.fields, record);
    const saved = saveShareEdit(id, { editor_name, note, fields });
    if (!saved) {
      throw new NotFoundException({ code: 'not_found', message: 'This share link is not available.' });
    }

    // Audit only the share id and count; editor names and field values stay out of logs.
    this.audit.record({
      action: 'share.edit_suggested',
      actor: actorOf(req),
      targetType: 'share',
      targetId: meta.id,
      meta: { fields: fields.length },
    });

    const acceptsJson = (req.get('accept') ?? '').includes('application/json');
    if (acceptsJson) {
      res.status(201).json(saved);
      return;
    }
    res.redirect(303, `/share/${encodeURIComponent(meta.id)}?edited=1`);
  }

  @Post(':id/edits/:editId/resolve')
  @HttpCode(200)
  @UseGuards(OptionalAuthGuard)
  @Header('cache-control', 'no-store')
  resolveEdit(
    @Param('id') id: string,
    @Param('editId') editId: string,
    @Body() body: unknown,
    @Req() req: AuthedRequest,
  ) {
    const status =
      body && typeof body === 'object' ? (body as { status?: unknown }).status : undefined;
    if (status !== 'accepted' && status !== 'dismissed') {
      throw new BadRequestException({
        code: 'invalid_body',
        message: 'status must be accepted or dismissed.',
      });
    }
    const resolved = resolveShareEdit(id, editId, status);
    if (!resolved) {
      throw new NotFoundException({ code: 'not_found', message: 'Edit suggestion not found.' });
    }
    this.audit.record({
      action: 'share.edit_resolved',
      actor: actorOf(req),
      targetType: 'share',
      targetId: id,
      meta: { status },
    });
    return resolved;
  }

  @Get(':id')
  @Header('cache-control', 'no-store')
  page(@Param('id') id: string, @Query('edited') edited: string | undefined, @Res() res: Response): void {
    const meta = readShare(id);
    if (!meta) {
      throw new NotFoundException({ code: 'not_found', message: 'This share link is not available.' });
    }
    const pendingEdits = listShareEdits(id).filter((item) => item.status === 'pending').length;
    this.audit.record({
      action: 'share.viewed',
      targetType: 'share',
      targetId: meta.id,
      meta: { language: meta.language },
    });
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'self'",
    );
    res.send(renderSharePage(meta, { edited: edited === '1', pendingEdits }));
  }
}

function requestOrigin(req: AuthedRequest): string {
  const configured = (process.env.PUBLIC_API_URL ?? '').trim();
  if (configured) return configured.replace(/\/+$/, '');
  const host = req.get('host') ?? `localhost:${process.env.PORT ?? 3000}`;
  const forwarded = req.get('x-forwarded-proto');
  const protocol = forwarded?.split(',')[0]?.trim() || req.protocol || 'http';
  return `${protocol}://${host}`.replace(/\/+$/, '');
}

function parseShareBody(body: unknown): ShareInput {
  if (!body || typeof body !== 'object') {
    throw new BadRequestException({ code: 'invalid_body', message: 'Expected a JSON body.' });
  }
  const record = body as Record<string, unknown>;
  if (record.consent !== true) {
    throw new BadRequestException({ code: 'consent_required', message: 'consent must be true.' });
  }
  if (!isShareFormCode(record.form_code)) {
    throw new BadRequestException({
      code: 'invalid_body',
      message: 'form_code must be pension, ration_card or income_certificate.',
    });
  }
  if (!isLanguage(record.language)) {
    throw new BadRequestException({ code: 'invalid_body', message: 'language must be te, hi or en.' });
  }
  const title = cleanText(record.title, MAX_TITLE);
  if (!title) {
    throw new BadRequestException({ code: 'invalid_body', message: 'title is required.' });
  }
  const fields = parseFields(record.fields);
  const explanation = parseExplanation(record.explanation);
  const pdf = parsePdf(record.pdfBase64);

  return {
    form_code: record.form_code,
    title,
    language: record.language as Language,
    fields,
    explanation,
    pdf,
  };
}

function parseSuggestedFields(existing: ShareField[], record: Record<string, unknown>): ShareField[] {
  if (Array.isArray(record.fields)) {
    return parseFields(record.fields);
  }
  return existing.map((field, index) => {
    const raw = record[`field_${index}`];
    const value = typeof raw === 'string' ? raw.trim().slice(0, MAX_VALUE) : field.value;
    return { label: field.label, value };
  });
}

function parseFields(raw: unknown): ShareField[] {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_FIELDS) {
    throw new BadRequestException({
      code: 'invalid_body',
      message: `fields must be an array of 1 to ${MAX_FIELDS} items.`,
    });
  }
  return raw.map((entry) => {
    if (!entry || typeof entry !== 'object') {
      throw new BadRequestException({ code: 'invalid_body', message: 'Each field must have label and value.' });
    }
    const item = entry as Record<string, unknown>;
    const label = cleanText(item.label, MAX_LABEL);
    if (!label) {
      throw new BadRequestException({ code: 'invalid_body', message: 'Every field needs a label.' });
    }
    const value = typeof item.value === 'string' ? item.value.trim().slice(0, MAX_VALUE) : '';
    return { label, value };
  });
}

function parseExplanation(raw: unknown): string[] {
  if (!Array.isArray(raw) || raw.length > MAX_EXPLANATION_LINES) {
    throw new BadRequestException({
      code: 'invalid_body',
      message: `explanation must be an array of at most ${MAX_EXPLANATION_LINES} lines.`,
    });
  }
  return raw
    .filter((entry): entry is string => typeof entry === 'string')
    .map((line) => line.trim().slice(0, MAX_LINE))
    .filter((line) => line.length > 0);
}

function parsePdf(raw: unknown): Buffer {
  if (typeof raw !== 'string' || raw.length === 0) {
    throw new BadRequestException({ code: 'invalid_body', message: 'pdfBase64 is required.' });
  }
  if (raw.length > MAX_PDF_BASE64) {
    throw new PayloadTooLargeException({ code: 'too_large', message: 'The PDF is larger than 5 MB.' });
  }
  const cleaned = raw.replace(/^data:application\/pdf;base64,/, '');
  if (!/^[A-Za-z0-9+/=\s]+$/.test(cleaned)) {
    throw new BadRequestException({ code: 'invalid_body', message: 'pdfBase64 is not valid base64.' });
  }
  const pdf = Buffer.from(cleaned, 'base64');
  if (pdf.byteLength === 0 || pdf.subarray(0, 5).toString('ascii') !== '%PDF-') {
    throw new BadRequestException({ code: 'invalid_body', message: 'pdfBase64 is not a PDF file.' });
  }
  if (pdf.byteLength > MAX_PDF_BYTES) {
    throw new PayloadTooLargeException({ code: 'too_large', message: 'The PDF is larger than 5 MB.' });
  }
  return pdf;
}

function cleanText(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}
