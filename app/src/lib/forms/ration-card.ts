import type { FormTemplate } from './types';

export const RATION_CARD_FORM: FormTemplate = {
  code: 'ration_card',
  title: {
    en: 'Ration card form',
    te: 'రేషన్ కార్డ్ ఫారం',
    hi: 'राशन कार्ड फ़ॉर्म',
  },
  subtitle: {
    en: 'New ration card or family detail update',
    te: 'కొత్త రేషన్ కార్డ్ లేదా కుటుంబ వివరాల మార్పు',
    hi: 'नया राशन कार्ड या परिवार विवरण बदलाव',
  },
  officialTitle: {
    en: 'RATION CARD — APPLICATION / FAMILY DETAILS',
    te: 'రేషన్ కార్డ్ — దరఖాస్తు / కుటుంబ వివరాలు',
    hi: 'राशन कार्ड — आवेदन / परिवार विवरण',
  },
  fields: [
    {
      id: 'head_name',
      kind: 'text',
      required: true,
      maxLength: 100,
      label: { en: 'Head of family name', te: 'కుటుంబ యజమాని పేరు', hi: 'परिवार के मुखिया का नाम' },
      question: {
        en: 'What is the name of the head of the family? Say the full name slowly.',
        te: 'కుటుంబ యజమాని పేరు ఏమిటి? పూర్తి పేరు మెల్లగా చెప్పండి.',
        hi: 'परिवार के मुखिया का नाम क्या है? पूरा नाम धीरे-धीरे बताइए।',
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
        en: 'Say the 12 digit Aadhaar number of the head of the family, one digit at a time.',
        te: 'కుటుంబ యజమాని 12 అంకెల ఆధార్ నంబర్ చెప్పండి. ఒక్కో అంకె చెప్పండి.',
        hi: 'परिवार के मुखिया का 12 अंकों का आधार नंबर बोलिए, एक-एक अंक करके।',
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
        en: 'Say your full address: house, street, village or town, district and PIN code.',
        te: 'మీ పూర్తి చిరునామా చెప్పండి: ఇల్లు, వీధి, గ్రామం లేదా పట్టణం, జిల్లా మరియు పిన్ కోడ్.',
        hi: 'अपना पूरा पता बताइए: मकान, गली, गाँव या शहर, ज़िला और पिन कोड।',
      },
    },
    {
      id: 'family_members',
      kind: 'number',
      required: true,
      min: 1,
      max: 30,
      maxLength: 2,
      label: { en: 'Number of family members', te: 'కుటుంబ సభ్యుల సంఖ్య', hi: 'परिवार के सदस्यों की संख्या' },
      question: {
        en: 'How many people are in your family? Say a number.',
        te: 'మీ కుటుంబంలో ఎంత మంది ఉన్నారు? ఒక సంఖ్య చెప్పండి.',
        hi: 'आपके परिवार में कितने लोग हैं? एक संख्या बताइए।',
      },
    },
    {
      id: 'annual_income',
      kind: 'number',
      required: true,
      min: 0,
      max: 99999999,
      maxLength: 9,
      label: { en: 'Annual family income (₹)', te: 'సంవత్సర కుటుంబ ఆదాయం (₹)', hi: 'वार्षिक पारिवारिक आय (₹)' },
      question: {
        en: 'What is the total yearly income of the family in rupees? Say only the number.',
        te: 'కుటుంబ సంవత్సర ఆదాయం రూపాయలలో ఎంత? సంఖ్య మాత్రమే చెప్పండి.',
        hi: 'परिवार की सालाना कुल आय रुपयों में कितनी है? सिर्फ़ संख्या बताइए।',
      },
    },
    {
      id: 'existing_card_no',
      kind: 'text',
      required: false,
      maxLength: 40,
      label: {
        en: 'Existing ration card number (if any)',
        te: 'ఇప్పటికే ఉన్న రేషన్ కార్డ్ నంబర్ (ఉంటే)',
        hi: 'मौजूदा राशन कार्ड नंबर (अगर हो)',
      },
      question: {
        en: 'If you already have a ration card, say its number. Otherwise skip this question.',
        te: 'మీ దగ్గర ఇప్పటికే రేషన్ కార్డ్ ఉంటే దాని నంబర్ చెప్పండి. లేకపోతే ఈ ప్రశ్నను దాటవేయండి.',
        hi: 'अगर आपके पास पहले से राशन कार्ड है तो उसका नंबर बताइए। नहीं तो यह सवाल छोड़ दें।',
      },
    },
    {
      id: 'category',
      kind: 'text',
      required: true,
      maxLength: 30,
      uppercase: true,
      label: {
        en: 'Card category (APL, BPL, AAY)',
        te: 'కార్డు విభాగం (APL, BPL, AAY)',
        hi: 'कार्ड श्रेणी (APL, BPL, AAY)',
      },
      question: {
        en: 'Which ration card category do you belong to? Say APL, BPL or AAY.',
        te: 'మీరు ఏ రేషన్ కార్డు విభాగానికి చెందినవారు? APL, BPL లేదా AAY చెప్పండి.',
        hi: 'आप किस राशन कार्ड श्रेणी में आते हैं? APL, BPL या AAY बताइए।',
      },
    },
  ],
  declaration: {
    en: 'I declare that the family details given above are true to the best of my knowledge.',
    te: 'పైన ఇచ్చిన కుటుంబ వివరాలు నా జ్ఞానానికి తగినంత వరకు నిజమని నేను ప్రకటిస్తున్నాను.',
    hi: 'मैं घोषणा करता/करती हूँ कि ऊपर दी गई परिवार की जानकारी मेरी जानकारी के अनुसार सही है।',
  },
  explanation: {
    en: 'This is a filled ration card form prepared with Saaradhi. Check the details with your family and original documents, then submit it at the ration card office yourself. Saaradhi has not submitted anything.',
    te: 'ఇది సారథితో సిద్ధం చేసిన రేషన్ కార్డ్ ఫారం. కుటుంబ సభ్యులతో, అసలు పత్రాలతో వివరాలు తనిఖీ చేసి, తర్వాత మీరే రేషన్ కార్డ్ కార్యాలయంలో సమర్పించండి. సారథి ఏదీ సబ్మిట్ చేయలేదు.',
    hi: 'यह सारथी से तैयार किया गया भरा हुआ राशन कार्ड फ़ॉर्म है। परिवार और मूल दस्तावेज़ों से विवरण जाँचें, फिर आप स्वयं राशन कार्ड कार्यालय में जमा करें। सारथी ने कुछ भी जमा नहीं किया है।',
  },
};
