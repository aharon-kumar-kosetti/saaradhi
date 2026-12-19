import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';

import type { Language } from '../extraction/extraction.types.js';

const ENDPOINT = 'https://api.sarvam.ai/text-to-speech';
const STT_ENDPOINT = 'https://api.sarvam.ai/speech-to-text';
const TIMEOUT_MS = 30_000;
/** Sarvam accepts up to 2,500 characters per request. */
const CHUNK_LIMIT = 2500;
const DEFAULT_MODEL = 'bulbul:v3';
const DEFAULT_STT_MODEL = 'saaras:v4';
const DEFAULT_SPEAKER = 'shubh';
/** Slightly slower speech helps older listeners. */
const PACE = 0.9;

const LANGUAGE_CODES: Record<Language, string> = {
  te: 'te-IN',
  hi: 'hi-IN',
  en: 'en-IN',
};

export interface SpeechResult {
  /** Base64 WAV audio, one item per chunk of the input text. Play them in order. */
  audios: string[];
  mime_type: 'audio/wav';
  model: string;
  language: Language;
}

export interface SpeechOptions {
  fetch?: typeof fetch;
}

export interface SpeechToTextResult {
  text: string;
  language: Language;
  model: string;
}

@Injectable()
export class SpeechService {
  private readonly apiKey = (process.env.SARVAM_API_KEY ?? '').trim();
  private readonly model = (process.env.SARVAM_TTS_MODEL ?? '').trim() || DEFAULT_MODEL;
  private readonly sttModel = (process.env.SARVAM_STT_MODEL ?? '').trim() || DEFAULT_STT_MODEL;
  private readonly speaker = (process.env.SARVAM_TTS_SPEAKER ?? '').trim() || DEFAULT_SPEAKER;

  status() {
    return {
      configured: this.apiKey.length > 0,
      provider: 'sarvam',
      model: this.model,
      stt_model: this.sttModel,
    };
  }

  /**
   * Turns text into spoken audio with Sarvam. Long text is split into chunks so every request
   * stays under the 2,500 character limit. Throws Nest HTTP errors the app can map to a fallback.
   */
  async synthesize(text: string, language: Language, options: SpeechOptions = {}): Promise<SpeechResult> {
    if (!this.apiKey) {
      throw new ServiceUnavailableException({
        code: 'not_configured',
        message: 'SARVAM_API_KEY is not set. The app will use the phone voice.',
      });
    }

    const chunks = splitForSpeech(text, CHUNK_LIMIT);
    if (chunks.length === 0) {
      throw new BadRequestException({ code: 'invalid_body', message: 'text is required.' });
    }

    const doFetch = options.fetch ?? fetch;
    const audios: string[] = [];
    for (const chunk of chunks) {
      audios.push(await this.requestChunk(chunk, language, doFetch));
    }

    return { audios, mime_type: 'audio/wav', model: this.model, language };
  }

  /**
   * Transcribes a short voice answer with Sarvam. The API key never leaves this process, and
   * the audio is not logged or stored.
   */
  async transcribe(
    audio: Buffer,
    mimeType: string,
    language: Language,
    options: SpeechOptions = {},
  ): Promise<SpeechToTextResult> {
    if (!this.apiKey) {
      throw new ServiceUnavailableException({
        code: 'not_configured',
        message: 'SARVAM_API_KEY is not set. Type the answer instead.',
      });
    }
    if (audio.byteLength === 0) {
      throw new BadRequestException({ code: 'invalid_body', message: 'Audio is empty.' });
    }

    const doFetch = options.fetch ?? fetch;
    const body = new FormData();
    body.append('file', new Blob([new Uint8Array(audio)], { type: mimeType }), audioFileName(mimeType));
    body.append('model', this.sttModel);
    body.append('language_code', LANGUAGE_CODES[language]);

    const request = () =>
      doFetch(STT_ENDPOINT, {
        method: 'POST',
        headers: { 'api-subscription-key': this.apiKey },
        body,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      }).catch(() => null);

    let response = await request();
    if (response && (response.status === 429 || response.status === 503)) {
      await new Promise((resolve) => setTimeout(resolve, 800));
      response = await request();
    }
    if (!response || !response.ok) {
      throw new BadGatewayException({
        code: 'upstream_unavailable',
        message: `Sarvam speech-to-text failed (${response ? response.status : 'network error'}).`,
      });
    }

    const payload = (await response.json().catch(() => null)) as
      | { transcript?: unknown; text?: unknown }
      | null;
    const raw = typeof payload?.transcript === 'string' ? payload.transcript : payload?.text;
    const text = typeof raw === 'string' ? raw.trim() : '';
    if (!text) {
      throw new UnprocessableEntityException({
        code: 'unreadable',
        message: 'No speech was recognised. Please try again.',
      });
    }

    return { text: text.slice(0, 2000), language, model: this.sttModel };
  }

  private async requestChunk(chunk: string, language: Language, doFetch: typeof fetch): Promise<string> {
    const body = JSON.stringify({
      text: chunk,
      language_code: LANGUAGE_CODES[language],
      model: this.model,
      speaker: this.speaker,
      pace: PACE,
      enable_preprocessing: true,
    });

    const request = () =>
      doFetch(ENDPOINT, {
        method: 'POST',
        headers: { 'api-subscription-key': this.apiKey, 'content-type': 'application/json' },
        body,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      }).catch(() => null);

    let response = await request();
    if (response && (response.status === 429 || response.status === 503)) {
      await new Promise((resolve) => setTimeout(resolve, 800));
      response = await request();
    }
    if (!response || !response.ok) {
      throw new BadGatewayException({
        code: 'upstream_unavailable',
        message: `Sarvam text-to-speech failed (${response ? response.status : 'network error'}).`,
      });
    }

    const payload = (await response.json().catch(() => null)) as { audios?: unknown } | null;
    const audio = Array.isArray(payload?.audios)
      ? payload.audios.filter((item): item is string => typeof item === 'string').join('')
      : '';
    if (!audio) {
      throw new BadGatewayException({
        code: 'upstream_unavailable',
        message: 'Sarvam text-to-speech returned no audio.',
      });
    }
    return audio;
  }
}

function audioFileName(mimeType: string): string {
  const type = mimeType.toLowerCase();
  if (type.includes('webm')) return 'answer.webm';
  if (type.includes('wav')) return 'answer.wav';
  if (type.includes('mpeg') || type.includes('mp3')) return 'answer.mp3';
  if (type.includes('3gp') || type.includes('3gpp')) return 'answer.3gp';
  if (type.includes('ogg')) return 'answer.ogg';
  return 'answer.m4a';
}

/**
 * Splits text into chunks no longer than `limit` characters. It prefers sentence ends, then word
 * breaks, so a pause does not fall in the middle of a word.
 */
export function splitForSpeech(text: string, limit = CHUNK_LIMIT): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= limit) return [clean];

  const chunks: string[] = [];
  let rest = clean;

  while (rest.length > limit) {
    const window = rest.slice(0, limit);
    const sentenceEnd = Math.max(
      window.lastIndexOf('. '),
      window.lastIndexOf('! '),
      window.lastIndexOf('? '),
      window.lastIndexOf('। '),
    );
    const wordEnd = window.lastIndexOf(' ');
    const cut = sentenceEnd > limit * 0.4 ? sentenceEnd + 1 : wordEnd > 0 ? wordEnd : limit;
    chunks.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) chunks.push(rest);

  return chunks.filter((chunk) => chunk.length > 0);
}
