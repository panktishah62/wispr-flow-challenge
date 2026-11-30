import type { BaseLang, ExtraLang, Lang, Period } from '../types';
import {
  EXTRA_CATEGORY_NAMES,
  EXTRA_ITEM_NAMES,
  EXTRA_PERIOD_WORDS,
  EXTRA_STUFF,
  EXTRA_TEMPLATES,
  EXTRA_UNIT_NAMES,
  EXTRA_WEEKDAYS,
} from './templates.extra';

const isBase = (l: Lang): l is BaseLang => l === 'hi' || l === 'mr' || l === 'ta';

// NOTE: Marathi and Tamil lines should be checked by a native speaker before recording the demo.

export const TEMPLATES = {
  income_saved: {
    hi: '{amount} रुपये कमाई जोड़ी। आज की कमाई {todayIncome}।',
    mr: '{amount} रुपये कमाई जोडली. आजची कमाई {todayIncome}.',
    ta: '{amount} ரூபாய் வருமானம் சேர்த்தேன். இன்றைய வருமானம் {todayIncome}.',
  },
  expense_saved: {
    hi: '{amount} रुपये {category} खर्चा लिखा।',
    mr: '{category} खर्च {amount} रुपये लिहिला.',
    ta: '{category} செலவு {amount} ரூபாய் எழுதினேன்.',
  },
  purchase_saved: {
    hi: '{qty} {unit} {item}, {amount} रुपये लिखा।',
    mr: '{qty} {unit} {item}, {amount} रुपये लिहिले.',
    ta: '{qty} {unit} {item}, {amount} ரூபாய் எழுதினேன்.',
  },
  sale_saved: {
    hi: '{qty} प्लेट लिखे। आज {todayPlates} प्लेट।',
    mr: '{qty} प्लेट लिहिल्या. आज {todayPlates} प्लेट.',
    ta: '{qty} பிளேட் எழுதினேன். இன்று {todayPlates} பிளேட்.',
  },
  stock_out_saved: {
    hi: '{item} खत्म, नोट किया।',
    mr: '{item} संपले, नोंद केली.',
    ta: '{item} தீர்ந்தது, குறித்துக்கொண்டேன்.',
  },
  summary: {
    hi: '{periodWord} कमाई {income}, खर्चा {expense}, मुनाफा {profit}। {compare}',
    mr: '{periodWord} कमाई {income}, खर्च {expense}, नफा {profit}. {compare}',
    ta: '{periodWord} வருமானம் {income}, செலவு {expense}, லாபம் {profit}. {compare}',
  },
  compare_more: {
    hi: 'कल से {diff} ज़्यादा।',
    mr: 'कालपेक्षा {diff} जास्त.',
    ta: 'நேற்றை விட {diff} அதிகம்.',
  },
  compare_less: {
    hi: 'कल से {diff} कम।',
    mr: 'कालपेक्षा {diff} कमी.',
    ta: 'நேற்றை விட {diff} குறைவு.',
  },
  stock_plan: {
    hi: 'कल {weekday} है। {items} लाइए।',
    mr: 'उद्या {weekday} आहे. {items} आणा.',
    ta: 'நாளை {weekday}. {items} வாங்குங்கள்.',
  },
  stock_plan_no_data: {
    hi: 'एक हफ्ते का हिसाब होने के बाद बता पाऊँगी।',
    mr: 'एक आठवड्याचा हिशोब झाल्यावर सांगू शकेन.',
    ta: 'ஒரு வாரக் கணக்கு சேர்ந்த பிறகு சொல்ல முடியும்.',
  },
  undo_done: {
    hi: 'पिछला {amount} {category} हटाया।',
    mr: 'मागचं {amount} {category} काढलं.',
    ta: 'கடைசி {amount} {category} நீக்கினேன்.',
  },
  undo_nothing: {
    hi: 'हटाने के लिए कुछ नहीं है।',
    mr: 'काढण्यासाठी काही नाही.',
    ta: 'நீக்க எதுவும் இல்லை.',
  },
  choose_amount: {
    hi: '{a} बोला या {b}?',
    mr: '{a} म्हणालात की {b}?',
    ta: '{a} சொன்னீங்களா, {b} சொன்னீங்களா?',
  },
  confirm_amount: {
    hi: '{amount} सही है? हाँ या ना?',
    mr: '{amount} बरोबर आहे का? हो की नाही?',
    ta: '{amount} சரியா? ஆமாம் அல்லது இல்லை?',
  },
  ask_amount: {
    hi: 'कितने का {category}?',
    mr: '{category} किती रुपयांचं?',
    ta: '{category} எவ்வளவு?',
  },
  ask_type: {
    hi: 'कमाई है या खर्चा?',
    mr: 'कमाई आहे की खर्च?',
    ta: 'வருமானமா, செலவா?',
  },
  no_speech: {
    hi: 'कुछ सुना नहीं, फिर से बोलिए।',
    mr: 'काही ऐकू आलं नाही, पुन्हा बोला.',
    ta: 'எதுவும் கேட்கவில்லை, மீண்டும் சொல்லுங்கள்.',
  },
  noisy: {
    hi: 'शोर ज़्यादा है। फ़ोन मुँह के पास लाकर बोलिए।',
    mr: 'आवाज खूप आहे. फोन तोंडाजवळ धरून बोला.',
    ta: 'சத்தம் அதிகம். போனை வாய் அருகே வைத்து பேசுங்கள்.',
  },
  unknown: {
    hi: 'समझ नहीं आया। ऐसे बोलिए: राइड 300, या CNG 200।',
    mr: 'समजलं नाही. असं बोला: राइड 300, किंवा CNG 200.',
    ta: 'புரியவில்லை. இப்படி சொல்லுங்கள்: ரைடு 300, அல்லது CNG 200.',
  },
  cancelled: {
    hi: 'ठीक है, नहीं लिखा।',
    mr: 'ठीक आहे, लिहिलं नाही.',
    ta: 'சரி, எழுதவில்லை.',
  },
  keypad_fallback: {
    hi: 'बटन से लिख दीजिए।',
    mr: 'बटण वापरून लिहा.',
    ta: 'பட்டனில் பதிவு செய்யுங்கள்.',
  },
  offline_saved: {
    hi: 'नेट नहीं है। नेट आने पर लिख दूँगी।',
    mr: 'नेट नाही. नेट आल्यावर लिहीन.',
    ta: 'இணையம் இல்லை. இணையம் வந்ததும் எழுதுவேன்.',
  },
  loan_ready: {
    hi: 'रिकॉर्ड बन गया। WhatsApp पे भेजूँ?',
    mr: 'रेकॉर्ड तयार झालं. WhatsApp वर पाठवू का?',
    ta: 'பதிவு தயார். WhatsApp-ல் அனுப்பட்டுமா?',
  },
  plate_price_saved: {
    hi: 'एक प्लेट {amount} रुपये, सेव किया।',
    mr: 'एक प्लेट {amount} रुपये, सेव केलं.',
    ta: 'ஒரு பிளேட் {amount} ரூபாய், சேமித்தேன்.',
  },
  ask_name: {
    hi: 'आपका नाम क्या है?',
    mr: 'तुमचं नाव काय?',
    ta: 'உங்கள் பெயர் என்ன?',
  },
  ask_role: {
    hi: 'आप ऑटो चलाते हैं या ठेला लगाते हैं?',
    mr: 'तुम्ही रिक्षा चालवता की गाडी लावता?',
    ta: 'நீங்கள் ஆட்டோ ஓட்டுகிறீர்களா, கடை வைத்திருக்கிறீர்களா?',
  },
  ask_plate_price: {
    hi: 'एक प्लेट कितने की बेचते हैं?',
    mr: 'एक प्लेट किती रुपयांना विकता?',
    ta: 'ஒரு பிளேட் எவ்வளவுக்கு விற்கிறீர்கள்?',
  },
  welcome: {
    hi: 'नमस्ते {name}! कमाई या खर्चा बोलिए।',
    mr: 'नमस्कार {name}! कमाई किंवा खर्च बोला.',
    ta: 'வணக்கம் {name}! வருமானம் அல்லது செலவு சொல்லுங்கள்.',
  },
  // Additions not in the spec table (same tone and length).
  share_ok: {
    hi: 'ठीक है, भेज रही हूँ।',
    mr: 'ठीक आहे, पाठवते.',
    ta: 'சரி, அனுப்புகிறேன்.',
  },
} satisfies Record<string, Record<BaseLang, string>>;

export type ReplyKey = keyof typeof TEMPLATES;

/** Templates with no variables; pre-warmed into the TTS cache on start. */
export const STATIC_KEYS: ReplyKey[] = (Object.keys(TEMPLATES) as ReplyKey[]).filter(
  (k) => !TEMPLATES[k].hi.includes('{'),
);

export function fill(template: string, vars: Record<string, string | number | undefined> = {}): string {
  return template
    .replace(/\{(\w+)\}/g, (_, k: string) => (vars[k] === undefined || vars[k] === null ? '' : String(vars[k])))
    .replace(/\s+([,.।?!])/g, '$1')
    .replace(/,\s*,/g, ',')
    .replace(/^\s*,\s*/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** Raw template text for a language (variables not filled). */
export function templateText(lang: Lang, key: ReplyKey): string {
  return isBase(lang) ? TEMPLATES[key][lang] : EXTRA_TEMPLATES[lang][key];
}

export function reply(lang: Lang, key: ReplyKey, vars?: Record<string, string | number | undefined>): string {
  return fill(templateText(lang, key), vars);
}

function pick<T>(base: Record<BaseLang, T> | undefined, extra: Record<ExtraLang, T> | undefined, lang: Lang): T | undefined {
  return isBase(lang) ? base?.[lang] : extra?.[lang];
}

// ---------- display maps ----------

const CATEGORY_NAMES: Record<string, Record<BaseLang, string>> = {
  ride: { hi: 'राइड', mr: 'राइड', ta: 'ரைடு' },
  sale: { hi: 'बिक्री', mr: 'विक्री', ta: 'விற்பனை' },
  cng: { hi: 'CNG', mr: 'CNG', ta: 'CNG' },
  petrol: { hi: 'पेट्रोल', mr: 'पेट्रोल', ta: 'பெட்ரோல்' },
  toll: { hi: 'टोल', mr: 'टोल', ta: 'டோல்' },
  parking: { hi: 'पार्किंग', mr: 'पार्किंग', ta: 'பார்க்கிங்' },
  rent: { hi: 'किराया', mr: 'भाडे', ta: 'வாடகை' },
  repair: { hi: 'रिपेयर', mr: 'दुरुस्ती', ta: 'ரிப்பேர்' },
  commission: { hi: 'कमीशन', mr: 'कमिशन', ta: 'கமிஷன்' },
  food: { hi: 'खाना', mr: 'जेवण', ta: 'சாப்பாடு' },
  stock: { hi: 'सामान', mr: 'सामान', ta: 'சரக்கு' },
  stock_out: { hi: 'खत्म', mr: 'संपले', ta: 'தீர்ந்தது' },
  other: { hi: '', mr: '', ta: '' },
};

const ITEM_NAMES: Record<string, Record<BaseLang, string>> = {
  aloo: { hi: 'आलू', mr: 'बटाटा', ta: 'உருளைக்கிழங்கு' },
  tel: { hi: 'तेल', mr: 'तेल', ta: 'எண்ணெய்' },
  pav: { hi: 'पाव', mr: 'पाव', ta: 'பாவ்' },
  besan: { hi: 'बेसन', mr: 'बेसन', ta: 'கடலை மாவு' },
  pyaz: { hi: 'प्याज', mr: 'कांदा', ta: 'வெங்காயம்' },
  gas: { hi: 'सिलेंडर', mr: 'सिलेंडर', ta: 'கேஸ்' },
  masala: { hi: 'मसाला', mr: 'मसाला', ta: 'மசாலா' },
};

const UNIT_NAMES: Record<string, Record<BaseLang, string>> = {
  plate: { hi: 'प्लेट', mr: 'प्लेट', ta: 'பிளேட்' },
  kg: { hi: 'किलो', mr: 'किलो', ta: 'கிலோ' },
  litre: { hi: 'लीटर', mr: 'लिटर', ta: 'லிட்டர்' },
  piece: { hi: 'पीस', mr: 'नग', ta: 'பீஸ்' },
};

const WEEKDAYS: Record<BaseLang, string[]> = {
  hi: ['रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'],
  mr: ['रविवार', 'सोमवार', 'मंगळवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'],
  ta: ['ஞாயிறு', 'திங்கள்', 'செவ்வாய்', 'புதன்', 'வியாழன்', 'வெள்ளி', 'சனி'],
};

const PERIOD_WORDS: Record<BaseLang, Record<Period, string>> = {
  hi: { today: 'आज', week: 'इस हफ्ते', month: 'इस महीने' },
  mr: { today: 'आज', week: 'या आठवड्यात', month: 'या महिन्यात' },
  ta: { today: 'இன்று', week: 'இந்த வாரம்', month: 'இந்த மாதம்' },
};

const STUFF: Record<BaseLang, string> = { hi: 'सामान', mr: 'सामान', ta: 'சரக்கு' };

export function categoryName(lang: Lang, category: string | null | undefined): string {
  if (!category) return '';
  return pick(CATEGORY_NAMES[category], EXTRA_CATEGORY_NAMES[category], lang) ?? category;
}

export function itemName(lang: Lang, item: string | null | undefined): string {
  if (!item) return pick(STUFF, EXTRA_STUFF, lang)!;
  return pick(ITEM_NAMES[item], EXTRA_ITEM_NAMES[item], lang) ?? item;
}

export function unitName(lang: Lang, unit: string | null | undefined): string {
  if (!unit) return '';
  return pick(UNIT_NAMES[unit], EXTRA_UNIT_NAMES[unit], lang) ?? unit;
}

export function weekdayName(lang: Lang, weekday: number): string {
  return pick(WEEKDAYS, EXTRA_WEEKDAYS, lang)![weekday];
}

export function periodWord(lang: Lang, period: Period): string {
  return pick(PERIOD_WORDS, EXTRA_PERIOD_WORDS, lang)![period];
}

export function formatQty(qty: number | null | undefined): string {
  if (qty === null || qty === undefined) return '';
  return Number.isInteger(qty) ? String(qty) : String(Math.round(qty * 10) / 10);
}
