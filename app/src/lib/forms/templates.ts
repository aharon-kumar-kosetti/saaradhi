import { INCOME_CERTIFICATE_FORM } from './income-certificate';
import { PENSION_FORM } from './pension';
import { RATION_CARD_FORM } from './ration-card';
import { FORM_CODES, type FormCode, type FormTemplate } from './types';

export const FORM_TEMPLATES: Record<FormCode, FormTemplate> = {
  pension: PENSION_FORM,
  ration_card: RATION_CARD_FORM,
  income_certificate: INCOME_CERTIFICATE_FORM,
};

export const FORM_LIST: FormTemplate[] = FORM_CODES.map((code) => FORM_TEMPLATES[code]);

export function templateFor(code: string | undefined): FormTemplate | null {
  if (!code) return null;
  return (FORM_TEMPLATES as Record<string, FormTemplate | undefined>)[code] ?? null;
}

export * from './types';
