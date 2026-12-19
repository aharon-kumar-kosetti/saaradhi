import type { FormField } from '@/types/extraction';
import type { Language } from '@/types/notice';

// The first version of form support wrote this same English line for every box.
const OLD_GENERIC_HINT = 'Write the detail the form asks for.';

interface HintRule {
  pattern: RegExp;
  en: string;
  te: string;
  hi: string;
}

/** Common form boxes and simple lines that say what to write, in everyday words. */
const RULES: HintRule[] = [
  {
    pattern: /father|husband|guardian|తండ్రి|భర్త|पिता|पति/,
    en: "Write your father's or husband's name.",
    te: 'మీ తండ్రి లేదా భర్త పేరు రాయండి.',
    hi: 'अपने पिता या पति का नाम लिखें।',
  },
  {
    pattern: /mother|తల్లి|माता|माँ/,
    en: "Write your mother's name.",
    te: 'మీ తల్లి పేరు రాయండి.',
    hi: 'अपनी माता का नाम लिखें।',
  },
  {
    pattern: /name|పేరు|నామం|नाम/,
    en: 'Write your full name.',
    te: 'మీ పూర్తి పేరు రాయండి.',
    hi: 'अपना पूरा नाम लिखें।',
  },
  {
    pattern: /address|చిరునామా|पता/,
    en: 'Write your full address.',
    te: 'మీ పూర్తి చిరునామా రాయండి.',
    hi: 'अपना पूरा पता लिखें।',
  },
  {
    pattern: /mobile|phone|contact|cell|మొబైల్|ఫోన్|मोबाइल|फ़ोन|फोन/,
    en: 'Write your mobile number.',
    te: 'మీ మొబైల్ నంబర్ రాయండి.',
    hi: 'अपना मोबाइल नंबर लिखें।',
  },
  {
    pattern: /e-?mail|ఇమెయిల్|ई-?मेल/,
    en: 'Write your email address.',
    te: 'మీ ఇమెయిల్ చిరునామా రాయండి.',
    hi: 'अपना ईमेल पता लिखें।',
  },
  {
    pattern: /aadha?ar|ఆధార్|आधार/,
    en: 'Write the Aadhaar number from your Aadhaar card.',
    te: 'మీ ఆధార్ కార్డులోని ఆధార్ నంబర్ రాయండి.',
    hi: 'अपने आधार कार्ड का आधार नंबर लिखें।',
  },
  {
    pattern: /date of birth|\bdob\b|పుట్టిన తేదీ|जन्म तिथि|जन्म तारीख/,
    en: 'Write your date of birth.',
    te: 'మీ పుట్టిన తేదీ రాయండి.',
    hi: 'अपनी जन्म तिथि लिखें।',
  },
  {
    pattern: /consumer|service\s*(?:no|number)|connection|కన్స్యూమర్|సర్వీస్|उपभोक्ता/,
    en: 'Write the consumer or service number from your bill.',
    te: 'మీ బిల్లులోని కన్స్యూమర్ లేదా సర్వీస్ నంబర్ రాయండి.',
    hi: 'अपने बिल का उपभोक्ता या सर्विस नंबर लिखें।',
  },
  {
    pattern: /account|ఖాతా|खाता/,
    en: 'Write your account number.',
    te: 'మీ ఖాతా నంబర్ రాయండి.',
    hi: 'अपना खाता नंबर लिखें।',
  },
  {
    pattern: /\bifsc\b|आईएफएससी/,
    en: 'Write the IFSC code of your bank.',
    te: 'మీ బ్యాంకు IFSC కోడ్ రాయండి.',
    hi: 'अपने बैंक का IFSC कोड लिखें।',
  },
  {
    pattern: /signature|సంతకం|हस्ताक्षर/,
    en: 'Put your signature here.',
    te: 'ఇక్కడ మీ సంతకం చేయండి.',
    hi: 'यहाँ अपने हस्ताक्षर करें।',
  },
  {
    pattern: /photo|photograph|ఫోటో|फ़ोटो|फोटो/,
    en: 'Attach a recent passport-size photo.',
    te: 'ఇక్కడ పాస్‌పోర్ట్ సైజ్ ఫోటో అంటించండి.',
    hi: 'यहाँ पासपोर्ट साइज फोटो चिपकाएँ।',
  },
  {
    pattern: /qualification|education|విద్యార్హత|शिक्षा|योग्यता/,
    en: 'Write your education qualification.',
    te: 'మీ విద్యార్హత రాయండి.',
    hi: 'अपनी शिक्षा लिखें।',
  },
  {
    pattern: /occupation|వృత్తి|व्यवसाय|पेशा/,
    en: 'Write what work you do.',
    te: 'మీరు చేసే పని రాయండి.',
    hi: 'आप क्या काम करते हैं, लिखें।',
  },
  {
    pattern: /ration|రేషన్|राशन/,
    en: 'Write the number from your ration card.',
    te: 'మీ రేషన్ కార్డులోని నంబర్ రాయండి.',
    hi: 'अपने राशन कार्ड का नंबर लिखें।',
  },
  {
    pattern: /voter|ఓటర్|मतदाता/,
    en: 'Write your voter ID number.',
    te: 'మీ ఓటర్ ఐడి నంబర్ రాయండి.',
    hi: 'अपना मतदाता पहचान नंबर लिखें।',
  },
  {
    pattern: /age|వయస్సు|उम्र/,
    en: 'Write your age in years.',
    te: 'మీ వయస్సు సంవత్సరాలలో రాయండి.',
    hi: 'अपनी उम्र सालों में लिखें।',
  },
];

function isBlankHint(text: string | undefined): boolean {
  const cleaned = (text ?? '').trim();
  return cleaned.length === 0 || cleaned === OLD_GENERIC_HINT;
}

/** The short line for one form box in the chosen app language. Never invents form rules. */
export function formFieldHint(field: FormField, language: Language, fallback: string): string {
  const picked =
    language === 'te' ? field.hint_te : language === 'hi' ? field.hint_hi : field.hint;
  if (!isBlankHint(picked)) return (picked ?? '').trim();

  for (const rule of RULES) {
    if (rule.pattern.test(field.label.toLowerCase())) return rule[language];
  }
  return fallback;
}

/** Writes the edited hint into the slot for the chosen app language. */
export function setFormFieldHint(field: FormField, language: Language, text: string): FormField {
  if (language === 'te') return { ...field, hint_te: text };
  if (language === 'hi') return { ...field, hint_hi: text };
  return { ...field, hint: text };
}
