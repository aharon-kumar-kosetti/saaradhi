import { BadRequestException, Body, Controller, Get, Header, HttpCode, Post } from '@nestjs/common';

import type { Language } from '../extraction/extraction.types.js';
import { SpeechService } from './speech.service.js';

const MAX_TEXT = 10_000;

@Controller('speech')
export class SpeechController {
  constructor(private readonly speech: SpeechService) {}

  @Get('status')
  @Header('cache-control', 'no-store')
  status() {
    return this.speech.status();
  }

  @Post('tts')
  @HttpCode(200)
  @Header('cache-control', 'no-store')
  async tts(@Body() body: unknown) {
    const { text, language } = parseBody(body);
    return this.speech.synthesize(text, language);
  }
}

function parseBody(body: unknown): { text: string; language: Language } {
  if (!body || typeof body !== 'object') {
    throw new BadRequestException({ code: 'invalid_body', message: 'Expected { text, language }.' });
  }

  const { text, language } = body as { text?: unknown; language?: unknown };
  if (typeof text !== 'string' || text.trim().length === 0) {
    throw new BadRequestException({ code: 'invalid_body', message: 'text is required.' });
  }
  if (text.length > MAX_TEXT) {
    throw new BadRequestException({ code: 'invalid_body', message: `text must be at most ${MAX_TEXT} characters.` });
  }

  return {
    text: text.trim(),
    language: language === 'te' || language === 'hi' || language === 'en' ? language : 'en',
  };
}
