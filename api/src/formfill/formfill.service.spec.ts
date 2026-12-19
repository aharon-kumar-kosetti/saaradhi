import { BadGatewayException, ServiceUnavailableException } from '@nestjs/common';
import { afterEach, describe, expect, it } from 'vitest';

import { FormFillService } from './formfill.service.js';

const originalKey = process.env.GEMINI_API_KEY;
const originalModel = process.env.GEMINI_MODEL;

function geminiOk(value: string): Response {
  return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: value }] } }] }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

const FIELD = {
  kind: 'text',
  label: "Father's or mother's name",
  question: 'What is your father or mother name?',
  options: [],
  digits: null,
  minDigits: null,
  maxDigits: null,
  min: null,
  max: null,
  uppercase: false,
} as const;

afterEach(() => {
  if (originalKey === undefined) delete process.env.GEMINI_API_KEY;
  else process.env.GEMINI_API_KEY = originalKey;
  if (originalModel === undefined) delete process.env.GEMINI_MODEL;
  else process.env.GEMINI_MODEL = originalModel;
});

describe('FormFillService', () => {
  it('refuses when there is no Gemini key', async () => {
    delete process.env.GEMINI_API_KEY;
    const service = new FormFillService();
    expect(service.status().configured).toBe(false);
    await expect(service.parseAnswer('my father name is Suresh Kumar', 'te', FIELD)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('sends the transcript, field context and JSON schema to Gemini and returns the value', async () => {
    process.env.GEMINI_API_KEY = 'test-key';
    const service = new FormFillService();
    let seenUrl = '';
    let seenKey = '';
    let seenBody: Record<string, unknown> = {};

    const fakeFetch = (async (url: string | URL | Request, init?: RequestInit) => {
      seenUrl = String(url);
      seenKey = (init?.headers as Record<string, string>)['x-goog-api-key'] ?? '';
      seenBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return geminiOk('{"value":"Suresh Kumar"}');
    }) as typeof fetch;

    const result = await service.parseAnswer('my father name is Suresh Kumar', 'en', FIELD, {
      fetch: fakeFetch,
    });

    expect(seenUrl).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent');
    expect(seenKey).toBe('test-key');
    const parts = (seenBody.contents as { parts: { text?: string }[] }[])[0]?.parts?.map((part) => part.text ?? '') ?? [];
    expect(parts.join('\n')).toContain('my father name is Suresh Kumar');
    expect(parts.join('\n')).toContain("Father's or mother's name");
    expect((seenBody.generationConfig as Record<string, unknown>).responseMimeType).toBe('application/json');
    expect(result).toEqual({ value: 'Suresh Kumar', model: 'gemini-3.5-flash-lite' });
  });

  it('trims the returned value and caps its length', async () => {
    process.env.GEMINI_API_KEY = 'test-key';
    const service = new FormFillService();
    const fakeFetch = (async () => geminiOk(`{"value":"   ${'x'.repeat(600)}   "}`)) as typeof fetch;

    const result = await service.parseAnswer('x', 'en', FIELD, { fetch: fakeFetch });
    expect(result.value.length).toBeLessThanOrEqual(500);
    expect(result.value.startsWith('x')).toBe(true);
  });

  it('returns an empty value when the reader gave no answer', async () => {
    process.env.GEMINI_API_KEY = 'test-key';
    const service = new FormFillService();
    const fakeFetch = (async () => geminiOk('{"value":""}')) as typeof fetch;

    const result = await service.parseAnswer('I do not know', 'hi', FIELD, { fetch: fakeFetch });
    expect(result.value).toBe('');
  });

  it('returns upstream_unavailable when Gemini cannot be reached', async () => {
    process.env.GEMINI_API_KEY = 'test-key';
    const service = new FormFillService();
    const fakeFetch = (async () => {
      throw new Error('network down');
    }) as typeof fetch;

    await expect(service.parseAnswer('hello', 'en', FIELD, { fetch: fakeFetch })).rejects.toMatchObject({
      response: { code: 'upstream_unavailable' },
    });
  });

  it('returns upstream_unavailable on a 500 response', async () => {
    process.env.GEMINI_API_KEY = 'test-key';
    const service = new FormFillService();
    const fakeFetch = (async () => new Response('nope', { status: 500 })) as typeof fetch;

    await expect(service.parseAnswer('hello', 'en', FIELD, { fetch: fakeFetch })).rejects.toMatchObject({
      response: { code: 'upstream_unavailable' },
    });
  });

  it('returns invalid_response when Gemini sends no usable value', async () => {
    process.env.GEMINI_API_KEY = 'test-key';
    const service = new FormFillService();
    const fakeFetch = (async () => geminiOk('not json at all')) as typeof fetch;

    await expect(service.parseAnswer('hello', 'en', FIELD, { fetch: fakeFetch })).rejects.toMatchObject({
      response: { code: 'invalid_response' },
    });
  });
});
