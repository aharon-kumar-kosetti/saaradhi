import type { Language } from '@/types/notice';

/**
 * Turns screen text into words for text-to-speech only. Screens keep digits; the ear gets
 * spoken numbers, money and dates in the user's language, so a phone voice reads them smoothly.
 */

const EN_ONES = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen',
  'nineteen',
];
const EN_TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

const HI_BELOW_100 = [
  'शून्य', 'एक', 'दो', 'तीन', 'चार', 'पाँच', 'छह', 'सात', 'आठ', 'नौ', 'दस', 'ग्यारह', 'बारह',
  'तेरह', 'चौदह', 'पंद्रह', 'सोलह', 'सत्रह', 'अठारह', 'उन्नीस', 'बीस', 'इक्कीस', 'बाईस', 'तेईस',
  'चौबीस', 'पच्चीस', 'छब्बीस', 'सत्ताईस', 'अट्ठाईस', 'उनतीस', 'तीस', 'इकतीस', 'बत्तीस', 'तैंतीस',
  'चौंतीस', 'पैंतीस', 'छत्तीस', 'सैंतीस', 'अड़तीस', 'उनतालीस', 'चालीस', 'इकतालीस', 'बयालीस',
  'तैंतालीस', 'चवालीस', 'पैंतालीस', 'छियालीस', 'सैंतालीस', 'अड़तालीस', 'उनचास', 'पचास',
  'इक्यावन', 'बावन', 'तिरपन', 'चौवन', 'पचपन', 'छप्पन', 'सत्तावन', 'अट्ठावन', 'उनसठ', 'साठ',
  'इकसठ', 'बासठ', 'तिरसठ', 'चौंसठ', 'पैंसठ', 'छियासठ', 'सड़सठ', 'अड़सठ', 'उनहत्तर', 'सत्तर',
  'इकहत्तर', 'बहत्तर', 'तिहत्तर', 'चौहत्तर', 'पचहत्तर', 'छिहत्तर', 'सतहत्तर', 'अठहत्तर',
  'उन्नासी', 'अस्सी', 'इक्यासी', 'बयासी', 'तिरासी', 'चौरासी', 'पचासी', 'छियासी', 'सत्तासी',
  'अट्ठासी', 'नवासी', 'नब्बे', 'इक्यानबे', 'बानबे', 'तिरानबे', 'चौरानबे', 'पंचानबे', 'छियानबे',
  'सत्तानबे', 'अट्ठानबे', 'निन्यानबे',
];

const TE_BELOW_20 = [
  'సున్నా', 'ఒకటి', 'రెండు', 'మూడు', 'నాలుగు', 'ఐదు', 'ఆరు', 'ఏడు', 'ఎనిమిది', 'తొమ్మిది',
  'పది', 'పదకొండు', 'పన్నెండు', 'పదమూడు', 'పద్నాలుగు', 'పదిహేను', 'పదహారు', 'పదిహేడు',
  'పద్దెనిమిది', 'పంతొమ్మిది',
];
const TE_TENS = ['', '', 'ఇరవై', 'ముప్పై', 'నలభై', 'యాభై', 'అరవై', 'డెబ్బై', 'ఎనభై', 'తొంభై'];

const MONTHS: Record<Language, string[]> = {
  en: [
    'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September',
    'October', 'November', 'December',
  ],
  hi: [
    'जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर',
    'नवंबर', 'दिसंबर',
  ],
  te: [
    'జనవరి', 'ఫిబ్రవరి', 'మార్చి', 'ఏప్రిల్', 'మే', 'జూన్', 'జూలై', 'ఆగస్టు', 'సెప్టెంబర్',
    'అక్టోబర్', 'నవంబర్', 'డిసెంబర్',
  ],
};

const PERCENT: Record<Language, string> = { en: 'percent', hi: 'प्रतिशत', te: 'శాతం' };
const POINT: Record<Language, string> = { en: 'point', hi: 'दशमलव', te: 'పాయింట్' };
const PAISE: Record<Language, string> = { en: 'paise', hi: 'पैसे', te: 'పైసలు' };
const LINK_ON_SCREEN: Record<Language, string> = {
  en: 'link on screen',
  hi: 'स्क्रीन पर दिया गया लिंक',
  te: 'స్క్రీన్‌పై ఉన్న లింక్',
};
const AND: Record<Language, string> = { en: 'and', hi: 'और', te: 'మరియు' };
const NUMBER: Record<Language, string> = { en: 'number', hi: 'नंबर', te: 'నంబర్' };
const ACCOUNT: Record<Language, string> = { en: 'account', hi: 'खाता', te: 'ఖాతా' };
const DATE: Record<Language, string> = { en: 'date', hi: 'तारीख', te: 'తేదీ' };
const OR: Record<Language, string> = { en: 'or', hi: 'या', te: 'లేదా' };

function currencyWord(language: Language, amount: number): string {
  if (language === 'hi') return amount === 1 ? 'रुपया' : 'रुपये';
  if (language === 'te') return amount === 1 ? 'రూపాయి' : 'రూపాయలు';
  return amount === 1 ? 'rupee' : 'rupees';
}

function englishBelow100(value: number): string {
  if (value < 20) return EN_ONES[value] ?? '';
  const tens = EN_TENS[Math.floor(value / 10)] ?? '';
  const unit = value % 10;
  return unit ? `${tens} ${EN_ONES[unit] ?? ''}` : tens;
}

function teluguBelow100(value: number): string {
  if (value < 20) return TE_BELOW_20[value] ?? '';
  const tens = TE_TENS[Math.floor(value / 10)] ?? '';
  const unit = value % 10;
  return unit ? `${tens} ${TE_BELOW_20[unit] ?? ''}` : tens;
}

function below100(value: number, language: Language): string {
  if (language === 'hi') return HI_BELOW_100[value] ?? '';
  if (language === 'te') return teluguBelow100(value);
  return englishBelow100(value);
}

function englishWords(value: number): string {
  if (value === 0) return 'zero';
  const parts: string[] = [];
  let rest = value;

  const crore = Math.floor(rest / 10_000_000);
  rest %= 10_000_000;
  if (crore > 0) parts.push(`${englishBelow100(crore)} crore`);

  const lakh = Math.floor(rest / 100_000);
  rest %= 100_000;
  if (lakh > 0) parts.push(`${englishBelow100(lakh)} lakh`);

  const thousand = Math.floor(rest / 1000);
  rest %= 1000;
  if (thousand > 0) parts.push(`${englishBelow100(thousand)} thousand`);

  const hundred = Math.floor(rest / 100);
  rest %= 100;
  if (hundred > 0) parts.push(`${englishBelow100(hundred)} hundred`);

  if (rest > 0) parts.push(englishBelow100(rest));
  return parts.join(' ');
}

function hindiWords(value: number): string {
  if (value === 0) return HI_BELOW_100[0] ?? '';
  const parts: string[] = [];
  let rest = value;

  const crore = Math.floor(rest / 10_000_000);
  rest %= 10_000_000;
  if (crore > 0) parts.push(`${HI_BELOW_100[crore] ?? ''} करोड़`);

  const lakh = Math.floor(rest / 100_000);
  rest %= 100_000;
  if (lakh > 0) parts.push(`${HI_BELOW_100[lakh] ?? ''} लाख`);

  const thousand = Math.floor(rest / 1000);
  rest %= 1000;
  if (thousand > 0) parts.push(`${HI_BELOW_100[thousand] ?? ''} हज़ार`);

  const hundred = Math.floor(rest / 100);
  rest %= 100;
  if (hundred > 0) parts.push(`${HI_BELOW_100[hundred] ?? ''} सौ`);

  if (rest > 0) parts.push(HI_BELOW_100[rest] ?? '');
  return parts.join(' ');
}

function teluguWords(value: number, followedByNoun: boolean): string {
  if (value === 0) return TE_BELOW_20[0] ?? '';
  const parts: string[] = [];
  let rest = value;

  const crore = Math.floor(rest / 10_000_000);
  rest %= 10_000_000;
  if (crore > 0) {
    const join = followedByNoun ? 'కోట్ల' : 'కోట్లు';
    const word = crore === 1 ? 'ఒక కోటి' : `${teluguBelow100(crore)} ${rest > 0 ? 'కోట్ల' : join}`;
    parts.push(word);
  }

  const lakh = Math.floor(rest / 100_000);
  rest %= 100_000;
  if (lakh > 0) {
    const join = followedByNoun ? 'లక్షల' : 'లక్షలు';
    const word = lakh === 1 ? 'ఒక లక్ష' : `${teluguBelow100(lakh)} ${rest > 0 ? 'లక్షల' : join}`;
    parts.push(word);
  }

  const thousand = Math.floor(rest / 1000);
  rest %= 1000;
  if (thousand > 0) {
    const join = followedByNoun ? 'వేల' : 'వేలు';
    const word = thousand === 1 ? 'వెయ్యి' : `${teluguBelow100(thousand)} ${rest > 0 ? 'వేల' : join}`;
    parts.push(word);
  }

  const hundred = Math.floor(rest / 100);
  rest %= 100;
  if (hundred > 0) {
    // Telugu keeps "వంద" for 100 and uses "వందల"/"వందలు" for more, depending on what follows.
    const join = followedByNoun ? 'వందల' : 'వందలు';
    const word = hundred === 1 ? 'వంద' : `${teluguBelow100(hundred)} ${rest > 0 ? 'వందల' : join}`;
    parts.push(word);
  }

  if (rest > 0) parts.push(teluguBelow100(rest));
  return parts.join(' ');
}

function integerWords(value: number, language: Language, followedByNoun = false): string {
  if (language === 'hi') return hindiWords(value);
  if (language === 'te') return teluguWords(value, followedByNoun);
  return englishWords(value);
}

function digitsWords(digits: string, language: Language): string {
  return digits
    .split('')
    .map((digit) => {
      if (language === 'hi') return HI_BELOW_100[Number(digit)] ?? digit;
      if (language === 'te') return TE_BELOW_20[Number(digit)] ?? digit;
      return EN_ONES[Number(digit)] ?? digit;
    })
    .join(' ');
}

/** Phone numbers and long codes sound clearer digit by digit. */
function numberWords(raw: string, language: Language): string {
  const hasPoint = raw.includes('.');
  const [intPart = '0', fracPart = ''] = raw.split('.');

  if (hasPoint) {
    const whole = Number(intPart || '0');
    const head = Number.isFinite(whole) ? integerWords(whole, language) : digitsWords(intPart, language);
    return fracPart ? `${head} ${POINT[language]} ${digitsWords(fracPart, language)}` : head;
  }

  if (intPart.length >= 6 || (intPart.length > 1 && intPart.startsWith('0'))) {
    return digitsWords(intPart, language);
  }

  const whole = Number(intPart);
  if (!Number.isFinite(whole) || whole >= 10_000_000_000) return digitsWords(intPart, language);
  return integerWords(whole, language);
}

function amountPhrase(raw: string, language: Language): string {
  const clean = raw.replace(/,/g, '');
  const [intPart = '0', fracPart = ''] = clean.split('.');
  const whole = Number(intPart || '0');
  if (!Number.isFinite(whole) || whole >= 10_000_000_000) {
    return `${digitsWords(intPart, language)} ${currencyWord(language, 0)}`;
  }

  let phrase = `${integerWords(whole, language, true)} ${currencyWord(language, whole)}`;
  if (fracPart) {
    if (fracPart.length === 2) {
      const paise = Number(fracPart);
      if (paise > 0) phrase += ` ${integerWords(paise, language)} ${PAISE[language]}`;
    } else {
      phrase += ` ${POINT[language]} ${digitsWords(fracPart, language)}`;
    }
  }
  return phrase;
}

function datePhrase(dayText: string, monthText: string, yearText: string, language: Language): string | null {
  const day = Number(dayText);
  const month = Number(monthText);
  const year = Number(yearText);
  const monthName = MONTHS[language][month - 1];
  if (!monthName || day < 1 || day > 31 || year < 1000) return null;
  return `${integerWords(day, language)} ${monthName} ${integerWords(year, language)}`;
}

const URL_PATTERN =
  /\b(?:https?:\/\/|www\.)[^\s,;)]+|\b(?:[a-z0-9-]+\.)+(?:com|in|org|net|gov|co|nic|info|io|edu|app|site)(?:\/[^\s,;)]*)?/gi;

/** Uppercase short forms sound clearer as separate letters with the phone voice. */
function spaceAcronyms(text: string): string {
  return text.replace(/\b[A-Z]{2,7}\b/g, (letters) => letters.split('').join(' '));
}

/** Screen text in, speech text out. Only call this on the string sent to TTS. */
export function toSpokenText(text: string, language: Language): string {
  if (!text) return text;
  let out = text;

  // Links read badly aloud; the screen already shows the address.
  out = out.replace(URL_PATTERN, LINK_ON_SCREEN[language]);

  // Drop bullets, list dashes and table bars; they are only layout for the eye.
  out = out.replace(/[•·▪◦]/g, ' ');
  out = out.replace(/^\s*[-*]\s+/gm, '');
  out = out.replace(/\|/g, ' ');

  // Short forms people write by habit but never say.
  out = out.replace(/\ba\/c\b/gi, ACCOUNT[language]);
  out = out.replace(/\bdt\.?/gi, DATE[language]);
  out = out.replace(/\bNo\.\s*(?=\d)/gi, `${NUMBER[language]} `);
  out = out.replace(/#\s*(?=\d)/g, `${NUMBER[language]} `);
  out = out.replace(/&/g, ` ${AND[language]} `);
  out = spaceAcronyms(out);

  // Money first, so its digits never reach the generic number rule.
  out = out.replace(
    /(?:₹|Rs\.?)\s*([0-9][0-9,]*(?:\.[0-9]+)?)/gi,
    (_match, raw: string) => amountPhrase(raw, language),
  );
  out = out.replace(/\bRs\.?/gi, currencyWord(language, 2));

  out = out.replace(
    /([0-9][0-9,]*(?:\.[0-9]+)?)\s*%/g,
    (_match, raw: string) => `${numberWords(raw.replace(/,/g, ''), language)} ${PERCENT[language]}`,
  );

  out = out.replace(
    /\b(\d{4})-(\d{2})-(\d{2})\b/g,
    (match, year: string, month: string, day: string) =>
      datePhrase(day, month, year, language) ?? match,
  );

  out = out.replace(
    /\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b/g,
    (match, day: string, month: string, year: string) =>
      datePhrase(day, month, year, language) ?? match,
  );

  // Dates are converted; any slash left is a choice between two words.
  out = out.replace(/\s*\/\s*/g, ` ${OR[language]} `);

  out = out.replace(/\b\d[\d,]*(?:\.\d+)?\b/g, (raw: string) =>
    numberWords(raw.replace(/,/g, ''), language),
  );

  return out.replace(/\s{2,}/g, ' ').trim();
}
