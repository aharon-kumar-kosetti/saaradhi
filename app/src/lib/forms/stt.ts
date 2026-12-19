import { ApiError, apiRequest, readFileAsBase64 } from '@/lib/api';
import type { Language } from '@/types/notice';

function audioMimeFor(uri: string): string {
  const lower = uri.toLowerCase();
  if (lower.endsWith('.m4a') || lower.endsWith('.mp4')) return 'audio/mp4';
  if (lower.endsWith('.webm')) return 'audio/webm';
  if (lower.endsWith('.wav')) return 'audio/wav';
  if (lower.endsWith('.3gp')) return 'audio/3gpp';
  if (lower.endsWith('.mp3')) return 'audio/mpeg';
  if (lower.endsWith('.ogg')) return 'audio/ogg';
  return 'audio/mp4';
}

/** Uploads one short voice answer to the API for Sarvam transcription. Never stores the audio. */
export async function transcribeAnswer(uri: string, language: Language): Promise<string> {
  const audioBase64 = await readFileAsBase64(uri);
  const result = await apiRequest<{ text?: unknown }>('/speech/stt', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ audioBase64, mimeType: audioMimeFor(uri), language }),
  });
  if (typeof result.text !== 'string' || result.text.trim().length === 0) {
    throw new ApiError('invalid_response');
  }
  return result.text.trim();
}
