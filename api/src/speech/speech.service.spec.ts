import { ServiceUnavailableException, UnprocessableEntityException } from '@nestjs/common';
import { afterEach, describe, expect, it } from 'vitest';

import { SpeechService, splitForSpeech } from './speech.service.js';

const originalKey = process.env.SARVAM_API_KEY;

afterEach(() => {
  if (originalKey === undefined) delete process.env.SARVAM_API_KEY;
  else process.env.SARVAM_API_KEY = originalKey;
});

function okResponse(payload: unknown): Response {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

describe('splitForSpeech', () => {
  it('keeps short text as one chunk', () => {
    expect(splitForSpeech('  Hello   there.  ', 100)).toEqual(['Hello there.']);
  });

  it('splits long text at sentence ends and never exceeds the limit', () => {
    const text = 'First sentence is here. Second sentence is here. Third sentence is here.';
    const chunks = splitForSpeech(text, 45);
    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) expect(chunk.length).toBeLessThanOrEqual(45);
    expect(chunks.join(' ')).toBe(text);
  });

  it('returns nothing for blank text', () => {
    expect(splitForSpeech('   ', 100)).toEqual([]);
  });
});

describe('SpeechService', () => {
  it('reports not configured without a key and refuses to synthesize', async () => {
    delete process.env.SARVAM_API_KEY;
    const service = new SpeechService();
    expect(service.status().configured).toBe(false);
    await expect(service.synthesize('Hello', 'te')).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('sends the right language code, key and pace to Sarvam', async () => {
    process.env.SARVAM_API_KEY = 'test-key';
    const service = new SpeechService();
    let seenUrl = '';
    let seenKey = '';
    let seenBody: Record<string, unknown> = {};

    const fakeFetch = (async (url: string | URL | Request, init?: RequestInit) => {
      seenUrl = String(url);
      seenKey = (init?.headers as Record<string, string>)['api-subscription-key'] ?? '';
      seenBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return okResponse({ request_id: 'r1', audios: ['QUJD'] });
    }) as typeof fetch;

    const result = await service.synthesize('మీ బిల్లు చెల్లించండి.', 'te', { fetch: fakeFetch });

    expect(seenUrl).toBe('https://api.sarvam.ai/text-to-speech');
    expect(seenKey).toBe('test-key');
    expect(seenBody.language_code).toBe('te-IN');
    expect(seenBody.model).toBe('bulbul:v3');
    expect(seenBody.pace).toBe(0.9);
    expect(result.audios).toEqual(['QUJD']);
    expect(result.mime_type).toBe('audio/wav');
    expect(service.status().configured).toBe(true);
  });

  it('splits long text into several Sarvam requests', async () => {
    process.env.SARVAM_API_KEY = 'test-key';
    const service = new SpeechService();
    let calls = 0;
    const fakeFetch = (async () => {
      calls += 1;
      return okResponse({ audios: [`audio-${calls}`] });
    }) as typeof fetch;

    const sentence = 'This is one full sentence for the test notice text. ';
    const result = await service.synthesize(sentence.repeat(80), 'hi', { fetch: fakeFetch });

    expect(calls).toBeGreaterThan(1);
    expect(result.audios.length).toBe(calls);
  });

  it('returns upstream_unavailable when Sarvam fails', async () => {
    process.env.SARVAM_API_KEY = 'test-key';
    const service = new SpeechService();
    const fakeFetch = (async () => new Response('nope', { status: 500 })) as typeof fetch;

    await expect(service.synthesize('Hello', 'hi', { fetch: fakeFetch })).rejects.toMatchObject({
      response: { code: 'upstream_unavailable' },
    });
  });

  it('returns upstream_unavailable when Sarvam sends no audio', async () => {
    process.env.SARVAM_API_KEY = 'test-key';
    const service = new SpeechService();
    const fakeFetch = (async () => okResponse({ audios: [] })) as typeof fetch;

    await expect(service.synthesize('Hello', 'en', { fetch: fakeFetch })).rejects.toMatchObject({
      response: { code: 'upstream_unavailable' },
    });
  });

  it('reports not configured without a key and refuses to transcribe', async () => {
    delete process.env.SARVAM_API_KEY;
    const service = new SpeechService();
    await expect(service.transcribe(Buffer.from('audio'), 'audio/mp4', 'te')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('sends audio, model and language code to Sarvam speech-to-text', async () => {
    process.env.SARVAM_API_KEY = 'test-key';
    const service = new SpeechService();
    let seenUrl = '';
    let seenKey = '';
    let seenBody: FormData | undefined;

    const fakeFetch = (async (url: string | URL | Request, init?: RequestInit) => {
      seenUrl = String(url);
      seenKey = (init?.headers as Record<string, string>)['api-subscription-key'] ?? '';
      if (init?.body instanceof FormData) seenBody = init.body;
      return okResponse({ request_id: 'r1', transcript: '  Ravi Kumar  ' });
    }) as typeof fetch;

    const result = await service.transcribe(Buffer.from('audio-bytes'), 'audio/mp4', 'te', {
      fetch: fakeFetch,
    });

    expect(seenUrl).toBe('https://api.sarvam.ai/speech-to-text');
    expect(seenKey).toBe('test-key');
    expect(seenBody).toBeInstanceOf(FormData);
    expect((seenBody as FormData).get('language_code')).toBe('te-IN');
    expect((seenBody as FormData).get('model')).toBe('saaras:v4');
    expect((seenBody as FormData).get('file')).toBeInstanceOf(Blob);
    expect(result).toEqual({ text: 'Ravi Kumar', language: 'te', model: 'saaras:v4' });
  });

  it('uses the configured STT model from the environment', async () => {
    process.env.SARVAM_API_KEY = 'test-key';
    process.env.SARVAM_STT_MODEL = 'saaras:v3';
    const service = new SpeechService();
    let model = '';
    const fakeFetch = (async (_url: string | URL | Request, init?: RequestInit) => {
      model = String((init?.body as FormData).get('model'));
      return okResponse({ transcript: 'नमस्ते' });
    }) as typeof fetch;

    const result = await service.transcribe(Buffer.from('audio'), 'audio/mp4', 'hi', {
      fetch: fakeFetch,
    });
    expect(model).toBe('saaras:v3');
    expect(result.text).toBe('नमस्ते');
    delete process.env.SARVAM_STT_MODEL;
  });

  it('returns upstream_unavailable when speech-to-text fails', async () => {
    process.env.SARVAM_API_KEY = 'test-key';
    const service = new SpeechService();
    const fakeFetch = (async () => new Response('nope', { status: 500 })) as typeof fetch;

    await expect(
      service.transcribe(Buffer.from('audio'), 'audio/mp4', 'en', { fetch: fakeFetch }),
    ).rejects.toMatchObject({ response: { code: 'upstream_unavailable' } });
  });

  it('rejects an empty transcript as unreadable', async () => {
    process.env.SARVAM_API_KEY = 'test-key';
    const service = new SpeechService();
    const fakeFetch = (async () => okResponse({ transcript: '   ' })) as typeof fetch;

    await expect(
      service.transcribe(Buffer.from('audio'), 'audio/mp4', 'en', { fetch: fakeFetch }),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });
});
