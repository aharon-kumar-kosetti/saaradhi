import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import type { Language } from '@/types/notice';
import type { FormFieldDef, FormTemplate, StateCode } from './types';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fieldCell(field: FormFieldDef, value: string): string {
  const labelEn = escapeHtml(field.label.en);
  const labelTe = escapeHtml(field.label.te);
  const answer = value.trim();

  let answerHtml: string;
  if (field.options && field.options.length > 0) {
    const chosen = answer.toUpperCase();
    const options = field.options
      .map((option) => {
        const tick = chosen === option.toUpperCase() ? '&#10003;' : '';
        return `<span class="option"><span class="box">${tick}</span>${escapeHtml(option)}</span>`;
      })
      .join('');
    const extra =
      answer.length > 0 && !field.options.some((option) => option.toUpperCase() === chosen)
        ? `<div class="f-value">${escapeHtml(answer)}</div>`
        : '';
    answerHtml = `<div class="options">${options}</div>${extra}`;
  } else {
    answerHtml = `<div class="f-value">${answer.length > 0 ? escapeHtml(answer) : '&nbsp;'}</div>`;
  }

  return `<td><div class="f-label-en">${labelEn}</div><div class="f-label-te">${labelTe}</div>${answerHtml}</td>`;
}

function sectionHtml(
  template: FormTemplate,
  section: FormTemplate['sections'][number],
  answers: Record<string, string>,
): string {
  const fieldsById = new Map(template.fields.map((field) => [field.id, field]));
  const rows = section.rows
    .map((row) => {
      const cells = row
        .map((fieldId) => {
          const field = fieldsById.get(fieldId);
          if (!field) return '';
          return fieldCell(field, answers[fieldId] ?? '');
        })
        .join('');
      return `<tr>${cells}</tr>`;
    })
    .join('');

  return `<section class="section">
    <div class="section-title"><span>${escapeHtml(section.titleEn)}</span><span class="section-title-te">${escapeHtml(section.titleTe)}</span></div>
    <table class="fields">${rows}</table>
  </section>`;
}

/**
 * Builds the filled form as an A4 page that mirrors the printed AP / Telangana department form:
 * bilingual letterhead, numbered boxed sections, photo box, declaration, signatures and an
 * office-use box. The footer says clearly that nothing was submitted.
 */
export function buildFormHtml(
  template: FormTemplate,
  answers: Record<string, string>,
  language: Language,
  state: StateCode = 'AP',
): string {
  const head = template.letterhead[state];
  const declarationEn = template.declaration.en;
  const declarationTe = template.declaration.te;
  const footer =
    language === 'te'
      ? 'సారథితో సిద్ధం చేయబడింది — ఏ కార్యాలయానికీ సబ్మిట్ చేయలేదు. ఇది అధికారిక పత్రం కాదు.'
      : language === 'hi'
        ? 'सारथी से तैयार — किसी कार्यालय में जमा नहीं किया गया। यह आधिकारिक दस्तावेज़ नहीं है।'
        : 'Prepared with Saaradhi — not submitted to any office. This is not an official document.';

  const sections = template.sections
    .map((section) => sectionHtml(template, section, answers))
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  @page { size: A4; margin: 6mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { margin: 0; font-family: "Noto Serif", "Noto Sans Telugu", "Noto Sans Devanagari", "Times New Roman", Georgia, serif; color: #000; font-size: 10.5px; line-height: 1.32; background: #fff; }
  .sheet { border: 2px solid #000; padding: 3px; }
  .sheet-inner { border: 1px solid #000; }
  .letterhead { text-align: center; padding: 6px 12px 5px; border-bottom: 1.5px solid #000; }
  .state-en { font-size: 13.5px; font-weight: 700; letter-spacing: 0.5px; }
  .state-te { font-size: 12.5px; font-weight: 700; margin-top: 0; }
  .dept-en { font-size: 10px; font-weight: 700; margin-top: 3px; letter-spacing: 0.2px; }
  .dept-te { font-size: 9.5px; margin-top: 0; }
  .form-title { margin: 4px 24px 0; border-top: 1px solid #000; padding-top: 3px; font-size: 11.5px; font-weight: 700; text-decoration: underline; }
  .form-title-te { font-size: 10.5px; font-weight: 700; margin-top: 1px; text-decoration: underline; }
  .topline { display: flex; border-bottom: 1.5px solid #000; }
  .meta { flex: 1; padding: 5px 9px; display: grid; grid-template-columns: 1fr 1fr; gap: 4px 12px; align-content: center; }
  .meta-line { font-size: 9.5px; }
  .meta-line .rule { display: inline-block; min-width: 84px; border-bottom: 1px dotted #000; height: 11px; margin-left: 4px; }
  .photo { width: 88px; height: 112px; border-left: 1px solid #000; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 4px; font-size: 8.5px; line-height: 1.28; flex-shrink: 0; }
  .photo-en { font-weight: 700; }
  .sections { padding: 5px 8px 0; }
  .section { margin-top: 5px; page-break-inside: avoid; }
  .section-title { background: #ececec; border: 1px solid #000; padding: 2.5px 7px; font-weight: 700; font-size: 10px; display: flex; justify-content: space-between; gap: 12px; }
  .section-title-te { font-weight: 700; }
  table.fields { width: 100%; border-collapse: collapse; table-layout: fixed; }
  table.fields td { border: 1px solid #000; border-top: none; padding: 3px 7px 4px; vertical-align: top; width: 50%; }
  table.fields td:only-child { width: 100%; }
  table.fields tr + tr td { border-top: 1px solid #000; }
  .f-label-en { font-weight: 700; font-size: 9px; }
  .f-label-te { font-size: 9px; color: #111; margin-top: 0; }
  .f-value { margin-top: 3px; min-height: 14px; font-size: 12px; font-weight: 600; border-bottom: 1px dotted #444; padding-bottom: 1px; white-space: pre-wrap; word-break: break-word; }
  .options { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 4px; }
  .option { font-size: 10px; font-weight: 600; display: inline-flex; align-items: center; }
  .box { display: inline-block; width: 11px; height: 11px; border: 1px solid #000; margin-right: 3px; text-align: center; line-height: 9px; font-size: 9px; font-weight: 700; }
  .declaration { margin: 6px 8px 0; border: 1px solid #000; padding: 4px 7px; font-size: 9.5px; }
  .decl-en { font-weight: 600; }
  .decl-te { margin-top: 1px; }
  .bottom-row { display: flex; justify-content: space-between; align-items: flex-end; gap: 24px; margin: 16px 12px 0; }
  .place-date { display: flex; gap: 16px; font-size: 9.5px; }
  .sign-box { border-top: 1px solid #000; padding-top: 3px; min-width: 176px; text-align: center; font-size: 9px; line-height: 1.28; }
  .office-use { margin: 7px 8px 0; border: 1px solid #000; page-break-inside: avoid; }
  .office-use-title { background: #ececec; border-bottom: 1px solid #000; padding: 2px 7px; font-size: 9px; font-weight: 700; }
  .office-use-grid { display: grid; grid-template-columns: 1fr 1fr; }
  .office-use-cell { min-height: 26px; padding: 3px 7px; border-right: 1px solid #000; border-bottom: 1px solid #000; font-size: 8.5px; }
  .office-use-cell:nth-child(2n) { border-right: none; }
  .office-use-cell:nth-last-child(-n+2) { border-bottom: none; }
  footer { margin: 6px 8px 3px; border-top: 1px dashed #666; padding-top: 3px; font-size: 8.5px; color: #333; text-align: center; }
@media print { body { -webkit-print-color-adjust: exact; } }
</style>
</head>
<body>
<section class="sheet">
  <div class="sheet-inner">
    <header class="letterhead">
      <div class="state-en">${escapeHtml(head.stateEn)}</div>
      <div class="state-te">${escapeHtml(head.stateTe)}</div>
      <div class="dept-en">${escapeHtml(head.departmentEn)}</div>
      <div class="dept-te">${escapeHtml(head.departmentTe)}</div>
      <div class="form-title">${escapeHtml(head.formEn)}</div>
      <div class="form-title-te">${escapeHtml(head.formTe)}</div>
    </header>
    <div class="topline">
      <div class="meta">
        <div class="meta-line">Office / కార్యాలయం:<span class="rule"></span></div>
        <div class="meta-line">Application No. / దరఖాస్తు నంబర్:<span class="rule"></span></div>
        <div class="meta-line">District / జిల్లా:<span class="rule"></span></div>
        <div class="meta-line">Mandal / మండలం:<span class="rule"></span></div>
      </div>
      <div class="photo">
        <div class="photo-en">PASSPORT SIZE<br>PHOTOGRAPH</div>
        <div>పాస్‌పోర్ట్ సైజ్ ఫోటో</div>
      </div>
    </div>
    <div class="sections">${sections}</div>
    <div class="declaration">
      <div class="decl-en">DECLARATION: ${escapeHtml(declarationEn)}</div>
      <div class="decl-te">ప్రకటన: ${escapeHtml(declarationTe)}</div>
    </div>
    <div class="bottom-row">
      <div class="place-date">
        <div>Place / స్థలం: _______________</div>
        <div>Date / తేదీ: _______________</div>
      </div>
      <div class="sign-box">
        Signature / Left Thumb Impression of Applicant<br>
        దరఖాస్తుదారు సంతకం / ఎడమ బొటనవేలు గుర్తు
      </div>
    </div>
    <div class="office-use">
      <div class="office-use-title">For Office Use Only / కార్యాలయ ఉపయోగం కోసం మాత్రమే</div>
      <div class="office-use-grid">
        <div class="office-use-cell">Application received on / దరఖాస్తు స్వీకరించిన తేదీ</div>
        <div class="office-use-cell">Application No. / దరఖాస్తు నంబర్</div>
        <div class="office-use-cell">Verified by (Signature) / తనిఖీ చేసినవారు (సంతకం)</div>
        <div class="office-use-cell">Signature of Office / కార్యాలయ సంతకం</div>
      </div>
    </div>
    <footer>${escapeHtml(footer)}</footer>
  </div>
</section>
</body>
</html>`;
}

export interface GeneratedPdf {
  uri: string;
  base64: string;
}

/** expo-print's Android printer never times out on its own; cap each attempt and retry once. */
const PDF_TIMEOUT_MS = 40_000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('PDF generation timed out.')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

export async function createFormPdf(
  template: FormTemplate,
  answers: Record<string, string>,
  language: Language,
  state: StateCode = 'AP',
): Promise<GeneratedPdf> {
  const html = buildFormHtml(template, answers, language, state);
  // Official AP / Telangana forms are A4 (210 x 297 mm = 595 x 842 points). expo-print
  // defaults to US Letter, which would not match the paper form.
  const print = () =>
    Print.printToFileAsync({
      html,
      width: 595,
      height: 842,
      base64: true,
    });

  // The Android WebView printer occasionally never calls back (a stale renderer process),
  // which would leave the user stuck on "Making the PDF…" forever. A fresh attempt usually
  // succeeds, so race the first try against a timeout and retry once before giving up.
  let result: Awaited<ReturnType<typeof print>>;
  try {
    result = await withTimeout(print(), PDF_TIMEOUT_MS);
  } catch {
    result = await withTimeout(print(), PDF_TIMEOUT_MS);
  }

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
