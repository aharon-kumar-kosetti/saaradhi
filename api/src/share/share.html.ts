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
export function renderSharePage(meta: ShareMeta): string {
  const s = STRINGS[meta.language];
  const languageCode = meta.language === 'te' ? 'te' : meta.language === 'hi' ? 'hi' : 'en';
  const fieldRows = meta.fields
    .map(
      (field) =>
        `<tr><th>${escapeHtml(field.label)}</th><td>${escapeHtml(field.value || '—')}</td></tr>`,
    )
    .join('');
  const explanation = meta.explanation
    .map((line) => `<li>${escapeHtml(line)}</li>`)
    .join('');
  const expires = escapeHtml(meta.expires_at.slice(0, 10));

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
  a.button { display: block; margin: 20px 0; padding: 16px; text-align: center; border-radius: 16px; background: #5b2ebf; color: #ffffff; text-decoration: none; font-size: 18px; font-weight: 700; }
  .note { font-size: 15px; color: #5f6b7a; }
</style>
</head>
<body>
<main>
  <span class="badge">Saaradhi</span>
  <h1>${escapeHtml(meta.title)}</h1>
  <p class="note">${escapeHtml(s.heading)}</p>
  <h2>${escapeHtml(s.details)}</h2>
  <table>${fieldRows}</table>
  ${explanation ? `<h2>${escapeHtml(s.explanation)}</h2><ul>${explanation}</ul>` : ''}
  <a class="button" href="/share/${encodeURIComponent(meta.id)}/form.pdf">${escapeHtml(s.download)}</a>
  <p class="note">${escapeHtml(s.prepared)}</p>
  <p class="note">${escapeHtml(s.expires)} ${expires}.</p>
  <p class="note">${escapeHtml(s.disclaimer)}</p>
</main>
</body>
</html>`;
}
