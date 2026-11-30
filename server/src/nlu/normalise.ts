import { fold, tokenize } from './text';
import { MONEY_CONTEXT, unitOf } from './lexicon';
import { EXTRA_CURRENCY, addExtraNumbers } from './numbers.extra';
import type { Unit } from '../types';

// ---------------------------------------------------------------------------
// Number-word tables
// ---------------------------------------------------------------------------

type NumKind = 'unit' | 'mult' | 'plus';
interface NumWord {
  value: number;
  kind: NumKind;
  /** A following number word smaller than this may be added (e.g. "three hundred | twenty"). */
  open?: number;
  english?: boolean;
}

const NUM = new Map<string, NumWord>();

function add(words: string, w: NumWord): void {
  for (const raw of words.split('/')) {
    const key = fold(raw.trim());
    if (key && !NUM.has(key)) NUM.set(key, w);
  }
}

/** list[i] holds the "/"-separated spellings for the number i + 1. */
function addSeries(list: string[], extra: Partial<NumWord> = {}): void {
  list.forEach((words, i) => add(words, { value: i + 1, kind: 'unit', ...extra }));
}

// Hindi, Devanagari, 1–99
const HI_DEV = [
  'एक', 'दो', 'तीन', 'चार', 'पाँच/पांच', 'छह/छः/छे/छै', 'सात', 'आठ', 'नौ', 'दस',
  'ग्यारह', 'बारह', 'तेरह', 'चौदह', 'पंद्रह/पन्द्रह', 'सोलह', 'सत्रह', 'अठारह', 'उन्नीस', 'बीस',
  'इक्कीस', 'बाईस', 'तेईस', 'चौबीस', 'पच्चीस', 'छब्बीस', 'सत्ताईस', 'अट्ठाईस/अठाईस', 'उनतीस', 'तीस',
  'इकतीस/इकत्तीस', 'बत्तीस', 'तैंतीस/तेंतीस', 'चौंतीस', 'पैंतीस', 'छत्तीस', 'सैंतीस', 'अड़तीस', 'उनतालीस', 'चालीस',
  'इकतालीस', 'बयालीस', 'तैंतालीस', 'चवालीस/चौवालीस', 'पैंतालीस', 'छियालीस', 'सैंतालीस', 'अड़तालीस', 'उनचास', 'पचास',
  'इक्यावन', 'बावन', 'तिरपन/तिरेपन', 'चौवन/चौव्वन', 'पचपन', 'छप्पन', 'सत्तावन', 'अट्ठावन', 'उनसठ', 'साठ',
  'इकसठ', 'बासठ', 'तिरसठ/तिरेसठ', 'चौंसठ', 'पैंसठ', 'छियासठ', 'सड़सठ/सरसठ', 'अड़सठ', 'उनहत्तर', 'सत्तर',
  'इकहत्तर', 'बहत्तर', 'तिहत्तर', 'चौहत्तर', 'पचहत्तर', 'छिहत्तर', 'सतहत्तर', 'अठहत्तर', 'उन्यासी/उनासी', 'अस्सी',
  'इक्यासी', 'बयासी', 'तिरासी', 'चौरासी', 'पचासी', 'छियासी', 'सत्तासी', 'अट्ठासी', 'नवासी', 'नब्बे',
  'इक्यानवे', 'बानवे', 'तिरानवे', 'चौरानवे', 'पचानवे', 'छियानवे', 'सत्तानवे', 'अट्ठानवे', 'निन्यानवे',
];

// Hindi, common Roman spellings, 1–99
const HI_ROM = [
  'ek', 'do', 'teen/tin', 'char/chaar', 'paanch/panch/paach/panc', 'chhe/che/chhah/chah/chheh/chhey/chhai', 'saat/sat', 'aath/ath', 'nau', 'das/dus',
  'gyarah/gyara/gyaarah', 'barah/bara/baarah/baara', 'terah/tera', 'chaudah/chauda/chodah/choda', 'pandrah/pandra/pandhra', 'solah/sola', 'satrah/satra', 'atharah/athara/attharah', 'unnis/unees/unnees', 'bees/bis',
  'ikkis/ikkees', 'bais/baees/baais', 'teis/teyis/teees', 'chaubis/chaubees/chobis', 'pachis/pachchis/pacchis/pachees', 'chhabbis/chabbis/chhabbees', 'sattais/sattaees/sataees', 'atthais/athais/atthaees', 'untis/untees', 'tees/tis',
  'iktis/ikattis/iktees', 'battis/battees', 'taintis/tetis/taintees', 'chautis/chontis/chautees', 'paintis/pentis/paintees', 'chhattis/chattis/chhattees', 'saintis/sentis/saintees', 'adtis/artis/adtees', 'untalis/untaalis', 'chalis/chaalis/chaalees',
  'iktalis/iktaalis', 'bayalis/byalis/bayaalis', 'taintalis/tetalis', 'chavalis/chauwalis/chawalis', 'paintalis/pentalis', 'chhiyalis/chiyalis', 'saintalis/sentalis', 'adtalis/artalis', 'unchas/unchaas', 'pachas/pachaas',
  'ikyavan/ikyawan/ikkyavan', 'baavan/bavan/bawan', 'tirpan/tirepan', 'chauvan/chauwan/chovan', 'pachpan', 'chhappan/chappan', 'sattavan/sattawan', 'atthavan/atthawan/athawan', 'unsath/unsaath', 'saath/sath',
  'iksath/iksaath', 'baasath/basath', 'tirsath/tresath', 'chausath/chaunsath', 'painsath/pensath', 'chhiyasath/chiyasath', 'sadsath/sarsath', 'adsath/arsath', 'unhattar', 'sattar',
  'ikhattar/ikahattar', 'bahattar', 'tihattar', 'chauhattar', 'pachhattar/pachattar', 'chhihattar/chihattar', 'sathattar/satattar', 'athhattar/athattar', 'unyasi/unasi', 'assi/assee',
  'ikyasi', 'bayasi/byasi', 'tirasi', 'chaurasi', 'pachasi', 'chhiyasi/chiyasi', 'sattasi', 'atthasi', 'navasi/nawasi', 'nabbe',
  'ikyanave/ikyanve', 'baanve/banve', 'tiranve/tiranave', 'chauranve', 'pachanve', 'chhiyanve', 'sattanve', 'atthanve', 'ninyanve/ninyanave',
];

// Marathi, Devanagari, 1–99
const MR_DEV = [
  'एक', 'दोन', 'तीन', 'चार', 'पाच', 'सहा', 'सात', 'आठ', 'नऊ', 'दहा',
  'अकरा', 'बारा', 'तेरा', 'चौदा', 'पंधरा', 'सोळा', 'सतरा', 'अठरा', 'एकोणीस', 'वीस',
  'एकवीस', 'बावीस', 'तेवीस', 'चोवीस', 'पंचवीस', 'सव्वीस', 'सत्तावीस', 'अठ्ठावीस', 'एकोणतीस', 'तीस',
  'एकतीस', 'बत्तीस', 'तेहतीस', 'चौतीस', 'पस्तीस', 'छत्तीस', 'सदतीस', 'अडतीस', 'एकोणचाळीस', 'चाळीस',
  'एक्केचाळीस', 'बेचाळीस', 'त्रेचाळीस', 'चव्वेचाळीस', 'पंचेचाळीस', 'सेहेचाळीस', 'सत्तेचाळीस', 'अठ्ठेचाळीस', 'एकोणपन्नास', 'पन्नास',
  'एक्कावन्न', 'बावन्न', 'त्रेपन्न', 'चोपन्न', 'पंचावन्न', 'छप्पन्न', 'सत्तावन्न', 'अठ्ठावन्न', 'एकोणसाठ', 'साठ',
  'एकसष्ठ', 'बासष्ठ', 'त्रेसष्ठ', 'चौसष्ठ', 'पासष्ठ', 'सहासष्ठ', 'सदुसष्ठ', 'अडुसष्ठ', 'एकोणसत्तर', 'सत्तर',
  'एक्काहत्तर', 'बाहत्तर', 'त्र्याहत्तर', 'चौऱ्याहत्तर', 'पंच्याहत्तर', 'शहात्तर', 'सत्याहत्तर', 'अठ्ठ्याहत्तर', 'एकोणऐंशी', 'ऐंशी',
  'एक्क्याऐंशी', 'ब्याऐंशी', 'त्र्याऐंशी', 'चौऱ्याऐंशी', 'पंच्याऐंशी', 'शहाऐंशी', 'सत्त्याऐंशी', 'अठ्ठ्याऐंशी', 'एकोणनव्वद', 'नव्वद',
  'एक्क्याण्णव', 'ब्याण्णव', 'त्र्याण्णव', 'चौऱ्याण्णव', 'पंच्याण्णव', 'शहाण्णव', 'सत्त्याण्णव', 'अठ्ठ्याण्णव', 'नव्व्याण्णव',
];

// Marathi, a few common Roman spellings
const MR_ROM: Record<number, string> = {
  2: 'don', 5: 'pach', 6: 'saha', 10: 'daha', 11: 'akra', 12: 'bara', 15: 'pandhra', 20: 'vees/vis', 25: 'panchvis',
  40: 'chalis', 50: 'pannas', 60: 'saath', 70: 'sattar', 80: 'ainshi', 90: 'navvad',
};

const EN_ONES = [
  'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen',
];
const EN_TENS: Record<number, string> = {
  20: 'twenty', 30: 'thirty', 40: 'forty/fourty', 50: 'fifty', 60: 'sixty', 70: 'seventy', 80: 'eighty', 90: 'ninety',
};

// Tamil
const TA_UNITS: Record<number, string[]> = {
  1: ['ஒன்று', 'ஒண்ணு', 'ஒரு'],
  2: ['இரண்டு', 'ரெண்டு'],
  3: ['மூன்று', 'மூணு'],
  4: ['நான்கு', 'நாலு'],
  5: ['ஐந்து', 'அஞ்சு'],
  6: ['ஆறு'],
  7: ['ஏழு'],
  8: ['எட்டு'],
  9: ['ஒன்பது'],
};
const TA_TEENS: Record<number, string[]> = {
  10: ['பத்து'],
  11: ['பதினொன்று', 'பதினொரு'],
  12: ['பன்னிரண்டு', 'பன்னெண்டு'],
  13: ['பதின்மூன்று', 'பதிமூணு'],
  14: ['பதினான்கு', 'பதினாலு'],
  15: ['பதினைந்து', 'பதினஞ்சு'],
  16: ['பதினாறு'],
  17: ['பதினேழு'],
  18: ['பதினெட்டு'],
  19: ['பத்தொன்பது'],
};
// [standalone, combining stem (ends in virama)]
const TA_TENS: Record<number, [string, string]> = {
  20: ['இருபது', 'இருபத்'],
  30: ['முப்பது', 'முப்பத்'],
  40: ['நாற்பது', 'நாற்பத்'],
  50: ['ஐம்பது', 'ஐம்பத்'],
  60: ['அறுபது', 'அறுபத்'],
  70: ['எழுபது', 'எழுபத்'],
  80: ['எண்பது', 'எண்பத்'],
  90: ['தொண்ணூறு', 'தொண்ணூற்'],
};
const TA_HUNDREDS: Record<number, [string[], string[]]> = {
  100: [['நூறு'], ['நூற்'] ],
  200: [['இருநூறு'], ['இருநூற்']],
  300: [['முன்னூறு', 'முந்நூறு'], ['முன்னூற்', 'முந்நூற்']],
  400: [['நானூறு', 'நாநூறு'], ['நானூற்', 'நாநூற்']],
  500: [['ஐநூறு', 'ஐந்நூறு', 'அஞ்சூறு'], ['ஐநூற்', 'ஐந்நூற்']],
  600: [['அறுநூறு'], ['அறுநூற்']],
  700: [['எழுநூறு'], ['எழுநூற்']],
  800: [['எண்ணூறு'], ['எண்ணூற்']],
  900: [['தொள்ளாயிரம்'], ['தொள்ளாயிரத்']],
};
const TA_VOWEL_SIGN: Record<string, string> = {
  அ: '', ஆ: 'ா', இ: 'ி', ஈ: 'ீ', உ: 'ு', ஊ: 'ூ', எ: 'ெ', ஏ: 'ே', ஐ: 'ை', ஒ: 'ொ', ஓ: 'ோ',
};

/** Join a Tamil combining stem (ending in consonant + virama) with the next number word, applying sandhi. */
function taJoin(stem: string, next: string): string[] {
  const sign = TA_VOWEL_SIGN[next[0]];
  const consonant = stem.slice(-2, -1);
  if (sign !== undefined) return [stem + consonant + sign + next.slice(1)];
  return [`${stem}து${next}`, `${stem}தி${next}`];
}

function buildTamil(): void {
  const upTo99: Array<{ word: string; value: number; open?: number }> = [];
  for (const [v, words] of Object.entries(TA_UNITS)) for (const w of words) upTo99.push({ word: w, value: +v });
  for (const [v, words] of Object.entries(TA_TEENS)) for (const w of words) upTo99.push({ word: w, value: +v });
  for (const [v, [standalone, stem]] of Object.entries(TA_TENS)) {
    const tens = +v;
    upTo99.push({ word: standalone, value: tens });
    upTo99.push({ word: `${stem}து`, value: tens, open: 10 });
    upTo99.push({ word: `${stem}தி`, value: tens, open: 10 });
    for (const [u, words] of Object.entries(TA_UNITS)) {
      for (const w of words) for (const j of taJoin(stem, w)) upTo99.push({ word: j, value: tens + +u });
    }
  }
  for (const n of upTo99) add(n.word, { value: n.value, kind: 'unit', open: n.open });

  for (const [v, [standalones, stems]] of Object.entries(TA_HUNDREDS)) {
    const h = +v;
    for (const s of standalones) add(s, { value: h, kind: 'unit' });
    for (const stem of stems) {
      add(`${stem}று`, { value: h, kind: 'unit', open: 100 });
      add(`${stem}றி`, { value: h, kind: 'unit', open: 100 });
      add(`${stem}து`, { value: h, kind: 'unit', open: 100 });
      for (const n of upTo99) for (const j of taJoin(stem, n.word)) add(j, { value: h + n.value, kind: 'unit', open: n.open });
    }
    // Colloquial "நூத்தி" style
    for (const s of standalones) {
      const colloquial = s.replace(/று$/, 'த்தி');
      if (colloquial !== s) add(colloquial, { value: h, kind: 'unit', open: 100 });
    }
  }

  add('ஆயிரம்', { value: 1000, kind: 'mult' });
  add('ஆயிரத்து/ஆயிரத்தி', { value: 1000, kind: 'mult' });
  const thousandsBase: Array<{ word: string; value: number }> = [];
  for (const [v, words] of Object.entries(TA_UNITS)) for (const w of words) thousandsBase.push({ word: w, value: +v });
  thousandsBase.push({ word: 'பத்து', value: 10 });
  for (const { word, value } of thousandsBase) {
    if (!word.endsWith('ு')) continue;
    const stem = word.slice(0, -1);
    add(`${stem}ாயிரம்`, { value: value * 1000, kind: 'unit', open: 1000 });
    add(`${stem}ாயிரத்து/${stem}ாயிரத்தி`, { value: value * 1000, kind: 'unit', open: 1000 });
  }
  add('லட்சம்/லட்ச', { value: 100000, kind: 'mult' });
}

function buildTables(): void {
  addSeries(HI_DEV);
  addSeries(HI_ROM);
  addSeries(MR_DEV);
  for (const [v, w] of Object.entries(MR_ROM)) add(w, { value: +v, kind: 'unit' });
  addSeries(EN_ONES, { english: true });
  for (const [v, w] of Object.entries(EN_TENS)) add(w, { value: +v, kind: 'unit', open: 10, english: true });
  add('zero/शून्य/sunya', { value: 0, kind: 'unit' });

  // Multipliers
  add('sau/सौ/hundred/शे', { value: 100, kind: 'mult' });
  add('hazaar/hazar/hajar/hajaar/हज़ार/हजार/thousand', { value: 1000, kind: 'mult' });
  add('lakh/lac/lakhs/लाख', { value: 100000, kind: 'mult' });
  add('शंभर/shambhar/nooru', { value: 100, kind: 'unit', open: 100 });

  // Fractions
  add('dedh/derh/डेढ़/डेढ/दीड/deed', { value: 1.5, kind: 'unit' });
  add('dhai/dhaai/adhai/ढाई/अढ़ाई/अडीच/adich', { value: 2.5, kind: 'unit' });
  add('saade/sade/saadhe/साढ़े/साढे/साडे', { value: 0.5, kind: 'plus' });
  add('sava/sawa/सवा/सव्वा', { value: 0.25, kind: 'plus' });
  add('paune/pone/पौने/पावणे', { value: -0.25, kind: 'plus' });

  // Joined hundreds: तीनशे, दोनसौ, दीडशे
  const joinable: Array<[string, number]> = [];
  HI_DEV.slice(0, 9).forEach((w, i) => w.split('/').forEach((s) => joinable.push([s, i + 1])));
  MR_DEV.slice(0, 19).forEach((w, i) => joinable.push([w, i + 1]));
  joinable.push(['दीड', 1.5], ['अडीच', 2.5], ['डेढ़', 1.5], ['ढाई', 2.5]);
  for (const [w, v] of joinable) {
    add(`${w}शे`, { value: v * 100, kind: 'unit', open: 100 });
    add(`${w}सौ`, { value: v * 100, kind: 'unit', open: 100 });
  }

  buildTamil();
  addExtraNumbers(add);
}

buildTables();

// ---------------------------------------------------------------------------
// Normaliser
// ---------------------------------------------------------------------------

const CURRENCY = new Set(
  ['₹', 'rs', 'rupees', 'rupee', 'rupaye', 'rupaiye', 'rupay', 'rupya', 'rupiya', 'rupaya', 'रुपये', 'रुपए', 'रुपया', 'रूपये', 'रुपयांचं', 'रुपयांना', 'ரூபாய்', 'inr', ...EXTRA_CURRENCY].map(fold),
);

export interface NumberSpan {
  value: number;
  /** Token index range [start, end) in Normalised.tokens. */
  start: number;
  end: number;
  unit?: Unit;
  /** True when the number came from spoken words rather than digits. */
  fromWords: boolean;
  /** True when a currency word was right next to it. */
  money: boolean;
}

export interface Normalised {
  /** Folded text with number words replaced by digits and currency words removed. */
  text: string;
  /** Tokens of the folded text with currency words removed (number words still as words). */
  tokens: string[];
  numbers: NumberSpan[];
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}

export function normalise(input: string): Normalised {
  const raw = tokenize(fold(input.trim().replace(/\s+/g, ' ')));
  const tokens: string[] = [];
  const currencyBefore = new Set<number>();
  for (const t of raw) {
    if (CURRENCY.has(t)) currencyBefore.add(tokens.length);
    else tokens.push(t);
  }

  const numbers: NumberSpan[] = [];
  let i = 0;
  while (i < tokens.length) {
    const span = readNumber(tokens, i);
    if (!span) {
      i++;
      continue;
    }
    const money = currencyBefore.has(span.start) || currencyBefore.has(span.end);
    const unit = unitOf(tokens[span.end]);
    numbers.push({ ...span, value: round(span.value), money, unit });
    i = span.end;
  }

  // English "three twenty" → 320, only next to a money word.
  for (let k = 0; k + 1 < numbers.length; k++) {
    const a = numbers[k];
    const b = numbers[k + 1];
    if (a.end !== b.start || !a.fromWords || !b.fromWords) continue;
    if (!isEnglishSpan(tokens, a) || !isEnglishSpan(tokens, b)) continue;
    if (!(a.value >= 1 && a.value <= 9 && b.value >= 10 && b.value <= 99)) continue;
    const ctxBefore = tokens[a.start - 1];
    const ctxAfter = tokens[b.end];
    const moneyCtx =
      a.money || b.money || (ctxBefore && MONEY_CONTEXT.has(ctxBefore)) || (ctxAfter && MONEY_CONTEXT.has(ctxAfter));
    if (!moneyCtx) continue;
    numbers.splice(k, 2, { ...a, value: a.value * 100 + b.value, end: b.end, unit: b.unit, money: true });
  }

  const out: string[] = [];
  let j = 0;
  for (const n of numbers) {
    while (j < n.start) out.push(tokens[j++]);
    out.push(String(n.value));
    j = n.end;
  }
  while (j < tokens.length) out.push(tokens[j++]);

  return { text: out.join(' '), tokens, numbers };
}

function isEnglishSpan(tokens: string[], n: NumberSpan): boolean {
  for (let k = n.start; k < n.end; k++) if (!NUM.get(tokens[k])?.english) return false;
  return true;
}

function asNumber(tok: string): number | null {
  if (/^\d+(\.\d+)?$/.test(tok)) return parseFloat(tok);
  return null;
}

/** Greedily read one number starting at tokens[i]. */
function readNumber(tokens: string[], i: number): Omit<NumberSpan, 'unit' | 'money'> | null {
  let total = 0;
  let current = 0;
  let open = 0; // next unit must be smaller than this to be added
  let started = false;
  let plus = 0;
  let fromWords = false;
  let k = i;

  for (; k < tokens.length; k++) {
    const tok = tokens[k];
    const digit = asNumber(tok);
    const w: NumWord | undefined = digit !== null ? { value: digit, kind: 'unit' } : NUM.get(tok);
    if (!w) break;

    if (w.kind === 'plus') {
      if (plus || (started && open === 0)) break;
      plus = w.value;
      fromWords = true;
      continue;
    }

    if (w.kind === 'mult') {
      if (plus && !started) break; // "saade sau" is not a number we handle
      if (!started) current = 1;
      if (w.value >= 1000) {
        total += (current || 1) * w.value;
        current = 0;
      } else {
        if (current >= w.value) break;
        current = (current || 1) * w.value;
      }
      open = w.value;
      started = true;
      fromWords = true;
      continue;
    }

    // unit
    const value = w.value + (plus ? plus : 0);
    if (!started) {
      current = value;
      started = true;
    } else if (open > value && !plus) {
      current += value;
    } else if (plus && open > 0) {
      current += value;
    } else {
      break;
    }
    plus = 0;
    open = w.open ?? 0;
    if (digit === null) fromWords = true;
    // Digits never chain to a following digit token ("250 350" are two numbers).
    if (digit !== null) open = 0;
  }

  if (!started) return null;
  return { value: total + current, start: i, end: k, fromWords };
}

/** Bare amounts: numbers that are not attached to a unit. */
export function amountsOf(n: Normalised): NumberSpan[] {
  return n.numbers.filter((x) => !x.unit);
}

/** Convenience: first bare amount as an integer, if any. */
export function firstAmount(text: string): number | undefined {
  const a = amountsOf(normalise(text));
  return a.length ? Math.round(a[0].value) : undefined;
}
