import { BadRequestException, Body, Controller, Get, Header, HttpCode, Post } from '@nestjs/common';

import type { Language } from '../extraction/extraction.types.js';
import { FormFillService } from './formfill.service.js';
import { FORM_FIELD_KINDS, type FieldSpec, type FormFieldKind } from './formfill.types.js';

const MAX_TEXT = 2000;
const MAX_LABEL = 300;
const MAX_OPTIONS = 30;
const MAX_OPTION_LENGTH = 50;

@Controller('forms')
export class FormFillController {
  constructor(private readonly formFill: FormFillService) {}

  @Get('parse-answer/status')
  @Header('cache-control', 'no-store')
  status() {
    return this.formFill.status();
  }

  @Post('parse-answer')
  @HttpCode(200)
  @Header('cache-control', 'no-store')
  async parseAnswer(@Body() body: unknown) {
    const { text, language, field } = parseBody(body);
    return this.formFill.parseAnswer(text, language, field);
  }
}

function parseBody(body: unknown): { text: string; language: Language; field: FieldSpec } {
  if (!body || typeof body !== 'object') {
    throw new BadRequestException({ code: 'invalid_body', message: 'Expected { text, language, field }.' });
  }

  const { text, language, field } = body as Record<string, unknown>;
  if (typeof text !== 'string' || text.trim().length === 0) {
    throw new BadRequestException({ code: 'invalid_body', message: 'text is required.' });
  }
  if (text.length > MAX_TEXT) {
    throw new BadRequestException({ code: 'invalid_body', message: `text must be at most ${MAX_TEXT} characters.` });
  }

  return {
    text: text.trim(),
    language: language === 'te' || language === 'hi' || language === 'en' ? language : 'en',
    field: parseField(field),
  };
}

function parseField(field: unknown): FieldSpec {
  if (!field || typeof field !== 'object') {
    throw new BadRequestException({ code: 'invalid_body', message: 'field is required.' });
  }
  const record = field as Record<string, unknown>;

  const kind = record.kind;
  if (typeof kind !== 'string' || !(FORM_FIELD_KINDS as readonly string[]).includes(kind)) {
    throw new BadRequestException({ code: 'invalid_body', message: 'field.kind is not a known kind.' });
  }

  const label = typeof record.label === 'string' ? record.label.slice(0, MAX_LABEL) : '';
  const question = typeof record.question === 'string' ? record.question.slice(0, MAX_LABEL) : '';

  let options: string[] = [];
  if (Array.isArray(record.options)) {
    options = record.options
      .filter((item): item is string => typeof item === 'string')
      .map((item) => item.trim().slice(0, MAX_OPTION_LENGTH))
      .filter((item) => item.length > 0)
      .slice(0, MAX_OPTIONS);
  }

  return {
    kind: kind as FormFieldKind,
    label,
    question,
    options,
    digits: nonNegativeInt(record.digits),
    minDigits: nonNegativeInt(record.minDigits),
    maxDigits: nonNegativeInt(record.maxDigits),
    min: finiteNumber(record.min),
    max: finiteNumber(record.max),
    uppercase: record.uppercase === true,
  };
}

function nonNegativeInt(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null;
}

function finiteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}
