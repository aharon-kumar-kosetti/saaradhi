import { BadRequestException, Body, Controller, Header, HttpCode, Post } from '@nestjs/common';

import type { ExtractionFields, Language } from '../extraction/extraction.types.js';
import { OnlineService } from './online.service.js';
import type { OnlineInput } from './online.types.js';

@Controller('online')
export class OnlineController {
  constructor(private readonly online: OnlineService) {}

  @Post('check')
  @HttpCode(200)
  @Header('cache-control', 'no-store')
  async check(@Body() body: unknown) {
    return this.online.check(parseBody(body));
  }
}

function parseBody(body: unknown): OnlineInput {
  if (!body || typeof body !== 'object') {
    throw new BadRequestException({ code: 'invalid_body', message: 'Expected { fields }.' });
  }

  const { fields, language } = body as { fields?: unknown; language?: unknown };
  if (!fields || typeof fields !== 'object') {
    throw new BadRequestException({ code: 'invalid_body', message: 'fields is required.' });
  }

  const record = fields as Record<string, unknown>;
  const urls = Array.isArray(record.urls)
    ? record.urls.filter((url): url is string => typeof url === 'string').slice(0, 10)
    : [];

  return {
    fields: {
      document_type: record.document_type === 'form' ? 'form' : 'notice',
      form_fields: [],
      department: typeof record.department === 'string' ? record.department : null,
      category: typeof record.category === 'string' ? (record.category as ExtractionFields['category']) : null,
      notice_type: typeof record.notice_type === 'string' ? record.notice_type : null,
      language: typeof record.language === 'string' ? (record.language as ExtractionFields['language']) : null,
      amount: typeof record.amount === 'number' ? record.amount : null,
      due_date: typeof record.due_date === 'string' ? record.due_date : null,
      reference_number: typeof record.reference_number === 'string' ? record.reference_number : null,
      urls,
      required_documents: [],
    },
    language: language === 'te' || language === 'hi' || language === 'en' ? (language as Language) : 'en',
  };
}
