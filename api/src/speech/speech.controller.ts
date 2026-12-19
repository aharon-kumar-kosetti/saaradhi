import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  PayloadTooLargeException,
  Post,
} from '@nestjs/common';

import type { Language } from '../extraction/extraction.types.js';
import { SpeechService } from './speech.service.js';

const MAX_TEXT = 10_000;
const MAX_AUDIO_BYTES = 2_500_000;
const MAX_BASE64_LENGTH = Math.ceil((MAX_AUDIO_BYTES * 4) / 3) + 64;
const AUDIO_MIME = /^audio\/[a-z0-9][a-z0-9.+-]{1,40}$/i;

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

  @Post('stt')
  @HttpCode(200)
  @Header('cache-control', 'no-store')
  async stt(@Body() body: unknown) {
    const { audio, mimeType, language } = parseAudioBody(body);
    return this.speech.transcribe(audio, mimeType, language);
  }
}

function parseAudioBody(body: unknown): { audio: Buffer; mimeType: string; language: Language } {
  if (!body || typeof body !== 'object') {
    throw new BadRequestException({ code: 'invalid_body', message: 'Expected { audioBase64, mimeType, language }.' });
  }
  const { audioBase64, mimeType, language } = body as Record<string, unknown>;
  if (typeof audioBase64 !== 'string' || audioBase64.trim().length === 0) {
    throw new BadRequestException({ code: 'invalid_body', message: 'audioBase64 is required.' });
  }
  if (audioBase64.length > MAX_BASE64_LENGTH) {
    throw new PayloadTooLargeException({ code: 'too_large', message: 'Audio is larger than 2.5 MB.' });
  }
  if (typeof mimeType !== 'string' || !AUDIO_MIME.test(mimeType.trim())) {
    throw new BadRequestException({ code: 'invalid_body', message: 'mimeType must be an audio type.' });
  }

  const cleaned = audioBase64.replace(/^data:[^;]+;base64,/, '');
  if (!/^[A-Za-z0-9+/=\s]+$/.test(cleaned)) {
    throw new BadRequestException({ code: 'invalid_body', message: 'audioBase64 is not valid base64.' });
  }
  const audio = Buffer.from(cleaned, 'base64');
  if (audio.byteLength === 0) {
    throw new BadRequestException({ code: 'invalid_body', message: 'Audio is empty.' });
  }
  if (audio.byteLength > MAX_AUDIO_BYTES) {
    throw new PayloadTooLargeException({ code: 'too_large', message: 'Audio is larger than 2.5 MB.' });
  }

  return {
    audio,
    mimeType: mimeType.trim().toLowerCase(),
    language: language === 'te' || language === 'hi' || language === 'en' ? language : 'en',
  };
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
