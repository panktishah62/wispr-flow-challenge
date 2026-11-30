import { findPhrase, fold, tokenize } from './text';
import {
  EXTRA_AGENT_MARKERS,
  EXTRA_CATEGORY_WORDS,
  EXTRA_GAS_WORDS,
  EXTRA_GIVE_WORDS,
  EXTRA_ITEM_WORDS,
  EXTRA_KEYWORDS,
  EXTRA_PLATFORM_WORDS,
  EXTRA_UNIT_WORDS,
} from './lexicon.extra';
import type { Unit } from '../types';

// NOTE: Marathi and Tamil keywords should be reviewed by a native speaker before the demo.
// Keywords for the other Sarvam languages live in lexicon.extra.ts.

type Phrases = string[][];

function phrases(list: string[]): Phrases {
  return list.map((p) => tokenize(fold(p))).filter((t) => t.length > 0);
}

function group<K extends string>(map: Record<K, string[]>, extra: Record<string, string[]> = {}): Record<K, Phrases> {
  const out = {} as Record<K, Phrases>;
  for (const key of Object.keys(map) as K[]) out[key] = phrases([...map[key], ...(extra[key] ?? [])]);
  return out;
}

/** "Gave" verbs: an expense when the user paid, income when someone else ("X ne") gave. */
export const GIVE_WORDS = new Set(['दिया', 'diya', 'दिए', 'diye', 'दिये', 'दिले', ...EXTRA_GIVE_WORDS].map(fold));
export const AGENT_MARKERS = new Set(['ne', 'ने', ...EXTRA_AGENT_MARKERS].map(fold));

export const KEYWORDS = group({
  income: [
    'सवारी', 'भाड़ा', 'भाडा', 'bhada', 'bhaada', 'kamai', 'kamaai', 'कमाई', 'मिला', 'mila', 'mile', 'मिले', 'kamaya', 'कमाया',
    'भाडं', 'मिळाले', 'मिळाला',
    'சவாரி', 'வருமானம்', 'கிடைச்சது', 'கிடைத்தது',
    'ride', 'trip', 'fare', 'earned', 'income', 'savari', 'sawari', 'सवारी', 'राइड', 'ரைடு', 'ரைட்',
  ],
  expense: [
    'खर्चा', 'खर्च', 'kharcha', 'kharch', 'दिया', 'diya', 'दिए', 'diye', 'भरा', 'bhara', 'bharaya', 'भरवाया', 'डाला', 'dala', 'dalwaya', 'डलवाया',
    'दिले', 'भरले', 'टाकले',
    'செலவு', 'கொடுத்தேன்', 'போட்டேன்',
    'spent', 'paid', 'expense', 'kharche',
  ],
  sale: ['बिके', 'बिकी', 'biki', 'bike', 'गए', 'गये', 'gaye', 'gaye hain', 'बेचे', 'beche', 'becha', 'विकल्या', 'विकले', 'गेल्या', 'விற்றது', 'போச்சு', 'sold', 'sale'],
  stock_out: ['ख़त्म', 'खत्म', 'khatam', 'khatm', 'खतम', 'संपले', 'संपला', 'संपली', 'தீர்ந்தது', 'முடிஞ்சது', 'finished', 'over', 'out of stock'],
  purchase: ['लिया', 'liya', 'li', 'ली', 'खरीदा', 'kharida', 'kharide', 'खरीदे', 'लाया', 'laya', 'लाए', 'घेतले', 'घेतला', 'आणले', 'வாங்கினேன்', 'வாங்கினது', 'bought', 'purchased'],
  summary: [
    'कितना बचा', 'kitna bacha', 'kitne bache', 'कितने बचे', 'बचा', 'bacha', 'हिसाब', 'hisaab', 'hisab', 'मुनाफ़ा', 'मुनाफा', 'munafa', 'kitna kamaya', 'कितना कमाया',
    'किती उरले', 'उरले', 'हिशोब', 'हिशेब', 'नफा',
    'எவ்வளவு மிச்சம்', 'மிச்சம்', 'கணக்கு', 'லாபம்',
    'profit', 'total', 'summary', 'balance',
  ],
  stock_plan: [
    'कल क्या लाऊँ', 'kal kya laun', 'kal kya lau', 'kya laun', 'kya lana', 'kal kya lana', 'क्या लाना', 'क्या लाऊँ', 'क्या लाऊं', 'kal ke liye kya',
    'उद्या काय आणू', 'काय आणू', 'काय आणायचं',
    'நாளைக்கு என்ன வாங்கணும்', 'என்ன வாங்கணும்', 'என்ன வாங்கனும்',
    'what to buy tomorrow', 'what should i buy', 'stock plan', 'shopping list',
  ],
  undo: [
    'गलत', 'galat', 'पिछला हटाओ', 'हटाओ', 'hatao', 'hata do', 'हटा दो', 'कैंसल', 'cancel', 'mita do', 'मिटा दो',
    'चूक', 'मागचं काढ', 'काढ', 'काढा', 'रद्द',
    'தப்பு', 'கடைசியை நீக்கு', 'நீக்கு',
    'wrong', 'undo', 'delete', 'remove',
  ],
  loan_report: ['लोन', 'loan', 'रिकॉर्ड', 'record', 'report', 'रिपोर्ट', 'कर्ज', 'karz', 'karj', 'रेकॉर्ड', 'கடன்', 'லோன்', 'ரெக்கார்டு', 'statement'],
  plate_price: ['प्लेट का रेट', 'plate ka rate', 'plate ka daam', 'plate price', 'price per plate', 'rate per plate', 'प्लेट की कीमत', 'प्लेटचा दर', 'ஒரு பிளேட் விலை'],
  plate_price_marker: ['का', 'की', 'ka', 'ki', 'ke', 'ला', 'la', 'rate', 'रेट', 'price', 'daam', 'दाम', 'விலை', 'க்கு'],
  yes: ['हाँ', 'हां', 'haan', 'han', 'ha', 'हा', 'जी', 'ji', 'सही', 'sahi', 'ठीक', 'theek', 'thik', 'हो', 'होय', 'बरोबर', 'ஆமாம்', 'ஆமா', 'சரி', 'yes', 'ok', 'okay', 'correct', 'right', 'haa'],
  no: ['नहीं', 'नही', 'nahi', 'nahin', 'ना', 'na', 'गलत', 'galat', 'नाही', 'नको', 'இல்லை', 'வேண்டாம்', 'no', 'nope', 'cancel'],
  choose_first: ['पहला', 'pehla', 'pahla', 'पहले वाला', 'pehle wala', 'पहिला', 'pahila', 'முதல்', 'முதலாவது', 'first'],
  choose_second: ['दूसरा', 'doosra', 'dusra', 'दूसरे वाला', 'doosre wala', 'दुसरा', 'இரண்டாவது', 'ரெண்டாவது', 'second'],
  upi: ['यूपीआई', 'ऑनलाइन', 'gpay', 'g pay', 'google pay', 'phonepe', 'phone pe', 'paytm', 'upi', 'online', 'qr', 'யுபிஐ', 'ஆன்லைன்'],
  cash: ['नकद', 'कैश', 'cash', 'nakad', 'रोख', 'कॅश', 'ரொக்கம்', 'கேஷ்'],
  today: ['आज', 'aaj', 'aj', 'இன்று', 'இன்னைக்கு', 'today'],
  week: ['हफ्ते', 'हफ़्ते', 'हफ्ता', 'hafte', 'hafta', 'saptah', 'आठवडा', 'आठवड्यात', 'आठवड्याचा', 'வாரம்', 'week', 'weekly'],
  month: ['महीने', 'महीना', 'mahine', 'mahina', 'महिना', 'महिन्यात', 'महिन्याचा', 'மாசம்', 'மாதம்', 'month', 'monthly'],
  driver_role: ['ऑटो', 'auto', 'रिक्शा', 'रिक्षा', 'riksha', 'rickshaw', 'ஆட்டோ', 'driver', 'ड्राइवर', 'चालक', 'ola', 'uber', 'gaadi chalata', 'taxi', 'cab'],
  vendor_role: ['ठेला', 'thela', 'ठेले', 'गाडी लावतो', 'stall', 'vendor', 'கடை', 'dukaan', 'दुकान', 'thelewala', 'stall wala', 'वडापाव', 'vada pav', 'pav bhaji', 'चाट', 'chaat', 'टपरी'],
}, EXTRA_KEYWORDS);

export const CATEGORY_WORDS = group({
  cng: ['सीएनजी', 'cng', 'சிஎன்ஜி', 'c n g'],
  petrol: ['पेट्रोल', 'डीज़ल', 'डीजल', 'डिझेल', 'பெட்ரோல்', 'டீசல்', 'petrol', 'diesel', 'fuel'],
  toll: ['टोल', 'டோல்', 'toll'],
  parking: ['पार्किंग', 'பார்க்கிங்', 'parking'],
  rent: ['किराया', 'kiraya', 'kiraaya', 'रेंट', 'रिक्षा भाडे', 'வாடகை', 'rent'],
  repair: ['मरम्मत', 'रिपेयर', 'पंक्चर', 'दुरुस्ती', 'ரிப்பேர்', 'பஞ்சர்', 'repair', 'puncture', 'service', 'servicing', 'mechanic'],
  commission: ['कमीशन', 'कमिशन', 'கமிஷன்', 'commission'],
  food: ['खाना', 'चाय', 'जेवण', 'चहा', 'சாப்பாடு', 'டீ', 'food', 'chai', 'tea', 'khana', 'nashta', 'नाश्ता', 'lunch', 'dinner'],
}, EXTRA_CATEGORY_WORDS);

/** Ambiguous: "gas" is CNG for a driver but a cylinder for a vendor. */
export const GAS_WORDS = phrases(['गैस', 'gas', 'गॅस', 'கேஸ்', ...EXTRA_GAS_WORDS]);

export const PLATFORM_WORDS = group({
  uber: ['uber', 'ऊबर', 'उबर', 'ஊபர்'],
  ola: ['ola', 'ओला', 'ஓலா'],
  rapido: ['rapido', 'रैपिडो', 'रॅपिडो', 'ரேபிடோ'],
  nammayatri: ['namma yatri', 'nammayatri', 'நம்ம யாத்ரி'],
}, EXTRA_PLATFORM_WORDS);

export const ITEM_WORDS = group({
  aloo: ['आलू', 'aloo', 'alu', 'aalu', 'potato', 'बटाटा', 'बटाटे', 'batata', 'உருளைக்கிழங்கு', 'உருளை'],
  tel: ['तेल', 'tel', 'oil', 'எண்ணெய்'],
  pav: ['पाव', 'pav', 'pao', 'paav', 'bread', 'பாவ்', 'बन', 'bun'],
  besan: ['बेसन', 'besan', 'gram flour', 'கடலை மாவு'],
  pyaz: ['प्याज़', 'प्याज', 'pyaz', 'pyaaz', 'pyaj', 'onion', 'कांदा', 'कांदे', 'kanda', 'வெங்காயம்'],
  gas: ['सिलेंडर', 'सिलिंडर', 'cylinder', 'सिलेंडर गैस'],
  masala: ['मसाला', 'masala', 'மசாலா'],
}, EXTRA_ITEM_WORDS);

export const UNIT_WORDS: Record<Unit, string[]> = {
  plate: ['प्लेट', 'plate', 'plates', 'பிளேட்', 'ப்ளேட்'],
  kg: ['किलो', 'kilo', 'kilos', 'kg', 'kgs', 'கிலோ'],
  litre: ['लीटर', 'लिटर', 'litre', 'liter', 'litres', 'liters', 'ltr', 'லிட்டர்'],
  piece: ['पीस', 'piece', 'pieces', 'pcs', 'pc', 'नग', 'पीस', 'பீஸ்', 'नग'],
};

const UNIT_LOOKUP = new Map<string, Unit>();
for (const [unit, words] of Object.entries(UNIT_WORDS) as [Unit, string[]][]) {
  for (const w of [...words, ...(EXTRA_UNIT_WORDS[unit] ?? [])]) UNIT_LOOKUP.set(fold(w), unit);
}

export function unitOf(token: string | undefined): Unit | undefined {
  if (!token) return undefined;
  const direct = UNIT_LOOKUP.get(token);
  if (direct) return direct;
  // Tamil/Marathi suffixes: கிலோவுக்கு, किलोला
  for (const [w, unit] of UNIT_LOOKUP) if (w.length >= 3 && !/^[a-z]+$/.test(w) && token.startsWith(w)) return unit;
  return undefined;
}

export type KeywordGroup = keyof typeof KEYWORDS;

export function hasGroup(tokens: string[], g: KeywordGroup): boolean {
  return KEYWORDS[g].some((p) => findPhrase(tokens, p) >= 0);
}

/** First key in the map whose phrases appear in tokens (earliest position wins). */
export function findKey<K extends string>(tokens: string[], map: Record<K, Phrases>): K | undefined {
  let best: { key: K; pos: number } | undefined;
  for (const key of Object.keys(map) as K[]) {
    for (const p of map[key]) {
      const pos = findPhrase(tokens, p);
      if (pos >= 0 && (!best || pos < best.pos)) best = { key, pos };
    }
  }
  return best?.key;
}

export function hasAny(tokens: string[], list: Phrases): boolean {
  return list.some((p) => findPhrase(tokens, p) >= 0);
}

/** Words that signal money for the English "three twenty" = 320 rule. */
export const MONEY_CONTEXT = new Set(
  ['ride', 'fare', 'trip', 'cng', 'petrol', 'diesel', 'toll', 'parking', 'paid', 'spent', 'earned', 'cash', 'upi', 'rent', 'rupees', 'rupee', 'rs', '₹', 'for', 'uber', 'ola', 'rapido'].map(fold),
);
