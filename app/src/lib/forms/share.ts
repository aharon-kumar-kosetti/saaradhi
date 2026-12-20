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

export type ShareEditStatus = 'pending' | 'accepted' | 'dismissed';

export interface FamilyShareEdit {
  id: string;
  submitted_at: string;
  editor_name: string;
  note: string;
  fields: FamilyShareField[];
  status: ShareEditStatus;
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

/** Loads suggested edits submitted by family members on the share link page. */
export async function fetchFamilyShareEdits(shareId: string): Promise<FamilyShareEdit[]> {
  const result = await apiRequest<{ edits?: unknown }>(
    `/share/${encodeURIComponent(shareId)}/edits`,
  );
  if (!Array.isArray(result.edits)) return [];
  return result.edits.filter(
    (item): item is FamilyShareEdit =>
      typeof item === 'object' &&
      item !== null &&
      typeof (item as Partial<FamilyShareEdit>).id === 'string' &&
      Array.isArray((item as Partial<FamilyShareEdit>).fields),
  );
}

/** Records the owner's decision on a family member's suggested edit. */
export async function resolveFamilyShareEdit(
  shareId: string,
  editId: string,
  status: Exclude<ShareEditStatus, 'pending'>,
): Promise<FamilyShareEdit> {
  return apiRequest<FamilyShareEdit>(
    `/share/${encodeURIComponent(shareId)}/edits/${encodeURIComponent(editId)}/resolve`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ status }),
    },
  );
}
