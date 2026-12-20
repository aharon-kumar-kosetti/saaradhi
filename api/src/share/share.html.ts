import type { Language } from '../extraction/extraction.types.js';
import type { ShareMeta } from './share.types.js';

interface ShareStrings {
  heading: string;
  details: string;
  explanation: string;
  download: string;
  disclaimer: string;
  prepared: string;
  expires: string;
  editHeading: string;
  editIntro: string;
  editorName: string;
  editorNamePlaceholder: string;
  editNote: string;
  editNotePlaceholder: string;
  editConsent: string;
  editSubmit: string;
  editSaved: string;
  pendingCount: string;
}

const STRINGS: Record<Language, ShareStrings> = {
  en: {
    heading: 'Shared form',
    details: 'Form details',
    explanation: 'Explanation',
    download: 'Download filled form (PDF)',
    disclaimer:
      'Saaradhi helps you understand and prepare documents. It is not legal advice and never submits forms or payments.',
    prepared: 'Prepared with Saaradhi — not submitted to any office.',
    expires: 'This link expires on',
    editHeading: 'Suggest changes (for family members)',
    editIntro: 'Spot a mistake? Suggest corrections below. The owner must review and confirm before anything is saved.',
    editorName: 'Your name (optional)',
    editorNamePlaceholder: 'e.g. Daughter / Son / Name',
    editNote: 'Note for the owner (optional)',
    editNotePlaceholder: 'What did you correct?',
    editConsent: 'I understand this only suggests changes and never submits any form.',
    editSubmit: 'Send suggested changes',
    editSaved: 'Thank you. Your suggested changes were saved for the owner to review.',
    pendingCount: 'Suggested edit(s) waiting for review:',
  },
  te: {
    heading: 'షేర్ చేసిన ఫారం',
    details: 'ఫారం వివరాలు',
    explanation: 'వివరణ',
    download: 'నింపిన ఫారంను డౌన్‌లోడ్ చేయండి (PDF)',
    disclaimer:
      'సారథి పత్రాలను అర్థం చేసుకోవడానికి, సిద్ధం చేసుకోవడానికి సహాయం చేస్తుంది. ఇది చట్టపరమైన సలహా కాదు, ఏ ఫారమ్‌ను లేదా చెల్లింపును సబ్మిట్ చేయదు.',
    prepared: 'సారథితో సిద్ధం చేయబడింది — ఏ కార్యాలయానికీ సబ్మిట్ చేయలేదు.',
    expires: 'ఈ లింక్ గడువు ముగిసే తేదీ',
    editHeading: 'మార్పులు సూచించండి (కుటుంబ సభ్యుల కోసం)',
    editIntro: 'తప్పు కనిపించిందా? కింద సవరణలు సూచించండి. యజమాని చూసి నిర్ధారించిన తర్వాతే ఏదైనా సేవ్ అవుతుంది.',
    editorName: 'మీ పేరు (ఐచ్ఛికం)',
    editorNamePlaceholder: 'ఉదా. కుమార్తె / కుమారుడు / పేరు',
    editNote: 'యజమాని కోసం గమనిక (ఐచ్ఛికం)',
    editNotePlaceholder: 'మీరు ఏమి మార్చారు?',
    editConsent: 'ఇది మార్పులను సూచిస్తుంది మాత్రమే, ఏ ఫారాన్నీ సబ్మిట్ చేయదని నాకు అర్థమైంది.',
    editSubmit: 'సూచించిన మార్పులు పంపండి',
    editSaved: 'ధన్యవాదాలు. యజమాని సమీక్ష కోసం మీ సూచనలు సేవ్ చేయబడ్డాయి.',
    pendingCount: 'సమీక్ష కోసం వేచి ఉన్న మార్పు సూచనలు:',
  },
  hi: {
    heading: 'साझा किया गया फ़ॉर्म',
    details: 'फ़ॉर्म विवरण',
    explanation: 'व्याख्या',
    download: 'भरा हुआ फ़ॉर्म डाउनलोड करें (PDF)',
    disclaimer:
      'सारथी दस्तावेज़ों को समझने और तैयार करने में मदद करता है। यह कानूनी सलाह नहीं है और कभी भी फ़ॉर्म या भुगतान जमा नहीं करता।',
    prepared: 'सारथी से तैयार — किसी कार्यालय में जमा नहीं किया गया।',
    expires: 'यह लिंक इस तारीख तक मान्य है',
    editHeading: 'बदलाव सुझाएँ (परिवार के सदस्यों के लिए)',
    editIntro: 'कोई गलती दिखी? नीचे सुधार सुझाएँ। मालिक की समीक्षा और पुष्टि के बाद ही कुछ भी सहेजा जाएगा।',
    editorName: 'आपका नाम (वैकल्पिक)',
    editorNamePlaceholder: 'जैसे बेटी / बेटा / नाम',
    editNote: 'मालिक के लिए नोट (वैकल्पिक)',
    editNotePlaceholder: 'आपने क्या सुधारा?',
    editConsent: 'मैं समझता/समझती हूँ कि यह केवल बदलाव सुझाता है और कोई फ़ॉर्म जमा नहीं करता।',
    editSubmit: 'सुझाए गए बदलाव भेजें',
    editSaved: 'धन्यवाद। आपके सुझाए गए बदलाव मालिक की समीक्षा के लिए सहेजे गए हैं।',
    pendingCount: 'समीक्षा के लिए लंबित सुझाव:',
  },
};

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Mobile-friendly family view. Every value is escaped; no script can run on this page. */
export function renderSharePage(
  meta: ShareMeta,
  options: { edited?: boolean; pendingEdits?: number } = {},
): string {
  const s = STRINGS[meta.language];
  const languageCode = meta.language === 'te' ? 'te' : meta.language === 'hi' ? 'hi' : 'en';
  const fieldRows = meta.fields
    .map(
      (field) =>
        `<tr><th>${escapeHtml(field.label)}</th><td>${escapeHtml(field.value || '—')}</td></tr>`,
    )
    .join('');
  const editInputs = meta.fields
    .map(
      (field, index) =>
        `<label class="field-label" for="f${index}">${escapeHtml(field.label)}</label>` +
        `<input id="f${index}" name="field_${index}" type="text" maxlength="500" value="${escapeHtml(field.value === '—' ? '' : field.value)}">`,
    )
    .join('');
  const explanation = meta.explanation
    .map((line) => `<li>${escapeHtml(line)}</li>`)
    .join('');
  const expires = escapeHtml(meta.expires_at.slice(0, 10));
  const pendingCount = options.pendingEdits ?? 0;

  return `<!doctype html>
<html lang="${languageCode}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(meta.title)}</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; padding: 16px; font-family: system-ui, -apple-system, "Noto Sans Telugu", "Noto Sans Devanagari", sans-serif; background: #ffffff; color: #1a1a1a; line-height: 1.6; }
  main { max-width: 720px; margin: 0 auto; }
  .badge { display: inline-block; padding: 4px 10px; border-radius: 999px; background: #f6f7fb; color: #5b2ebf; font-weight: 700; font-size: 14px; }
  h1 { font-size: 26px; margin: 8px 0 4px; }
  h2 { font-size: 20px; margin: 24px 0 8px; }
  p { margin: 8px 0; }
  table { width: 100%; border-collapse: collapse; background: #f6f7fb; border-radius: 12px; overflow: hidden; }
  th, td { text-align: left; padding: 12px; border-bottom: 1px solid #e3e6ee; vertical-align: top; font-size: 17px; }
  th { width: 44%; font-weight: 600; color: #5f6b7a; }
  ul { padding-left: 22px; }
  a.button, button.submit { display: block; width: 100%; margin: 20px 0; padding: 16px; text-align: center; border-radius: 16px; border: 0; background: #5b2ebf; color: #ffffff; text-decoration: none; font-size: 18px; font-weight: 700; cursor: pointer; }
  .banner { margin: 16px 0; padding: 12px 14px; border-radius: 12px; background: #edf7ed; color: #1b5e20; font-size: 16px; font-weight: 600; }
  .pending { margin: 12px 0; padding: 10px 14px; border-radius: 12px; background: #f6f7fb; color: #5b2ebf; font-size: 15px; font-weight: 600; }
  details { margin: 20px 0; padding: 14px; border-radius: 14px; background: #f6f7fb; border: 1px solid #e3e6ee; }
  summary { font-size: 18px; font-weight: 700; color: #5b2ebf; cursor: pointer; min-height: 36px; display: flex; align-items: center; }
  label.field-label { display: block; margin-top: 14px; font-size: 15px; font-weight: 600; color: #475467; }
  input[type="text"], textarea { width: 100%; margin-top: 6px; padding: 12px; border-radius: 10px; border: 1px solid #cfd5e2; font-size: 17px; background: #ffffff; color: #1a1a1a; }
  textarea { min-height: 80px; resize: vertical; }
  .consent { display: flex; gap: 10px; align-items: flex-start; margin-top: 16px; font-size: 15px; color: #1a1a1a; }
  .consent input { width: 22px; height: 22px; margin-top: 2px; flex-shrink: 0; }
  .note { font-size: 15px; color: #5f6b7a; }
</style>
</head>
<body>
<main>
  <span class="badge">Saaradhi</span>
  <h1>${escapeHtml(meta.title)}</h1>
  <p class="note">${escapeHtml(s.heading)}</p>
  ${options.edited ? `<div class="banner">${escapeHtml(s.editSaved)}</div>` : ''}
  ${pendingCount > 0 ? `<div class="pending">${escapeHtml(s.pendingCount)} ${pendingCount}</div>` : ''}
  <h2>${escapeHtml(s.details)}</h2>
  <table>${fieldRows}</table>
  ${explanation ? `<h2>${escapeHtml(s.explanation)}</h2><ul>${explanation}</ul>` : ''}
  <a class="button" href="/share/${encodeURIComponent(meta.id)}/form.pdf">${escapeHtml(s.download)}</a>
  <details>
    <summary>${escapeHtml(s.editHeading)}</summary>
    <p class="note">${escapeHtml(s.editIntro)}</p>
    <form method="post" action="/share/${encodeURIComponent(meta.id)}/edits">
      <label class="field-label" for="editor_name">${escapeHtml(s.editorName)}</label>
      <input id="editor_name" name="editor_name" type="text" maxlength="60" placeholder="${escapeHtml(s.editorNamePlaceholder)}">
      ${editInputs}
      <label class="field-label" for="edit_note">${escapeHtml(s.editNote)}</label>
      <textarea id="edit_note" name="note" maxlength="400" placeholder="${escapeHtml(s.editNotePlaceholder)}"></textarea>
      <label class="consent">
        <input type="checkbox" name="consent" value="true" required>
        <span>${escapeHtml(s.editConsent)}</span>
      </label>
      <button class="submit" type="submit">${escapeHtml(s.editSubmit)}</button>
    </form>
  </details>
  <p class="note">${escapeHtml(s.prepared)}</p>
  <p class="note">${escapeHtml(s.expires)} ${expires}.</p>
  <p class="note">${escapeHtml(s.disclaimer)}</p>
</main>
</body>
</html>`;
}
