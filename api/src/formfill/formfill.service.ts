import { BadGatewayException, Injectable, ServiceUnavailableException } from '@nestjs/common';

import type { Language } from '../extraction/extraction.types.js';
import type { FieldSpec } from './formfill.types.js';

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';
const TIMEOUT_MS = 30_000;
const DEFAULT_MODEL = 'gemini-3.5-flash-lite';

const PROMPT = `You fill one box of an official Indian application form for an elderly Telugu/Hindi/English reader.
The reader answered the question by voice. The transcription may carry filler words, wordy phrasing,
or the value spoken in a loose format (for example "15 August 1960" for a date, "my father name is
Suresh Kumar" for a name, "forty five thousand" for an income, "my aadhaar is 1234 5678 9012").

Extract ONLY the answer for this box and return it as one value in the "value" field. Rules:
- Strip filler and phrasing such as "my name is", "my father name is", "it is", "the answer is".
- Never invent, complete or guess a value that is not clearly spoken. When there is no answer for
  this box in the transcript, value must be "".
- kind "text": the value exactly as it belongs in the box (a name is just the name, no "my").
- kind "multiline": the address or description as one short line, without filler words.
- kind "date": DD/MM/YYYY. Convert "15 August 1960", "15/8/1960", "1960 August 15" and worded months
  to DD/MM/YYYY. If the year is not spoken, value must be "".
- kind "digits": digits only, no spaces, dashes or words. Keep every digit spoken. Do not pad or
  shorten a number to a length that was not spoken.
- kind "number": a plain integer with no commas and no currency symbol. Expand spoken numbers:
  "forty five thousand" -> 45000, "one lakh fifty thousand" -> 150000, "साढ़े तीन हजार" -> 3500.
  If a range or an amount is unclear, value must be "".
- when uppercase is true: upper-case letters and digits only.
- when options are given: return exactly the option that matches what was said (same spelling as
  the option, case as given in options). If no option matches, value must be "".
Return JSON only.`;

interface GeminiResponse {
  candidates?: { content?: { parts?: { text?: string }[] } }[];
}

export interface ParseAnswerOptions {
  fetch?: typeof fetch;
}

export interface ParseAnswerResult {
  value: string;
  model: string;
}

@Injectable()
export class FormFillService {
  private readonly apiKey = (process.env.GEMINI_API_KEY ?? '').trim();
  private readonly model = (process.env.GEMINI_MODEL ?? '').trim() || DEFAULT_MODEL;

  status() {
    return { configured: this.apiKey.length > 0, provider: 'gemini', model: this.apiKey ? this.model : null };
  }

  /**
   * Turns a loose voice answer into the single value for one form box. The transcript and field
   * context are never logged or stored; they go straight to Gemini and are dropped.
   */
  async parseAnswer(
    text: string,
    language: Language,
    field: FieldSpec,
    options: ParseAnswerOptions = {},
  ): Promise<ParseAnswerResult> {
    if (!this.apiKey) {
      throw new ServiceUnavailableException({
        code: 'not_configured',
        message: 'GEMINI_API_KEY is not set. The spoken text will be used as-is.',
      });
    }

    const doFetch = options.fetch ?? fetch;
    const context = fieldContext(field);

    let response: Response;
    try {
      response = await doFetch(`${ENDPOINT}/${encodeURIComponent(this.model)}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': this.apiKey },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [
                { text: PROMPT },
                {
                  text: `Box to fill:\n${context}\n\nVoice answer (${language}):\n${text}`,
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0,
            responseMimeType: 'application/json',
            responseSchema: responseSchema(),
          },
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new BadGatewayException({
        code: 'upstream_unavailable',
        message: 'Gemini could not be reached.',
      });
    }

    if (!response.ok) {
      const code = response.status === 429 || response.status >= 500 ? 'upstream_unavailable' : 'invalid_response';
      throw new BadGatewayException({ code, message: `Gemini failed (${response.status}).` });
    }

    const payload = (await response.json().catch(() => null)) as GeminiResponse | null;
    const raw = payload?.candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('') ?? '';
    const value = parseValue(raw);
    return { value, model: this.model };
  }
}

function parseValue(raw: string): string {
  const stripped = stripCodeFence(raw);
  let parsed: unknown;
  try {
    parsed = JSON.parse(stripped);
  } catch {
    throw new BadGatewayException({ code: 'invalid_response', message: 'Gemini returned no value.' });
  }
  const value = parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>).value : null;
  if (typeof value !== 'string') {
    throw new BadGatewayException({ code: 'invalid_response', message: 'Gemini returned no value.' });
  }
  return value.replace(/\s+/g, ' ').trim().slice(0, 500);
}

function stripCodeFence(text: string): string {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(text);
  return (fenced?.[1] ?? text).trim();
}

function fieldContext(field: FieldSpec): string {
  const lines = [`kind: ${field.kind}`, `label: ${field.label}`, `question: ${field.question}`];
  if (field.options.length > 0) lines.push(`options: ${field.options.join(', ')}`);
  if (field.uppercase) lines.push('uppercase: true');
  if (field.digits != null) lines.push(`digits: ${field.digits}`);
  if (field.minDigits != null) lines.push(`minDigits: ${field.minDigits}`);
  if (field.maxDigits != null) lines.push(`maxDigits: ${field.maxDigits}`);
  if (field.min != null) lines.push(`min: ${field.min}`);
  if (field.max != null) lines.push(`max: ${field.max}`);
  return lines.join('\n');
}

function responseSchema(): Record<string, unknown> {
  return {
    type: 'OBJECT',
    properties: {
      value: { type: 'STRING' },
    },
    required: ['value'],
  };
}
