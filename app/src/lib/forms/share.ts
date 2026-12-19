import { ApiError, apiRequest } from '@/lib/api';
import type { Language } from '@/types/notice';
import type { FormCode } from './types';

export interface FamilyShareField {
  label: string;
  value: string;
}

export interface FamilyShareInput {
  form_code: FormCode;
  title: string;
  language: Language;
  fields: FamilyShareField[];
  explanation: string[];
  pdfBase64: string;
}

export interface FamilyShareLink {
  id: string;
  url: string;
  expires_at: string;
}

/** Creates a consented family link. The API stores the snapshot for a limited number of days. */
export async function createFamilyShare(input: FamilyShareInput): Promise<FamilyShareLink> {
  const result = await apiRequest<Partial<FamilyShareLink>>('/share', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...input, consent: true }),
  });
  if (
    typeof result.id !== 'string' ||
    typeof result.url !== 'string' ||
    typeof result.expires_at !== 'string'
  ) {
    throw new ApiError('invalid_response');
  }
  return { id: result.id, url: result.url, expires_at: result.expires_at };
}
