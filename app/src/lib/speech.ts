import { apiRequest } from '@/lib/api';
import type { Language } from '@/types/notice';

export interface SpeechResult {
  /** Base64 WAV audio, one item per chunk of the input text. Play them in order. */
  audios: string[];
  mime_type: string;
  model: string;
  language: Language;
}

/** Asks the API for spoken audio from Sarvam. Throws ApiError when the server cannot serve it. */
export function fetchSpeech(text: string, language: Language): Promise<SpeechResult> {
  return apiRequest<SpeechResult>('/speech/tts', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text, language }),
  });
}
