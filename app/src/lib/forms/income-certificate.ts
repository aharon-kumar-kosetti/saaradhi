import type { FormTemplate } from './types';

export const INCOME_CERTIFICATE_FORM: FormTemplate = {
  code: 'income_certificate',
  title: {
    en: 'Income certificate form',
    te: 'ఆదాయ ధృవపత్రం ఫారం',
    hi: 'आय प्रमाण पत्र फ़ॉर्म',
  },
  subtitle: {
    en: 'Income certificate application details',
    te: 'ఆదాయ ధృవపత్రం దరఖాస్తు వివరాలు',
    hi: 'आय प्रमाण पत्र आवेदन विवरण',
  },
  officialTitle: {
    en: 'INCOME CERTIFICATE — APPLICATION DETAILS',
    te: 'ఆదాయ ధృవపత్రం — దరఖాస్తు వివరాలు',
    hi: 'आय प्रमाण पत्र — आवेदन विवरण',
  },
  letterhead: {
    AP: {
      stateEn: 'GOVERNMENT OF ANDHRA PRADESH',
      stateTe: 'ఆంధ్రప్రదేశ్ ప్రభుత్వం',
      departmentEn: 'REVENUE DEPARTMENT',
      departmentTe: 'రెవెన్యూ శాఖ',
      formEn: 'APPLICATION FOR ISSUE OF INCOME CERTIFICATE',
      formTe: 'ఆదాయ ధృవపత్రం జారీ కోసం దరఖాస్తు',
    },
    TG: {
      stateEn: 'GOVERNMENT OF TELANGANA',
      stateTe: 'తెలంగాణ ప్రభుత్వం',
      departmentEn: 'REVENUE DEPARTMENT',
      departmentTe: 'రెవెన్యూ శాఖ',
      formEn: 'APPLICATION FOR ISSUE OF INCOME CERTIFICATE',
      formTe: 'ఆదాయ ధృవపత్రం జారీ కోసం దరఖాస్తు',
    },
  },
  sections: [
    {
      id: 'applicant',
      title: {
        en: 'Applicant particulars',
        te: 'దరఖాస్తుదారు వివరాలు',
        hi: 'आवेदक का विवरण',
      },
      titleEn: '1. Applicant Particulars',
      titleTe: '1. దరఖాస్తుదారు వివరాలు',
      rows: [['applicant_name'], ['parent_name'], ['dob', 'aadhaar'], ['mobile']],
    },
    {
      id: 'address',
      title: {
        en: 'Address',
        te: 'చిరునామా',
        hi: 'पता',
      },
      titleEn: '2. Address',
      titleTe: '2. చిరునామా',
      rows: [['address']],
    },
    {
      id: 'income',
      title: {
        en: 'Annual income',
        te: 'సంవత్సర ఆదాయం',
        hi: 'वार्षिक आय',
      },
      titleEn: '3. Income Particulars',
      titleTe: '3. ఆదాయ వివరాలు',
      rows: [['annual_income']],
    },
    {
      id: 'purpose',
      title: {
        en: 'Purpose of the certificate',
        te: 'ధృవపత్రం ఉద్దేశం',
        hi: 'प्रमाण पत्र का उद्देश्य',
      },
      titleEn: '4. Purpose of Certificate',
      titleTe: '4. ధృవపత్రం ఉద్దేశం',
      rows: [['purpose']],
    },
  ],
  fields: [
    {
      id: 'applicant_name',
      kind: 'text',
      required: true,
      maxLength: 100,
      label: { en: 'Applicant full name', te: 'దరఖాస్తుదారు పూర్తి పేరు', hi: 'आवेदक का पूरा नाम' },
      question: {
        en: 'What is the full name of the applicant? Say it slowly.',
        te: 'దరఖాస్తుదారు పూర్తి పేరు ఏమిటి? మెల్లగా చెప్పండి.',
        hi: 'आवेदक का पूरा नाम क्या है? धीरे-धीरे बताइए।',
      },
    },
    {
      id: 'parent_name',
      kind: 'text',
      required: true,
      maxLength: 100,
      label: {
        en: "Father's or mother's name",
        te: 'తండ్రి లేదా తల్లి పేరు',
        hi: 'पिता या माता का नाम',
      },
      question: {
        en: "What is your father's or mother's name?",
        te: 'మీ తండ్రి లేదా తల్లి పేరు ఏమిటి?',
        hi: 'आपके पिता या माता का नाम क्या है?',
      },
    },
    {
      id: 'dob',
      kind: 'date',
      required: true,
      maxLength: 10,
      label: { en: 'Date of birth', te: 'పుట్టిన తేదీ', hi: 'जन्म तिथि' },
      question: {
        en: 'What is your date of birth? Say day, month and year, like 15 08 1980. You can type it too.',
        te: 'మీ పుట్టిన తేదీ చెప్పండి. రోజు, నెల, సంవత్సరం చెప్పండి, ఉదా. 15 08 1980. టైప్ కూడా చేయవచ్చు.',
        hi: 'अपनी जन्म तिथि बताइए। दिन, महीना और साल बोलिए, जैसे 15 08 1980। टाइप भी कर सकते हैं।',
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
        en: 'Say your 12 digit Aadhaar number, one digit at a time.',
        te: 'మీ 12 అంకెల ఆధార్ నంబర్ చెప్పండి. ఒక్కో అంకె చెప్పండి.',
        hi: 'अपना 12 अंकों का आधार नंबर बोलिए, एक-एक अंक करके।',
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
      id: 'annual_income',
      kind: 'number',
      required: true,
      min: 0,
      max: 99999999,
      maxLength: 9,
      label: { en: 'Annual income (₹)', te: 'సంవత్సర ఆదాయం (₹)', hi: 'वार्षिक आय (₹)' },
      question: {
        en: 'What is the yearly income in rupees? Say only the number.',
        te: 'సంవత్సర ఆదాయం రూపాయలలో ఎంత? సంఖ్య మాత్రమే చెప్పండి.',
        hi: 'सालाना आय रुपयों में कितनी है? सिर्फ़ संख्या बताइए।',
      },
    },
    {
      id: 'purpose',
      kind: 'text',
      required: true,
      maxLength: 120,
      label: {
        en: 'Purpose of the certificate',
        te: 'ధృవపత్రం అవసరమైన కారణం',
        hi: 'प्रमाण पत्र का उद्देश्य',
      },
      question: {
        en: 'What is the income certificate needed for? For example education, scholarship or a scheme.',
        te: 'ఆదాయ ధృవపత్రం ఏమి కోసం కావాలి? ఉదా. చదువు, స్కాలర్‌షిప్ లేదా పథకం.',
        hi: 'आय प्रमाण पत्र किस लिए चाहिए? जैसे पढ़ाई, छात्रवृत्ति या कोई योजना।',
      },
    },
  ],
  declaration: {
    en: 'I declare that the income details given above are true to the best of my knowledge.',
    te: 'పైన ఇచ్చిన ఆదాయ వివరాలు నా జ్ఞానానికి తగినంత వరకు నిజమని నేను ప్రకటిస్తున్నాను.',
    hi: 'मैं घोषणा करता/करती हूँ कि ऊपर दी गई आय की जानकारी मेरी जानकारी के अनुसार सही है।',
  },
  explanation: {
    en: 'This is a filled income certificate form prepared with Saaradhi. Check the details and keep income proof ready, then submit it at the concerned office yourself. Saaradhi has not submitted anything.',
    te: 'ఇది సారథితో సిద్ధం చేసిన ఆదాయ ధృవపత్రం ఫారం. వివరాలు, ఆదాయ రుజువును సిద్ధం చేసుకుని, తర్వాత మీరే సంబంధిత కార్యాలయంలో సమర్పించండి. సారథి ఏదీ సబ్మిట్ చేయలేదు.',
    hi: 'यह सारथी से तैयार किया गया भरा हुआ आय प्रमाण पत्र फ़ॉर्म है। विवरण और आय का प्रमाण तैयार रखें, फिर आप स्वयं संबंधित कार्यालय में जमा करें। सारथी ने कुछ भी जमा नहीं किया है।',
  },
};
