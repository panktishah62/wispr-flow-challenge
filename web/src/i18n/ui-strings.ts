import type { Lang } from '../types';
import { EXTRA_CATEGORY_LABELS, EXTRA_ITEM_LABELS, EXTRA_STRINGS, EXTRA_UNIT_LABELS, type ExtraUiLang } from './ui-strings.extra';

export type UiLang = Lang;
type BaseUiLang = Exclude<UiLang, ExtraUiLang>;

const isExtra = (l: UiLang): l is ExtraUiLang => l in EXTRA_STRINGS;

const S = {
  appName: { hi: 'कमाई खाता', mr: 'कमाई खाता', ta: 'கமாய் கணக்கு', en: 'Kamai Khata' },
  todayProfit: { hi: 'आज का मुनाफ़ा', mr: 'आजचा नफा', ta: 'இன்றைய லாபம்', en: "Today's profit" },
  income: { hi: 'कमाई', mr: 'कमाई', ta: 'வருமானம்', en: 'Income' },
  expense: { hi: 'खर्चा', mr: 'खर्च', ta: 'செலவு', en: 'Expense' },
  profit: { hi: 'मुनाफ़ा', mr: 'नफा', ta: 'லாபம்', en: 'Profit' },
  loss: { hi: 'घाटा', mr: 'तोटा', ta: 'நஷ்டம்', en: 'Loss' },
  hintDriver: { hi: 'बोलिए: राइड 300', mr: 'बोला: राइड 300', ta: 'சொல்லுங்கள்: ரைடு 300', en: 'Say: ride 300' },
  hintVendor: { hi: 'बोलिए: 50 प्लेट गए', mr: 'बोला: 50 प्लेट गेल्या', ta: 'சொல்லுங்கள்: 50 பிளேட் போச்சு', en: 'Say: 50 plates sold' },
  listening: { hi: 'सुन रही हूँ…', mr: 'ऐकते आहे…', ta: 'கேட்கிறேன்…', en: 'Listening…' },
  thinking: { hi: 'लिख रही हूँ…', mr: 'समजून घेते…', ta: 'யோசிக்கிறேன்…', en: 'Thinking…' },
  speaking: { hi: 'बोल रही हूँ…', mr: 'बोलते आहे…', ta: 'பேசுகிறேன்…', en: 'Speaking…' },
  tapToSpeak: { hi: 'बोलने के लिए दबाइए', mr: 'बोलण्यासाठी दाबा', ta: 'பேச அழுத்தவும்', en: 'Tap to speak' },
  tapToStop: { hi: 'रोकने के लिए दबाएँ', mr: 'थांबवण्यासाठी दाबा', ta: 'நிறுத்த அழுத்தவும்', en: 'Tap to stop' },
  home: { hi: 'होम', mr: 'होम', ta: 'முகப்பு', en: 'Home' },
  summary: { hi: 'हिसाब', mr: 'हिशोब', ta: 'கணக்கு', en: 'Summary' },
  settings: { hi: 'सेटिंग', mr: 'सेटिंग', ta: 'அமைப்பு', en: 'Settings' },
  today: { hi: 'आज', mr: 'आज', ta: 'இன்று', en: 'Today' },
  week: { hi: 'हफ्ता', mr: 'आठवडा', ta: 'வாரம்', en: 'Week' },
  month: { hi: 'महीना', mr: 'महिना', ta: 'மாதம்', en: 'Month' },
  loanPdf: { hi: 'लोन रिकॉर्ड (PDF)', mr: 'कर्ज रेकॉर्ड (PDF)', ta: 'கடன் பதிவு (PDF)', en: 'Loan record (PDF)' },
  manualEntry: { hi: 'बटन से लिखें', mr: 'बटणाने लिहा', ta: 'கையால் பதிவு', en: 'Manual entry' },
  loadDemo: { hi: 'डेमो डेटा लोड करें', mr: 'डेमो डेटा लोड करा', ta: 'டெமோ தரவு ஏற்று', en: 'Load demo data' },
  startFresh: { hi: 'नया शुरू करें', mr: 'नवीन सुरू करा', ta: 'புதிதாக தொடங்கு', en: 'Start fresh' },
  resetEntries: { hi: 'सारी एंट्री हटाएँ', mr: 'सर्व नोंदी काढा', ta: 'எல்லா பதிவுகளையும் நீக்கு', en: 'Delete all entries' },
  resetAll: { hi: 'सब कुछ रीसेट करें', mr: 'सगळं रीसेट करा', ta: 'அனைத்தையும் மீட்டமை', en: 'Reset everything' },
  confirmReset: { hi: 'पक्का? सब हट जाएगा।', mr: 'नक्की? सगळं जाईल.', ta: 'உறுதியா? எல்லாம் அழியும்.', en: 'Sure? Everything will be deleted.' },
  name: { hi: 'नाम', mr: 'नाव', ta: 'பெயர்', en: 'Name' },
  language: { hi: 'भाषा', mr: 'भाषा', ta: 'மொழி', en: 'Language' },
  role: { hi: 'काम', mr: 'काम', ta: 'வேலை', en: 'Work' },
  driver: { hi: 'ऑटो ड्राइवर', mr: 'रिक्षा चालक', ta: 'ஆட்டோ ஓட்டுநர்', en: 'Auto driver' },
  vendor: { hi: 'ठेला / स्टॉल', mr: 'गाडी / स्टॉल', ta: 'கடை / ஸ்டால்', en: 'Food stall' },
  platePrice: { hi: 'एक प्लेट का दाम (₹)', mr: 'एका प्लेटचा दर (₹)', ta: 'ஒரு பிளேட் விலை (₹)', en: 'Price per plate (₹)' },
  save: { hi: 'सेव करें', mr: 'सेव करा', ta: 'சேமி', en: 'Save' },
  saved: { hi: 'सेव हो गया', mr: 'सेव झालं', ta: 'சேமிக்கப்பட்டது', en: 'Saved' },
  providers: { hi: 'आवाज़ सेवाएँ', mr: 'आवाज सेवा', ta: 'குரல் சேவைகள்', en: 'Voice providers' },
  keyBannerBrowser: {
    hi: 'Voice key not set: ब्राउज़र की आवाज़ पहचान चल रही है (सिर्फ Chrome)',
    mr: 'Voice key not set: ब्राउझरची आवाज ओळख वापरत आहे (फक्त Chrome)',
    ta: 'Voice key not set: உலாவி குரல் அறிதல் (Chrome மட்டும்)',
    en: 'Voice key not set: using browser speech (Chrome only)',
  },
  keyBannerNone: {
    hi: 'आवाज़ के लिए Chrome या API key चाहिए। बटन से लिखें।',
    mr: 'आवाजासाठी Chrome किंवा API key हवी. बटणाने लिहा.',
    ta: 'குரலுக்கு Chrome அல்லது API key தேவை. பட்டனில் பதிவு செய்யுங்கள்.',
    en: 'Voice needs Chrome or an API key',
  },
  ttsMissing: {
    hi: 'TTS key not set: फ़ोन की आवाज़ में जवाब',
    mr: 'TTS key not set: फोनच्या आवाजात उत्तर',
    ta: 'TTS key not set: போனின் குரலில் பதில்',
    en: 'TTS key not set: replies use the phone voice',
  },
  pending: { hi: 'बाकी (नेट आने पर)', mr: 'बाकी (नेट आल्यावर)', ta: 'நிலுவையில் (இணையம் வந்ததும்)', en: 'Pending (offline)' },
  serverUnreachable: {
    hi: 'सर्वर से कनेक्ट नहीं हो पाया। थोड़ी देर में फिर कोशिश करें।',
    mr: 'सर्व्हरशी जोडता आले नाही. थोड्या वेळाने पुन्हा प्रयत्न करा.',
    ta: 'சர்வருடன் இணைக்க முடியவில்லை. சிறிது நேரத்தில் மீண்டும் முயலவும்.',
    en: 'Could not reach the server. Please try again in a moment.',
  },
  serverTimeout: {
    hi: 'सर्वर जवाब नहीं दे रहा। फिर कोशिश करें।',
    mr: 'सर्व्हर उत्तर देत नाही. पुन्हा प्रयत्न करा.',
    ta: 'சர்வர் பதிலளிக்கவில்லை. மீண்டும் முயலவும்.',
    en: 'The server is not responding. Please try again.',
  },
  moreThanYesterday: { hi: 'कल से ज़्यादा', mr: 'कालपेक्षा जास्त', ta: 'நேற்றை விட அதிகம்', en: 'more than yesterday' },
  lessThanYesterday: { hi: 'कल से कम', mr: 'कालपेक्षा कमी', ta: 'நேற்றை விட குறைவு', en: 'less than yesterday' },
  undo: { hi: '↩ हटाएँ', mr: '↩ काढा', ta: '↩ நீக்கு', en: '↩ Undo' },
  noEntries: { hi: 'आज की कोई एंट्री नहीं। माइक दबाकर बोलिए।', mr: 'आजची नोंद नाही. माइक दाबून बोला.', ta: 'இன்று பதிவு இல்லை. மைக்கை அழுத்தி பேசுங்கள்.', en: 'No entries today. Tap the mic and speak.' },
  close: { hi: 'बंद करें', mr: 'बंद करा', ta: 'மூடு', en: 'Close' },
  yes: { hi: 'हाँ', mr: 'हो', ta: 'ஆமாம்', en: 'Yes' },
  no: { hi: 'ना', mr: 'नाही', ta: 'இல்லை', en: 'No' },
  entriesWritten: { hi: '{n} एंट्री लिख दीं।', mr: '{n} नोंदी लिहिल्या.', ta: '{n} பதிவுகள் எழுதினேன்.', en: '{n} entries written.' },
  noSpeech: { hi: 'कुछ सुना नहीं, फिर से बोलिए।', mr: 'काही ऐकू आलं नाही, पुन्हा बोला.', ta: 'எதுவும் கேட்கவில்லை, மீண்டும் சொல்லுங்கள்.', en: "Didn't hear anything, please speak again." },
  offlineSaved: { hi: 'नेट नहीं है। नेट आने पर लिख दूँगी।', mr: 'नेट नाही. नेट आल्यावर लिहीन.', ta: 'இணையம் இல்லை. இணையம் வந்ததும் எழுதுவேன்.', en: "No internet. I'll save it when it's back." },
  micError: { hi: 'माइक नहीं खुला। अनुमति दीजिए या बटन से लिखें।', mr: 'माइक सुरू झाला नाही. परवानगी द्या किंवा बटणाने लिहा.', ta: 'மைக் திறக்கவில்லை. அனுமதி கொடுங்கள் அல்லது பட்டனில் பதிவு செய்யுங்கள்.', en: 'Microphone unavailable. Allow access or use the keypad.' },
  serverError: { hi: 'सर्वर से जवाब नहीं आया। फिर कोशिश करें।', mr: 'सर्व्हरकडून उत्तर आलं नाही. पुन्हा प्रयत्न करा.', ta: 'சர்வர் பதில் இல்லை. மீண்டும் முயற்சிக்கவும்.', en: 'The server did not respond. Try again.' },
  dataReset: { hi: 'मुफ़्त सर्वर दोबारा चालू हुआ, इसलिए पुराना हिसाब मिट गया। कृपया फिर से शुरू करें।', mr: 'मोफत सर्व्हर पुन्हा सुरू झाला, त्यामुळे जुना हिशोब पुसला गेला. कृपया पुन्हा सुरू करा.', ta: 'இலவச சர்வர் மீண்டும் தொடங்கியதால் பழைய கணக்கு அழிந்தது. தயவுசெய்து மீண்டும் தொடங்குங்கள்.', en: 'The free server restarted, so your old entries were cleared. Please set up again.' },
  chooseLanguage: { hi: 'अपनी भाषा चुनें', mr: 'तुमची भाषा निवडा', ta: 'உங்கள் மொழியைத் தேர்ந்தெடுங்கள்', en: 'Choose your language' },
  welcomeTitle: { hi: 'तैयार!', mr: 'तयार!', ta: 'தயார்!', en: 'All set!' },
  demoHelp: {
    hi: 'डेमो डेटा: पिछले 28 दिन का नमूना हिसाब, ताकि हिसाब, स्टॉक और लोन रिकॉर्ड तुरंत देख सकें।',
    mr: 'डेमो डेटा: मागील 28 दिवसांचा नमुना हिशोब.',
    ta: 'டெமோ தரவு: கடந்த 28 நாள் மாதிரி கணக்கு.',
    en: 'Demo data: 28 days of sample entries so summary, stock plan and loan record work right away.',
  },
  demoLoaded: { hi: '{n} डेमो एंट्री लोड हुईं', mr: '{n} डेमो नोंदी लोड झाल्या', ta: '{n} டெமோ பதிவுகள் ஏற்றப்பட்டன', en: '{n} demo entries loaded' },
  plates: { hi: 'प्लेट', mr: 'प्लेट', ta: 'பிளேட்', en: 'plates' },
  daily: { hi: 'रोज़ का मुनाफ़ा', mr: 'रोजचा नफा', ta: 'தினசரி லாபம்', en: 'Daily profit' },
  byCategory: { hi: 'किस में', mr: 'कशात', ta: 'வகைப்படி', en: 'By category' },
  share: { hi: 'भेजें', mr: 'पाठवा', ta: 'அனுப்பு', en: 'Share' },
  download: { hi: 'डाउनलोड', mr: 'डाउनलोड', ta: 'பதிவிறக்கு', en: 'Download' },
  amount: { hi: 'रकम', mr: 'रक्कम', ta: 'தொகை', en: 'Amount' },
  pickCategory: { hi: 'किस चीज़ का?', mr: 'कशाचं?', ta: 'எதற்கு?', en: 'What for?' },
  platesHint: { hi: 'बिक्री के लिए प्लेट गिनती डालें', mr: 'विक्रीसाठी प्लेट संख्या टाका', ta: 'விற்பனைக்கு பிளேட் எண்ணிக்கை', en: 'For Sale, enter number of plates' },
  speakName: { hi: 'माइक दबाकर अपना नाम बोलिए', mr: 'माइक दाबून नाव सांगा', ta: 'மைக்கை அழுத்தி பெயர் சொல்லுங்கள்', en: 'Tap the mic and say your name' },
  orType: { hi: 'या यहाँ लिखें', mr: 'किंवा इथे लिहा', ta: 'அல்லது இங்கே எழுதுங்கள்', en: 'or type here' },
  next: { hi: 'आगे', mr: 'पुढे', ta: 'அடுத்து', en: 'Next' },
  typeInstead: { hi: 'लिखकर भेजें (debug)', mr: 'लिहून पाठवा (debug)', ta: 'எழுதி அனுப்பு (debug)', en: 'Type instead (debug)' },
  cash: { hi: 'कैश', mr: 'रोख', ta: 'கேஷ்', en: 'Cash' },
  heard: { hi: 'सुना', mr: 'ऐकलं', ta: 'கேட்டது', en: 'Heard' },
} satisfies Record<string, Record<BaseUiLang, string>>;

export type StringKey = keyof typeof S;
/** Only shown with ?debug=1; not translated beyond the original languages. */
export type DebugKey = 'providers' | 'keyBannerBrowser' | 'keyBannerNone' | 'ttsMissing' | 'typeInstead';

export function t(lang: UiLang, key: StringKey, vars?: Record<string, string | number>): string {
  const extra = isExtra(lang) ? (EXTRA_STRINGS[lang] as Partial<Record<StringKey, string>>) : undefined;
  let s = extra?.[key] ?? (S[key] as Record<string, string>)[lang] ?? S[key].en;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
  return s;
}

const CATEGORY_LABELS: Record<string, Record<BaseUiLang, string>> = {
  ride: { hi: 'राइड', mr: 'राइड', ta: 'ரைடு', en: 'Ride' },
  sale: { hi: 'बिक्री', mr: 'विक्री', ta: 'விற்பனை', en: 'Sale' },
  cng: { hi: 'CNG', mr: 'CNG', ta: 'CNG', en: 'CNG' },
  petrol: { hi: 'पेट्रोल', mr: 'पेट्रोल', ta: 'பெட்ரோல்', en: 'Petrol' },
  toll: { hi: 'टोल', mr: 'टोल', ta: 'டோல்', en: 'Toll' },
  parking: { hi: 'पार्किंग', mr: 'पार्किंग', ta: 'பார்க்கிங்', en: 'Parking' },
  rent: { hi: 'किराया', mr: 'भाडे', ta: 'வாடகை', en: 'Rent' },
  repair: { hi: 'रिपेयर', mr: 'दुरुस्ती', ta: 'ரிப்பேர்', en: 'Repair' },
  commission: { hi: 'कमीशन', mr: 'कमिशन', ta: 'கமிஷன்', en: 'Commission' },
  food: { hi: 'खाना', mr: 'जेवण', ta: 'சாப்பாடு', en: 'Food' },
  stock: { hi: 'सामान', mr: 'सामान', ta: 'சரக்கு', en: 'Stock' },
  stock_out: { hi: 'खत्म', mr: 'संपले', ta: 'தீர்ந்தது', en: 'Ran out' },
  other: { hi: 'अन्य', mr: 'इतर', ta: 'மற்றவை', en: 'Other' },
};

const ITEM_LABELS: Record<string, Record<BaseUiLang, string>> = {
  aloo: { hi: 'आलू', mr: 'बटाटा', ta: 'உருளைக்கிழங்கு', en: 'Potato' },
  tel: { hi: 'तेल', mr: 'तेल', ta: 'எண்ணெய்', en: 'Oil' },
  pav: { hi: 'पाव', mr: 'पाव', ta: 'பாவ்', en: 'Pav' },
  besan: { hi: 'बेसन', mr: 'बेसन', ta: 'கடலை மாவு', en: 'Besan' },
  pyaz: { hi: 'प्याज', mr: 'कांदा', ta: 'வெங்காயம்', en: 'Onion' },
  gas: { hi: 'सिलेंडर', mr: 'सिलेंडर', ta: 'கேஸ்', en: 'Gas cylinder' },
  masala: { hi: 'मसाला', mr: 'मसाला', ta: 'மசாலா', en: 'Masala' },
};

const UNIT_LABELS: Record<string, Record<BaseUiLang, string>> = {
  plate: { hi: 'प्लेट', mr: 'प्लेट', ta: 'பிளேட்', en: 'plates' },
  kg: { hi: 'किलो', mr: 'किलो', ta: 'கிலோ', en: 'kg' },
  litre: { hi: 'लीटर', mr: 'लिटर', ta: 'லிட்டர்', en: 'L' },
  piece: { hi: 'पीस', mr: 'नग', ta: 'பீஸ்', en: 'pcs' },
};

export const CATEGORY_ICONS: Record<string, string> = {
  ride: '🛺',
  sale: '🍽️',
  cng: '⛽',
  petrol: '⛽',
  toll: '🛣️',
  parking: '🅿️',
  rent: '🏠',
  repair: '🔧',
  commission: '📱',
  food: '🍵',
  stock: '🛒',
  stock_out: '⚠️',
  other: '💸',
};

function label(
  base: Record<string, Record<BaseUiLang, string>>,
  extra: Record<string, Record<ExtraUiLang, string>>,
  lang: UiLang,
  key: string,
): string {
  return (isExtra(lang) ? extra[key]?.[lang] : base[key]?.[lang]) ?? key;
}

export function categoryLabel(lang: UiLang, c: string): string {
  return label(CATEGORY_LABELS, EXTRA_CATEGORY_LABELS, lang, c);
}
export function itemLabel(lang: UiLang, i: string): string {
  return label(ITEM_LABELS, EXTRA_ITEM_LABELS, lang, i);
}
export function unitLabel(lang: UiLang, u: string): string {
  return label(UNIT_LABELS, EXTRA_UNIT_LABELS, lang, u);
}

/** Each language's name in its own script, in the order shown on the language picker. */
export const LANG_NAMES: Record<Lang, string> = {
  hi: 'हिंदी',
  mr: 'मराठी',
  ta: 'தமிழ்',
  bn: 'বাংলা',
  gu: 'ગુજરાતી',
  kn: 'ಕನ್ನಡ',
  ml: 'മലയാളം',
  od: 'ଓଡ଼ିଆ',
  pa: 'ਪੰਜਾਬੀ',
  te: 'తెలుగు',
  en: 'English',
};
/** BCP-47 tags for the browser's Web Speech API (Odia is `or`, unlike Sarvam's `od`). */
export const SPEECH_LANG: Record<Lang, string> = {
  hi: 'hi-IN',
  mr: 'mr-IN',
  ta: 'ta-IN',
  bn: 'bn-IN',
  gu: 'gu-IN',
  kn: 'kn-IN',
  ml: 'ml-IN',
  od: 'or-IN',
  pa: 'pa-IN',
  te: 'te-IN',
  en: 'en-IN',
};

export function rupees(n: number): string {
  return `₹${Math.abs(Math.round(n)).toLocaleString('en-IN')}`;
}
