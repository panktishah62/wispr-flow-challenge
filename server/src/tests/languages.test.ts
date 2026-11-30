import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { describe, expect, it } from 'vitest';
import { openDb } from '../db';
import { normalise } from '../nlu/normalise';
import { parseRules } from '../nlu/rules';
import { TEMPLATES, categoryName, itemName, periodWord, templateText, unitName, weekdayName, type ReplyKey } from '../replies/templates';
import { extractName } from '../routes/profile';
import { LANGS, type ParsedIntent, type Role } from '../types';

function parse(text: string, role: Role | null = null): ParsedIntent {
  return parseRules(normalise(text), { role });
}

describe('rule parser in the other Sarvam languages', () => {
  const cases: Array<[string, Role | null, Partial<ParsedIntent>]> = [
    // Bengali
    ['উবার রাইড 320 ক্যাশ', null, { intent: 'income', amount: 320, platform: 'uber', payment: 'cash' }],
    ['সওয়ারি থেকে 300 টাকা পেলাম', null, { intent: 'income', amount: 300 }],
    ['সিএনজি দুশো পঞ্চাশ টাকা', null, { intent: 'expense', amount: 250, category: 'cng' }],
    ['আজ কত বাঁচল', null, { intent: 'summary', period: 'today' }],
    ['আলু শেষ', 'vendor', { intent: 'stock_out', item: 'aloo' }],
    ['50 প্লেট বিক্রি', 'vendor', { intent: 'sale', qty: 50 }],
    // Gujarati
    ['સવારીના 300 રૂપિયા મળ્યા', null, { intent: 'income', amount: 300 }],
    ['પેટ્રોલ 500 ભરાવ્યું', null, { intent: 'expense', amount: 500, category: 'petrol' }],
    ['આજે કેટલા બચ્યા', null, { intent: 'summary', period: 'today' }],
    ['બટાકા 5 કિલો 150 માં લીધા', 'vendor', { intent: 'purchase', item: 'aloo', qty: 5, unit: 'kg', amount: 150 }],
    ['ત્રણસો પચાસ', 'driver', { intent: 'income', amount: 350 }],
    // Kannada
    ['ಸವಾರಿ 300 ಸಿಕ್ತು', null, { intent: 'income', amount: 300 }],
    ['ಪೆಟ್ರೋಲ್ಗೆ 400 ಕೊಟ್ಟೆ', null, { intent: 'expense', amount: 400, category: 'petrol' }],
    ['ಇಂದು ಎಷ್ಟು ಉಳಿತು', null, { intent: 'summary', period: 'today' }],
    ['ಇನ್ನೂರ ಐವತ್ತು ರೂಪಾಯಿ ಟೋಲ್', null, { intent: 'expense', amount: 250, category: 'toll' }],
    // Malayalam
    ['ഓട്ടം 350 കിട്ടി', null, { intent: 'income', amount: 350 }],
    ['പെട്രോൾ അടിച്ചു 500', null, { intent: 'expense', amount: 500, category: 'petrol' }],
    ['ഇന്ന് എത്ര മിച്ചം', null, { intent: 'summary', period: 'today' }],
    ['ഉള്ളി തീർന്നു', 'vendor', { intent: 'stock_out', item: 'pyaz' }],
    ['ഇരുനൂറ്റി അമ്പത് രൂപ', 'driver', { intent: 'income', amount: 250 }],
    // Odia
    ['ସବାରି 300 ଟଙ୍କା ମିଳିଲା', null, { intent: 'income', amount: 300 }],
    ['ସିଏନଜି 250 ଭରିଲି', null, { intent: 'expense', amount: 250, category: 'cng' }],
    ['ଆଜି କେତେ ବଞ୍ଚିଲା', null, { intent: 'summary', period: 'today' }],
    ['ଦୁଇ ଶହ ପଚାଶ', 'driver', { intent: 'income', amount: 250 }],
    // Punjabi
    ['ਸਵਾਰੀ ਨੇ 300 ਦਿੱਤੇ', 'driver', { intent: 'income', amount: 300, category: 'ride' }],
    ['ਪੈਟਰੋਲ 500 ਦਾ ਪਵਾਇਆ', null, { intent: 'expense', amount: 500, category: 'petrol' }],
    ['ਅੱਜ ਕਿੰਨਾ ਬਚਿਆ', null, { intent: 'summary', period: 'today' }],
    ['ਦੋ ਸੌ ਪੰਜਾਹ ਰੁਪਏ', 'driver', { intent: 'income', amount: 250 }],
    // Telugu
    ['సవారీ 300 వచ్చింది', null, { intent: 'income', amount: 300 }],
    ['పెట్రోల్ 400 కొట్టించాను', null, { intent: 'expense', amount: 400, category: 'petrol' }],
    ['ఈరోజు ఎంత మిగిలింది', null, { intent: 'summary', period: 'today' }],
    ['రెండొందల యాభై రూపాయలు', 'driver', { intent: 'income', amount: 250 }],
    ['ఉల్లిపాయలు అయిపోయాయి', 'vendor', { intent: 'stock_out', item: 'pyaz' }],
  ];

  for (const [text, role, expected] of cases) {
    it(`${text} → ${JSON.stringify(expected)}`, () => {
      expect(parse(text, role)).toMatchObject(expected);
    });
  }

  it('native digits in every script become ASCII', () => {
    expect(normalise('৩২০').numbers[0].value).toBe(320);
    expect(normalise('૩૨૦').numbers[0].value).toBe(320);
    expect(normalise('੩੨੦').numbers[0].value).toBe(320);
    expect(normalise('୩୨୦').numbers[0].value).toBe(320);
    expect(normalise('౩౨౦').numbers[0].value).toBe(320);
    expect(normalise('೩೨೦').numbers[0].value).toBe(320);
    expect(normalise('൩൨൦').numbers[0].value).toBe(320);
  });

  it('yes/no answers in each language', () => {
    const yesNo: Array<[string, string]> = [
      ['হ্যাঁ', 'না'],
      ['હા', 'ના'],
      ['ಹೌದು', 'ಇಲ್ಲ'],
      ['ശരി', 'വേണ്ട'],
      ['ହଁ', 'ନା'],
      ['ਹਾਂ ਜੀ', 'ਨਹੀਂ'],
      ['అవును', 'వద్దు'],
    ];
    for (const [yes, no] of yesNo) {
      expect(parseRules(normalise(yes), { expecting: 'yes_no' }).intent, yes).toBe('yes');
      expect(parseRules(normalise(no), { expecting: 'yes_no' }).intent, no).toBe('no');
    }
  });

  it('extracts the name from "my name is …" in each language', () => {
    expect(extractName('আমার নাম রমেশ')).toBe('রমেশ');
    expect(extractName('મારું નામ રમેશ છે')).toBe('રમેશ');
    expect(extractName('ನನ್ನ ಹೆಸರು ರಮೇಶ್')).toBe('ರಮೇಶ್');
    expect(extractName('എന്റെ പേര് രമേഷ്')).toBe('രമേഷ്');
    expect(extractName('ମୋର ନାମ ରମେଶ')).toBe('ରମେଶ');
    expect(extractName('ਮੇਰਾ ਨਾਮ ਰਮੇਸ਼ ਹੈ')).toBe('ਰਮੇਸ਼');
    expect(extractName('నా పేరు రమేష్')).toBe('రమేష్');
  });
});

describe('reply templates cover every language', () => {
  const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

  it('every template exists and uses the same placeholders as Hindi', () => {
    for (const key of Object.keys(TEMPLATES) as ReplyKey[]) {
      const expected = placeholders(templateText('hi', key));
      for (const lang of LANGS) {
        const text = templateText(lang, key);
        expect(text, `${lang}.${key}`).toBeTruthy();
        expect(placeholders(text), `${lang}.${key}`).toEqual(expected);
      }
    }
  });

  it('display names are translated for every language', () => {
    for (const lang of LANGS) {
      expect(categoryName(lang, 'petrol'), lang).toBeTruthy();
      expect(itemName(lang, 'aloo'), lang).not.toBe('aloo');
      expect(itemName(lang, null), lang).toBeTruthy();
      if (lang !== 'en') expect(unitName(lang, 'kg'), lang).not.toBe('kg');
      expect(weekdayName(lang, 6), lang).toBeTruthy();
      expect(periodWord(lang, 'week'), lang).toBeTruthy();
    }
  });
});

describe('database', () => {
  it('migrates an old profiles table so the new languages can be saved', () => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'kk-')), 'old.db');
    const old = new Database(file);
    old.exec(`CREATE TABLE profiles (
      device_id TEXT PRIMARY KEY, name TEXT,
      lang TEXT NOT NULL DEFAULT 'hi' CHECK (lang IN ('hi','mr','ta')),
      role TEXT CHECK (role IN ('driver','vendor')), plate_price INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')))`);
    old.prepare("INSERT INTO profiles (device_id, name, lang) VALUES ('old-device-0001', 'Asha', 'mr')").run();
    old.close();

    const conn = openDb(file);
    conn.prepare("INSERT INTO profiles (device_id, name, lang) VALUES ('new-device-0001', 'Rina', 'bn')").run();
    const rows = conn.prepare('SELECT device_id, lang FROM profiles ORDER BY device_id').all();
    expect(rows).toEqual([
      { device_id: 'new-device-0001', lang: 'bn' },
      { device_id: 'old-device-0001', lang: 'mr' },
    ]);
    conn.close();
  });
});
