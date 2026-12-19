import {
  EMPTY_FIELDS,
  EXTRACTION_FIELDS,
  type ExtractionFields,
  type ExtractionResult,
  type FieldConfidence,
  type FormField,
  type Language,
  type NoticeCategory,
} from './extraction.types.js';
import {
  normalizeAmount,
  normalizeDate,
  normalizeDocuments,
  normalizeReference,
  normalizeUrls,
} from './normalize.js';

interface DepartmentRule {
  pattern: RegExp;
  department: string;
}

/** Order matters: the first rule that matches wins. Names mirror the registry. */
const DEPARTMENT_RULES: DepartmentRule[] = [
  { pattern: /apspdcl|ఆంధ్రప్రదేశ్\s+దక్షిణ\s+విద్యుత్|andhra pradesh southern power/i, department: 'APSPDCL' },
  { pattern: /tgspdcl|తెలంగాణ\s+విద్యుత్|telangana southern power/i, department: 'TGSPDCL' },
  { pattern: /ayushman|ఆయుష్మాన్|आयुष्मान/i, department: 'Ayushman Bharat' },
  { pattern: /municipal|ghmc|నగరపాలక|नगर\s*निगम/i, department: 'Greater Hyderabad Municipal Corporation' },
  { pattern: /health\s+department|स्वास्थ्य|ఆరోగ్య\s*శాఖ/i, department: 'Health department' },
];

const CURRENCY_AMOUNT = /(?:₹|రూ\.?|रु\.?|rs\.?|inr)\s*([\d][\d,]*(?:\.\d{1,2})?)/i;

const DATE_LABEL =
  /(?:due\s*date|last\s*date|pay\s*by|चुकाने की तिथि|अंतिम तिथि|देय तिथि|చివరి తేదీ|చెల్లించాల్సిన తేదీ)\s*[:\-–]?\s*(\d{1,4}[/.\-]\d{1,2}[/.\-]\d{1,4})/i;

const ANY_DATE = /(\d{1,4}[/.\-]\d{1,2}[/.\-]\d{1,4})/;

const REFERENCE_LABEL =
  /(?:reference\s*(?:number|no)|ref(?:erence)?\s*no|service\s*(?:number|no)|consumer\s*(?:number|no)|ptin|సర్వీస్\s*నంబర్|రెఫరెన్స్\s*నంబర్|संदर्भ\s*संख्या|सर्विस\s*नंबर|उपभोक्ता\s*संख्या)\s*[):.\-–]*\s*([A-Za-z0-9][A-Za-z0-9/\-]{2,})/i;

const DOCUMENTS_LABEL =
  /(?:documents?\s*(?:required|to\s*bring|needed)|required\s*documents|కావలసిన\s*పత్రాలు|జత\s*చేయవలసిన\s*పత్రాలు|आवश्यक\s*दस्तावेज़|आवश्यक\s*दस्तावेज)\s*[:\-–]\s*([^\n]+)/i;

const FORM_MARKER = /(?:^|\n)\s*(?:application\s+form|form\s*(?:no\.?|number)?|ఫారం|అర్జీ\s*పత్రం|आवेदन\s*पत्र|फ़ॉर्म|फॉर्म)\b/i;
const BLANK_FIELD = /^\s*([^:\n]{2,60}?)\s*[:\-]\s*_{2,}/gm;

const URL_PATTERN = /https?:\/\/[^\s<>"')]+/gi;
const BARE_DOMAIN =
  /\b(?:[a-z0-9][a-z0-9-]*\.)+(?:com|in|net|org|gov|xyz|top|click|icu|buzz|rest|info|co|io)\b/gi;

const SHORTENERS = ['bit.ly', 'tinyurl.com', 't.co', 'cutt.ly', 'rb.gy', 'is.gd'];
const SUSPICIOUS_TLDS = ['.xyz', '.top', '.click', '.icu', '.buzz', '.rest'];

const URGENCY =
  /(ఈరోజే|ఇప్పుడే|వెంటనే|కట్\s*అవుతుంది|तुरंत|आज ही|वरना|कट\s*जाएगा|बंद\s*हो\s*जाएगा|immediately|today only|within\s*\d+\s*(?:hours|hrs)|last chance|will be (?:cut|blocked|suspended|cancelled))/i;

/** A QR code next to a payment word is a classic redirect to a private account. */
const QR_PAYMENT =
  /(?:qr\s*(?:code)?|क्यूआर|క్యూఆర్|క్యూ\s*ఆర్)[\s\S]{0,40}(?:pay|भुगतान|చెల్లి)/i;

interface NoticeTypeRule {
  pattern: RegExp;
  noticeType: string;
}

const NOTICE_TYPE_RULES: NoticeTypeRule[] = [
  { pattern: /(?:बीमा|బీమా|insurance)[^\n]{0,40}(?:रद्द|రద్దు|cancel|suspend|बंद|closed)/i, noticeType: 'insurance_suspended' },
  { pattern: /renew|నవీనీకరణ|नवीनीकरण/i, noticeType: 'insurance_renewal' },
  { pattern: /property\s*tax|ఆస్తి\s*పన్ను|संपत्ति\s*कर/i, noticeType: 'property_tax_demand' },
  { pattern: /disconnect|కట్|कट|తొలగింపు|will be cut/i, noticeType: 'bill_overdue_disconnection' },
  { pattern: /bill|బిల్లు|बिल/i, noticeType: 'bill_due' },
];

/**
 * Deterministic offline reader for the plain-text test notices in /data/notices.
 * It never guesses: anything it cannot see stays null. Gemini handles real photos.
 */
export class TextNoticeExtractor {
  extract(text: string): ExtractionResult {
    const source = text.slice(0, 20_000);
    // Links carry words like "ayushman" that are not the issuing department; match on the body.
    const body = source.replace(URL_PATTERN, ' ');
    const urls = normalizeUrls(extractUrls(source));
    const amount = normalizeAmount(firstMatch(source, CURRENCY_AMOUNT, 1));
    const dueDate =
      normalizeDate(firstMatch(source, DATE_LABEL, 1)) ??
      normalizeDate(firstMatch(source, ANY_DATE, 1));
    const reference = normalizeReference(firstMatch(source, REFERENCE_LABEL, 1));
    const department = firstDepartment(body);
    const documents = normalizeDocuments(firstMatch(source, DOCUMENTS_LABEL, 1) ?? null);
    const language = detectLanguage(source);
    const suspicious = hasSuspiciousLink(urls) || URGENCY.test(body);
    const documentType = FORM_MARKER.test(body) ? 'form' : 'notice';
    const formFields = documentType === 'form' ? extractFormFields(source) : [];

    const fields: ExtractionFields = {
      ...EMPTY_FIELDS,
      document_type: documentType,
      form_fields: formFields,
      department,
      category: detectCategory({ department, suspicious }),
      notice_type: detectNoticeType(body),
      language,
      amount,
      due_date: dueDate,
      reference_number: reference,
      urls,
      required_documents: documents,
    };

    const confidence: FieldConfidence = {
      department: department ? 0.7 : 0,
      category: fields.category ? 0.6 : 0,
      notice_type: fields.notice_type ? 0.6 : 0,
      language: language ? 0.95 : 0,
      amount: amount ? 0.9 : 0,
      due_date: dueDate ? 0.9 : 0,
      reference_number: reference ? 0.85 : 0,
      urls: urls.length > 0 ? 0.95 : 0,
      required_documents: documents.length > 0 ? 0.8 : 0,
    };

    const warnings: string[] = [];
    if (amount === null) warnings.push('amount_missing');
    if (hasSuspiciousLink(urls)) warnings.push('suspicious_link');
    if (URGENCY.test(body)) warnings.push('urgent_language');
    if (QR_PAYMENT.test(body)) warnings.push('qr_payment_request');
    if (!department && !amount && !dueDate && !reference && urls.length === 0) {
      warnings.push('nothing_found');
    }

    return {
      source: 'text',
      model: null,
      fields,
      confidence,
      missing: missingList(fields),
      warnings,
    };
  }
}

function firstMatch(text: string, pattern: RegExp, group: number): string | null {
  const match = pattern.exec(text);
  return match?.[group] ?? null;
}

function firstDepartment(text: string): string | null {
  for (const rule of DEPARTMENT_RULES) {
    if (rule.pattern.test(text)) return rule.department;
  }
  return null;
}

function detectCategory(input: {
  department: string | null;
  suspicious: boolean;
}): NoticeCategory | null {
  if (input.suspicious) return 'scam_fraud';
  if (!input.department) return null;
  if (input.department === 'APSPDCL' || input.department === 'TGSPDCL') return 'financial_utility';
  if (input.department === 'Greater Hyderabad Municipal Corporation') return 'financial_utility';
  if (input.department === 'Ayushman Bharat' || input.department === 'Health department') {
    return 'health_insurance';
  }
  return 'other';
}

function detectNoticeType(text: string): string | null {
  for (const rule of NOTICE_TYPE_RULES) {
    if (rule.pattern.test(text)) return rule.noticeType;
  }
  return null;
}

function extractUrls(text: string): string[] {
  const full = [...text.matchAll(URL_PATTERN)].map((match) => match[0].replace(/[.,;:)"'\]>]+$/, ''));
  const bare = [...text.matchAll(BARE_DOMAIN)].map((match) => match[0].toLowerCase());
  const seen = new Set<string>(full);
  for (const domain of bare) {
    // A bare match that is part of a full URL adds nothing.
    if (full.some((url) => url.toLowerCase().includes(domain))) continue;
    seen.add(domain);
  }
  return [...seen].slice(0, 10);
}

function hasSuspiciousLink(urls: string[]): boolean {
  return urls.some((url) => {
    const host = url.replace(/^https?:\/\//i, '').split('/')[0]?.toLowerCase() ?? '';
    return (
      SHORTENERS.some((shortener) => host === shortener || host.endsWith(`.${shortener}`)) ||
      SUSPICIOUS_TLDS.some((tld) => host.endsWith(tld))
    );
  });
}

function detectLanguage(text: string): Language | null {
  const telugu = (text.match(/[\u0C00-\u0C7F]/g) ?? []).length;
  const hindi = (text.match(/[\u0900-\u097F]/g) ?? []).length;
  if (telugu === 0 && hindi === 0) return text.trim() ? 'en' : null;
  return telugu >= hindi ? 'te' : 'hi';
}

/** Common form boxes and what to write in them, in English, Telugu and Hindi. */
interface HintRule {
  pattern: RegExp;
  hint: string;
  hint_te: string;
  hint_hi: string;
}

/** Order matters: the first rule that matches wins, so "father's name" comes before "name". */
const HINT_RULES: HintRule[] = [
  {
    pattern: /father|husband|guardian|తండ్రి|భర్త|पिता|पति/,
    hint: "Write your father's or husband's name.",
    hint_te: 'మీ తండ్రి లేదా భర్త పేరు రాయండి.',
    hint_hi: 'अपने पिता या पति का नाम लिखें।',
  },
  {
    pattern: /mother|తల్లి|माता|माँ/,
    hint: "Write your mother's name.",
    hint_te: 'మీ తల్లి పేరు రాయండి.',
    hint_hi: 'अपनी माता का नाम लिखें।',
  },
  {
    pattern: /name|పేరు|నామం|नाम/,
    hint: 'Write your full name.',
    hint_te: 'మీ పూర్తి పేరు రాయండి.',
    hint_hi: 'अपना पूरा नाम लिखें।',
  },
  {
    pattern: /address|చిరునామా|पता/,
    hint: 'Write your full address.',
    hint_te: 'మీ పూర్తి చిరునామా రాయండి.',
    hint_hi: 'अपना पूरा पता लिखें।',
  },
  {
    pattern: /mobile|phone|contact|cell|మొబైల్|ఫోన్|मोबाइल|फ़ोन|फोन/,
    hint: 'Write your mobile number.',
    hint_te: 'మీ మొబైల్ నంబర్ రాయండి.',
    hint_hi: 'अपना मोबाइल नंबर लिखें।',
  },
  {
    pattern: /e-?mail|ఇమెయిల్|ई-?मेल/,
    hint: 'Write your email address.',
    hint_te: 'మీ ఇమెయిల్ చిరునామా రాయండి.',
    hint_hi: 'अपना ईमेल पता लिखें।',
  },
  {
    pattern: /aadha?ar|ఆధార్|आधार/,
    hint: 'Write the Aadhaar number from your Aadhaar card.',
    hint_te: 'మీ ఆధార్ కార్డులోని ఆధార్ నంబర్ రాయండి.',
    hint_hi: 'अपने आधार कार्ड का आधार नंबर लिखें।',
  },
  {
    pattern: /date of birth|\bdob\b|పుట్టిన తేదీ|जन्म तिथि|जन्म तारीख/,
    hint: 'Write your date of birth.',
    hint_te: 'మీ పుట్టిన తేదీ రాయండి.',
    hint_hi: 'अपनी जन्म तिथि लिखें।',
  },
  {
    pattern: /consumer|service\s*(?:no|number)|connection|కన్స్యూమర్|సర్వీస్|उपभोक्ता/,
    hint: 'Write the consumer or service number from your bill.',
    hint_te: 'మీ బిల్లులోని కన్స్యూమర్ లేదా సర్వీస్ నంబర్ రాయండి.',
    hint_hi: 'अपने बिल का उपभोक्ता या सर्विस नंबर लिखें।',
  },
  {
    pattern: /account|ఖాతా|खाता/,
    hint: 'Write your account number.',
    hint_te: 'మీ ఖాతా నంబర్ రాయండి.',
    hint_hi: 'अपना खाता नंबर लिखें।',
  },
  {
    pattern: /\bifsc\b|आईएफएससी/,
    hint: 'Write the IFSC code of your bank.',
    hint_te: 'మీ బ్యాంకు IFSC కోడ్ రాయండి.',
    hint_hi: 'अपने बैंक का IFSC कोड लिखें।',
  },
  {
    pattern: /signature|సంతకం|हस्ताक्षर/,
    hint: 'Put your signature here.',
    hint_te: 'ఇక్కడ మీ సంతకం చేయండి.',
    hint_hi: 'यहाँ अपने हस्ताक्षर करें।',
  },
  {
    pattern: /photo|photograph|ఫోటో|फ़ोटो|फोटो/,
    hint: 'Attach a recent passport-size photo.',
    hint_te: 'ఇక్కడ పాస్‌పోర్ట్ సైజ్ ఫోటో అంటించండి.',
    hint_hi: 'यहाँ पासपोर्ट साइज फोटो चिपकाएँ।',
  },
  {
    pattern: /qualification|education|విద్యార్హత|शिक्षा|योग्यता/,
    hint: 'Write your education qualification.',
    hint_te: 'మీ విద్యార్హత రాయండి.',
    hint_hi: 'अपनी शिक्षा लिखें।',
  },
  {
    pattern: /occupation|వృత్తి|व्यवसाय|पेशा/,
    hint: 'Write what work you do.',
    hint_te: 'మీరు చేసే పని రాయండి.',
    hint_hi: 'आप क्या काम करते हैं, लिखें।',
  },
  {
    pattern: /ration|రేషన్|राशन/,
    hint: 'Write the number from your ration card.',
    hint_te: 'మీ రేషన్ కార్డులోని నంబర్ రాయండి.',
    hint_hi: 'अपने राशन कार्ड का नंबर लिखें।',
  },
  {
    pattern: /voter|ఓటర్|मतदाता/,
    hint: 'Write your voter ID number.',
    hint_te: 'మీ ఓటర్ ఐడి నంబర్ రాయండి.',
    hint_hi: 'अपना मतदाता पहचान नंबर लिखें।',
  },
  {
    pattern: /age|వయస్సు|उम्र/,
    hint: 'Write your age in years.',
    hint_te: 'మీ వయస్సు సంవత్సరాలలో రాయండి.',
    hint_hi: 'अपनी उम्र सालों में लिखें।',
  },
];

function hintsForLabel(label: string): Pick<FormField, 'hint' | 'hint_te' | 'hint_hi'> {
  for (const rule of HINT_RULES) {
    if (rule.pattern.test(label.toLowerCase())) {
      return { hint: rule.hint, hint_te: rule.hint_te, hint_hi: rule.hint_hi };
    }
  }
  // Unknown box: the app shows a simple line in the chosen language.
  return { hint: '', hint_te: '', hint_hi: '' };
}

function extractFormFields(text: string): FormField[] {
  const seen = new Set<string>();
  const out: FormField[] = [];
  for (const match of text.matchAll(BLANK_FIELD)) {
    const label = (match[1] ?? '').replace(/^\s*[-*\u2022\d.)]+\s*/, '').trim();
    if (!label || seen.has(label.toLowerCase())) continue;
    seen.add(label.toLowerCase());
    out.push({ label, ...hintsForLabel(label) });
    if (out.length >= 30) break;
  }
  return out;
}

function missingList(fields: ExtractionFields): ExtractionResult['missing'] {
  const missing: ExtractionResult['missing'] = [];
  for (const name of EXTRACTION_FIELDS) {
    const value = fields[name];
    if (value === null || (Array.isArray(value) && value.length === 0)) missing.push(name);
  }
  return missing;
}

