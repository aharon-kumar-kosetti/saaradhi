import type { FormTemplate } from './types';

export const PENSION_FORM: FormTemplate = {
  code: 'pension',
  title: {
    en: 'Pension form',
    te: 'పెన్షన్ ఫారం',
    hi: 'पेंशन फ़ॉर्म',
  },
  subtitle: {
    en: 'Pension or life certificate details for an elderly person',
    te: 'వృద్ధుల పెన్షన్ లేదా జీవిత ధృవపత్రం వివరాలు',
    hi: 'बुज़ुर्गों के लिए पेंशन या जीवन प्रमाण विवरण',
  },
  officialTitle: {
    en: 'PENSION — APPLICATION / LIFE CERTIFICATE DETAILS',
    te: 'పెన్షన్ — దరఖాస్తు / జీవిత ధృవపత్రం వివరాలు',
    hi: 'पेंशन — आवेदन / जीवन प्रमाण विवरण',
  },
  fields: [
    {
      id: 'full_name',
      kind: 'text',
      required: true,
      maxLength: 100,
      label: { en: 'Full name', te: 'పూర్తి పేరు', hi: 'पूरा नाम' },
      question: {
        en: 'What is your full name? Say your name slowly.',
        te: 'మీ పూర్తి పేరు చెప్పండి. మెల్లగా చెప్పండి.',
        hi: 'अपना पूरा नाम बताइए। धीरे-धीरे बोलिए।',
      },
    },
    {
      id: 'guardian_name',
      kind: 'text',
      required: true,
      maxLength: 100,
      label: {
        en: "Father's or husband's name",
        te: 'తండ్రి లేదా భర్త పేరు',
        hi: 'पिता या पति का नाम',
      },
      question: {
        en: "What is your father's or husband's name?",
        te: 'మీ తండ్రి లేదా భర్త పేరు ఏమిటి?',
        hi: 'आपके पिता या पति का नाम क्या है?',
      },
    },
    {
      id: 'dob',
      kind: 'date',
      required: true,
      maxLength: 10,
      label: { en: 'Date of birth', te: 'పుట్టిన తేదీ', hi: 'जन्म तिथि' },
      question: {
        en: 'What is your date of birth? Say day, month and year, like 15 08 1955. You can type it too.',
        te: 'మీ పుట్టిన తేదీ చెప్పండి. రోజు, నెల, సంవత్సరం చెప్పండి, ఉదా. 15 08 1955. టైప్ కూడా చేయవచ్చు.',
        hi: 'अपनी जन्म तिथि बताइए। दिन, महीना और साल बोलिए, जैसे 15 08 1955। टाइप भी कर सकते हैं।',
      },
    },
    {
      id: 'aadhaar',
      kind: 'digits',
      required: true,
      digits: 12,
      maxLength: 12,
      label: { en: 'Aadhaar number', te: 'ఆధార్ నంబర్', hi: 'आधार नंबर' },
      question: {
        en: 'Say your 12 digit Aadhaar number, one digit at a time. You can also type it.',
        te: 'మీ 12 అంకెల ఆధార్ నంబర్ చెప్పండి. ఒక్కో అంకె చెప్పండి. టైప్ కూడా చేయవచ్చు.',
        hi: 'अपना 12 अंकों का आधार नंबर बोलिए, एक-एक अंक करके। टाइप भी कर सकते हैं।',
      },
    },
    {
      id: 'mobile',
      kind: 'digits',
      required: true,
      digits: 10,
      maxLength: 10,
      label: { en: 'Mobile number', te: 'మొబైల్ నంబర్', hi: 'मोबाइल नंबर' },
      question: {
        en: 'What is your 10 digit mobile number?',
        te: 'మీ 10 అంకెల మొబైల్ నంబర్ ఏమిటి?',
        hi: 'आपका 10 अंकों का मोबाइल नंबर क्या है?',
      },
    },
    {
      id: 'address',
      kind: 'multiline',
      required: true,
      maxLength: 300,
      label: { en: 'Full address', te: 'పూర్తి చిరునామా', hi: 'पूरा पता' },
      question: {
        en: 'Say your full address: house, village or town, district and PIN code.',
        te: 'మీ పూర్తి చిరునామా చెప్పండి: ఇల్లు, గ్రామం లేదా పట్టణం, జిల్లా మరియు పిన్ కోడ్.',
        hi: 'अपना पूरा पता बताइए: मकान, गाँव या शहर, ज़िला और पिन कोड।',
      },
    },
    {
      id: 'pension_id',
      kind: 'text',
      required: false,
      maxLength: 40,
      label: {
        en: 'Pension ID or ration card number',
        te: 'పెన్షన్ ఐడి లేదా రేషన్ కార్డ్ నంబర్',
        hi: 'पेंशन आईडी या राशन कार्ड नंबर',
      },
      question: {
        en: 'If you have a pension ID or ration card number, say it. Otherwise skip this question.',
        te: 'మీ దగ్గర పెన్షన్ ఐడి లేదా రేషన్ కార్డ్ నంబర్ ఉంటే చెప్పండి. లేకపోతే ఈ ప్రశ్నను దాటవేయండి.',
        hi: 'अगर आपके पास पेंशन आईडी या राशन कार्ड नंबर है तो बताइए। नहीं तो यह सवाल छोड़ दें।',
      },
    },
    {
      id: 'bank_account',
      kind: 'digits',
      required: true,
      minDigits: 9,
      maxDigits: 18,
      maxLength: 18,
      label: { en: 'Bank account number', te: 'బ్యాంకు ఖాతా నంబర్', hi: 'बैंक खाता नंबर' },
      question: {
        en: 'Say your bank account number, one digit at a time.',
        te: 'మీ బ్యాంకు ఖాతా నంబర్ చెప్పండి. ఒక్కో అంకె చెప్పండి.',
        hi: 'अपना बैंक खाता नंबर बोलिए, एक-एक अंक करके।',
      },
    },
    {
      id: 'ifsc',
      kind: 'text',
      required: true,
      maxLength: 11,
      uppercase: true,
      pattern: '^[A-Z]{4}0[A-Z0-9]{6}$',
      label: { en: 'Bank IFSC code', te: 'బ్యాంకు IFSC కోడ్', hi: 'बैंक IFSC कोड' },
      question: {
        en: 'Say or type your bank IFSC code, like SBIN0001234.',
        te: 'మీ బ్యాంకు IFSC కోడ్ చెప్పండి లేదా టైప్ చేయండి, ఉదా. SBIN0001234.',
        hi: 'अपना बैंक IFSC कोड बोलिए या टाइप करें, जैसे SBIN0001234।',
      },
    },
  ],
  declaration: {
    en: 'I declare that the details given above are true to the best of my knowledge.',
    te: 'పైన ఇచ్చిన వివరాలు నా జ్ఞానానికి తగినంత వరకు నిజమని నేను ప్రకటిస్తున్నాను.',
    hi: 'मैं घोषणा करता/करती हूँ कि ऊपर दी गई जानकारी मेरी जानकारी के अनुसार सही है।',
  },
  explanation: {
    en: 'This is a filled pension form prepared with Saaradhi. Check every detail with the original documents, then submit it at the pension office yourself. Saaradhi has not submitted anything.',
    te: 'ఇది సారథితో సిద్ధం చేసిన పెన్షన్ ఫారం. అసలు పత్రాలతో ప్రతి వివరం తనిఖీ చేసి, తర్వాత మీరే పెన్షన్ కార్యాలయంలో సమర్పించండి. సారథి ఏదీ సబ్మిట్ చేయలేదు.',
    hi: 'यह सारथी से तैयार किया गया भरा हुआ पेंशन फ़ॉर्म है। मूल दस्तावेज़ों से हर विवरण जाँचें, फिर आप स्वयं पेंशन कार्यालय में जमा करें। सारथी ने कुछ भी जमा नहीं किया है।',
  },
};
