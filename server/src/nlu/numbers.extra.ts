// Number and currency words for bn, gu, kn, ml, od, pa, te. Sarvam STT returns digits, so these mostly
// matter for the browser speech fallback and typed text. Covers 1–19, the tens, hundreds, thousand and lakh;
// "tens + unit" chains additively (ఇరవై ఐదు = 25), plus common joined hundreds.

type Kind = 'unit' | 'mult';
export type AddNum = (words: string, w: { value: number; kind: Kind; open?: number }) => void;

/** list[i] holds the "/"-separated spellings for i + 1 (1–19). */
type Ones = string[];
/** Tens 20…90 in order. */
type Tens = string[];

interface LangNumbers {
  ones: Ones;
  tens: Tens;
  /** Multiplier words ("তিন শো"); on their own they mean one hundred. */
  hundredMult: string;
  /** Standalone "one hundred" that can be followed by a smaller number. */
  hundredUnit?: string;
  /** Joined hundreds 200…900, in order ("/"-separated spellings). */
  joinedHundreds?: string[];
  thousandMult: string;
  thousandUnit?: string;
  lakh: string;
}

const LANG_NUMBERS: Record<string, LangNumbers> = {
  bn: {
    ones: [
      'এক', 'দুই/দু', 'তিন', 'চার', 'পাঁচ', 'ছয়/ছ', 'সাত', 'আট', 'নয়', 'দশ',
      'এগারো', 'বারো', 'তেরো', 'চোদ্দ/চৌদ্দ', 'পনেরো', 'ষোলো', 'সতেরো', 'আঠারো', 'উনিশ',
    ],
    tens: ['কুড়ি/বিশ', 'তিরিশ/ত্রিশ', 'চল্লিশ', 'পঞ্চাশ', 'ষাট', 'সত্তর', 'আশি', 'নব্বই'],
    hundredMult: 'শো/শ',
    hundredUnit: 'একশো/একশ',
    joinedHundreds: ['দুশো/দুশ', 'তিনশো/তিনশ', 'চারশো/চারশ', 'পাঁচশো/পাঁচশ', 'ছশো/ছশ', 'সাতশো/সাতশ', 'আটশো/আটশ', 'নশো/নশ'],
    thousandMult: 'হাজার',
    lakh: 'লাখ/লক্ষ',
  },
  gu: {
    ones: [
      'એક', 'બે', 'ત્રણ', 'ચાર', 'પાંચ', 'છ', 'સાત', 'આઠ', 'નવ', 'દસ',
      'અગિયાર', 'બાર', 'તેર', 'ચૌદ', 'પંદર', 'સોળ', 'સત્તર', 'અઢાર', 'ઓગણીસ',
    ],
    tens: ['વીસ', 'ત્રીસ', 'ચાલીસ', 'પચાસ', 'સાઠ', 'સિત્તેર', 'એંસી', 'નેવું'],
    hundredMult: 'સો',
    joinedHundreds: ['બસો', 'ત્રણસો', 'ચારસો', 'પાંચસો', 'છસો', 'સાતસો', 'આઠસો', 'નવસો'],
    thousandMult: 'હજાર',
    lakh: 'લાખ',
  },
  kn: {
    ones: [
      'ಒಂದು', 'ಎರಡು', 'ಮೂರು', 'ನಾಲ್ಕು', 'ಐದು', 'ಆರು', 'ಏಳು', 'ಎಂಟು', 'ಒಂಬತ್ತು', 'ಹತ್ತು',
      'ಹನ್ನೊಂದು', 'ಹನ್ನೆರಡು', 'ಹದಿಮೂರು', 'ಹದಿನಾಲ್ಕು', 'ಹದಿನೈದು', 'ಹದಿನಾರು', 'ಹದಿನೇಳು', 'ಹದಿನೆಂಟು', 'ಹತ್ತೊಂಬತ್ತು',
    ],
    tens: ['ಇಪ್ಪತ್ತು', 'ಮೂವತ್ತು', 'ನಲವತ್ತು', 'ಐವತ್ತು', 'ಅರವತ್ತು', 'ಎಪ್ಪತ್ತು', 'ಎಂಬತ್ತು', 'ತೊಂಬತ್ತು'],
    hundredMult: 'ನೂರು/ನೂರ',
    joinedHundreds: ['ಇನ್ನೂರು/ಇನ್ನೂರ', 'ಮುನ್ನೂರು/ಮುನ್ನೂರ', 'ನಾನೂರು/ನಾನೂರ', 'ಐನೂರು/ಐನೂರ', 'ಆರುನೂರು/ಆರುನೂರ', 'ಏಳುನೂರು/ಏಳುನೂರ', 'ಎಂಟುನೂರು/ಎಂಟುನೂರ', 'ಒಂಬೈನೂರು/ಒಂಬೈನೂರ'],
    thousandMult: 'ಸಾವಿರ/ಸಾವಿರದ',
    lakh: 'ಲಕ್ಷ',
  },
  ml: {
    ones: [
      'ഒന്ന്/ഒരു', 'രണ്ട്', 'മൂന്ന്', 'നാല്', 'അഞ്ച്', 'ആറ്', 'ഏഴ്', 'എട്ട്', 'ഒമ്പത്/ഒൻപത്', 'പത്ത്',
      'പതിനൊന്ന്', 'പന്ത്രണ്ട്', 'പതിമൂന്ന്', 'പതിനാല്', 'പതിനഞ്ച്', 'പതിനാറ്', 'പതിനേഴ്', 'പതിനെട്ട്', 'പത്തൊമ്പത്',
    ],
    tens: ['ഇരുപത്/ഇരുപത്തി', 'മുപ്പത്/മുപ്പത്തി', 'നാല്പത്/നാൽപ്പത്/നാല്പത്തി', 'അമ്പത്/അമ്പത്തി', 'അറുപത്/അറുപത്തി', 'എഴുപത്/എഴുപത്തി', 'എൺപത്/എൺപത്തി', 'തൊണ്ണൂറ്/തൊണ്ണൂറ്റി'],
    hundredMult: 'നൂറ്/നൂറ്റി',
    joinedHundreds: ['ഇരുനൂറ്/ഇരുനൂറ്റി', 'മുന്നൂറ്/മുന്നൂറ്റി', 'നാനൂറ്/നാനൂറ്റി', 'അഞ്ഞൂറ്/അഞ്ഞൂറ്റി', 'അറുനൂറ്/അറുനൂറ്റി', 'എഴുനൂറ്/എഴുനൂറ്റി', 'എണ്ണൂറ്/എണ്ണൂറ്റി', 'തൊള്ളായിരം/തൊള്ളായിരത്തി'],
    thousandMult: 'ആയിരം/ആയിരത്തി',
    lakh: 'ലക്ഷം',
  },
  od: {
    ones: [
      'ଏକ', 'ଦୁଇ', 'ତିନି', 'ଚାରି', 'ପାଞ୍ଚ', 'ଛଅ', 'ସାତ', 'ଆଠ', 'ନଅ', 'ଦଶ',
      'ଏଗାର', 'ବାର', 'ତେର', 'ଚଉଦ', 'ପନ୍ଦର', 'ଷୋହଳ', 'ସତର', 'ଅଠର', 'ଉଣେଇଶି',
    ],
    tens: ['କୋଡ଼ିଏ/କୋଡ଼ି', 'ତିରିଶି', 'ଚାଳିଶି', 'ପଚାଶ', 'ଷାଠିଏ', 'ସତୁରୀ', 'ଅଶୀ', 'ନବେ'],
    hundredMult: 'ଶହ',
    hundredUnit: 'ଶହେ',
    thousandMult: 'ହଜାର',
    lakh: 'ଲକ୍ଷ',
  },
  pa: {
    ones: [
      'ਇੱਕ/ਇਕ', 'ਦੋ', 'ਤਿੰਨ', 'ਚਾਰ', 'ਪੰਜ', 'ਛੇ', 'ਸੱਤ', 'ਅੱਠ', 'ਨੌਂ/ਨੌ', 'ਦਸ',
      'ਗਿਆਰਾਂ', 'ਬਾਰਾਂ', 'ਤੇਰਾਂ', 'ਚੌਦਾਂ', 'ਪੰਦਰਾਂ', 'ਸੋਲਾਂ', 'ਸਤਾਰਾਂ', 'ਅਠਾਰਾਂ', 'ਉੱਨੀ',
    ],
    tens: ['ਵੀਹ', 'ਤੀਹ', 'ਚਾਲੀ', 'ਪੰਜਾਹ', 'ਸੱਠ', 'ਸੱਤਰ', 'ਅੱਸੀ', 'ਨੱਬੇ'],
    hundredMult: 'ਸੌ',
    thousandMult: 'ਹਜ਼ਾਰ',
    lakh: 'ਲੱਖ',
  },
  te: {
    ones: [
      'ఒకటి/ఒక', 'రెండు', 'మూడు', 'నాలుగు', 'ఐదు', 'ఆరు', 'ఏడు', 'ఎనిమిది', 'తొమ్మిది', 'పది',
      'పదకొండు', 'పన్నెండు', 'పదమూడు', 'పద్నాలుగు', 'పదిహేను', 'పదహారు', 'పదిహేడు', 'పద్దెనిమిది', 'పందొమ్మిది',
    ],
    tens: ['ఇరవై', 'ముప్పై', 'నలభై', 'యాభై', 'అరవై', 'డెబ్బై', 'ఎనభై', 'తొంభై'],
    hundredMult: 'వందలు/వందల',
    hundredUnit: 'వంద/నూరు',
    joinedHundreds: ['రెండొందలు/రెండొందల', 'మూడొందలు/మూడొందల', 'నాలుగొందలు/నాలుగొందల', 'ఐదొందలు/ఐదొందల', 'ఆరొందలు/ఆరొందల', 'ఏడొందలు/ఏడొందల', 'ఎనిమిదొందలు/ఎనిమిదొందల', 'తొమ్మిదొందలు/తొమ్మిదొందల'],
    thousandMult: 'వేలు/వేల',
    thousandUnit: 'వెయ్యి',
    lakh: 'లక్ష/లక్షలు/లక్షల',
  },
};

export function addExtraNumbers(add: AddNum): void {
  for (const n of Object.values(LANG_NUMBERS)) {
    n.ones.forEach((w, i) => add(w, { value: i + 1, kind: 'unit' }));
    n.tens.forEach((w, i) => add(w, { value: (i + 2) * 10, kind: 'unit', open: 10 }));
    if (n.hundredUnit) add(n.hundredUnit, { value: 100, kind: 'unit', open: 100 });
    n.joinedHundreds?.forEach((w, i) => add(w, { value: (i + 2) * 100, kind: 'unit', open: 100 }));
    add(n.hundredMult, { value: 100, kind: 'mult' });
    if (n.thousandUnit) add(n.thousandUnit, { value: 1000, kind: 'unit', open: 1000 });
    add(n.thousandMult, { value: 1000, kind: 'mult' });
    add(n.lakh, { value: 100000, kind: 'mult' });
  }
}

export const EXTRA_CURRENCY = [
  'টাকা', 'টাকার', 'রুপি',
  'રૂપિયા', 'રૂપિયો', 'રૂ',
  'ರೂಪಾಯಿ', 'ರೂಪಾಯಿಗೆ', 'ರೂ',
  'രൂപ', 'രൂപയ്ക്ക്',
  'ଟଙ୍କା', 'ଟଙ୍କାର',
  'ਰੁਪਏ', 'ਰੁਪਈਏ', 'ਰੁਪਿਆ', 'ਰੁ',
  'రూపాయలు', 'రూపాయి', 'రూపాయల',
];
