import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import type { Language } from '@/types/notice';
import { localized, type FormTemplate } from './types';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Builds the filled form as an A4-style page. Field order, declaration and signature/photo
 * areas follow the paper form; the footer says clearly that nothing was submitted.
 */
export function buildFormHtml(
  template: FormTemplate,
  answers: Record<string, string>,
  language: Language,
): string {
  const title = localized(template.officialTitle, language);
  const declaration = localized(template.declaration, language);
  const footer =
    language === 'te'
      ? 'సారథితో సిద్ధం చేయబడింది — ఏ కార్యాలయానికీ సబ్మిట్ చేయలేదు.'
      : language === 'hi'
        ? 'सारथी से तैयार — किसी कार्यालय में जमा नहीं किया गया।'
        : 'Prepared with Saaradhi — not submitted to any office.';
  const signatureLabel =
    language === 'te' ? 'సంతకం' : language === 'hi' ? 'हस्ताक्षर' : 'Signature';
  const photoLabel = language === 'te' ? 'ఫోటో' : language === 'hi' ? 'फ़ोटो' : 'Photo';
  const dateLabel = language === 'te' ? 'తేదీ' : language === 'hi' ? 'तारीख' : 'Date';
  const placeLabel = language === 'te' ? 'స్థలం' : language === 'hi' ? 'स्थान' : 'Place';

  const rows = template.fields
    .map((field) => {
      const label = escapeHtml(localized(field.label, language));
      const value = escapeHtml((answers[field.id] ?? '').trim() || '—');
      return `<tr><th>${label}</th><td>${value}</td></tr>`;
    })
    .join('');

  return `<!doctype html>
<html lang="${language}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  @page { size: A4; margin: 16mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: "Noto Serif", "Noto Sans Telugu", "Noto Sans Devanagari", Georgia, serif; color: #111; font-size: 13px; line-height: 1.5; }
  .sheet { width: 100%; max-width: 720px; margin: 0 auto; border: 1px solid #222; padding: 18px 20px; }
  header { text-align: center; border-bottom: 2px solid #222; padding-bottom: 10px; margin-bottom: 14px; }
  h1 { font-size: 17px; margin: 0 0 4px; letter-spacing: 0.3px; }
  .subtitle { font-size: 12px; color: #333; }
  .topline { display: flex; justify-content: space-between; gap: 16px; align-items: flex-start; }
  .photo { width: 100px; height: 120px; border: 1px solid #222; display: flex; align-items: center; justify-content: center; font-size: 12px; color: #555; flex-shrink: 0; }
  table { width: 100%; border-collapse: collapse; margin: 10px 0 14px; }
  th, td { border: 1px solid #444; padding: 8px 10px; text-align: left; vertical-align: top; font-size: 13px; }
  th { width: 42%; font-weight: 600; background: #f2f2f2; }
  .declaration { margin: 12px 0; font-size: 12.5px; }
  .bottom { display: flex; justify-content: space-between; gap: 24px; margin-top: 26px; }
  .box { min-width: 160px; border-top: 1px solid #222; padding-top: 4px; font-size: 12px; text-align: center; }
  footer { margin-top: 22px; border-top: 1px dashed #888; padding-top: 8px; font-size: 11px; color: #555; text-align: center; }
</style>
</head>
<body>
<section class="sheet">
  <header>
    <h1>${escapeHtml(title)}</h1>
    <div class="subtitle">Saaradhi · ${escapeHtml(localized(template.title, language))}</div>
  </header>
  <div class="topline">
    <table>${rows}</table>
    <div class="photo">${escapeHtml(photoLabel)}</div>
  </div>
  <p class="declaration">${escapeHtml(declaration)}</p>
  <div class="bottom">
    <div class="box">${escapeHtml(placeLabel)} / ${escapeHtml(dateLabel)}</div>
    <div class="box">${escapeHtml(signatureLabel)}</div>
  </div>
  <footer>${escapeHtml(footer)}</footer>
</section>
</body>
</html>`;
}

export interface GeneratedPdf {
  uri: string;
  base64: string;
}

export async function createFormPdf(
  template: FormTemplate,
  answers: Record<string, string>,
  language: Language,
): Promise<GeneratedPdf> {
  const html = buildFormHtml(template, answers, language);
  const result = await Print.printToFileAsync({ html, base64: true });
  if (!result.uri || !result.base64) throw new Error('PDF generation returned no file.');
  return { uri: result.uri, base64: result.base64 };
}

export async function sharePdfFile(uri: string, dialogTitle: string): Promise<boolean> {
  if (!(await Sharing.isAvailableAsync())) return false;
  await Sharing.shareAsync(uri, {
    mimeType: 'application/pdf',
    UTI: 'com.adobe.pdf',
    dialogTitle,
  });
  return true;
}
