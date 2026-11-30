/** Every language Sarvam can both transcribe (saaras:v4) and speak (bulbul). */
export const LANGS = ['hi', 'mr', 'ta', 'bn', 'gu', 'kn', 'ml', 'od', 'pa', 'te', 'en'] as const;
export type Lang = (typeof LANGS)[number];
/** The original three languages, written inline in the template tables. */
export type BaseLang = 'hi' | 'mr' | 'ta';
export type ExtraLang = Exclude<Lang, BaseLang>;

export const LANG_CODE: Record<Lang, string> = {
  hi: 'hi-IN',
  mr: 'mr-IN',
  ta: 'ta-IN',
  bn: 'bn-IN',
  gu: 'gu-IN',
  kn: 'kn-IN',
  ml: 'ml-IN',
  od: 'od-IN',
  pa: 'pa-IN',
  te: 'te-IN',
  en: 'en-IN',
};
export type Role = 'driver' | 'vendor';
export type Unit = 'plate' | 'kg' | 'litre' | 'piece';
export type Payment = 'cash' | 'upi';
export type Platform = 'uber' | 'ola' | 'rapido' | 'nammayatri' | 'direct';
export type Period = 'today' | 'week' | 'month';

export const INTENTS = [
  'income',
  'expense',
  'sale',
  'stock_out',
  'purchase',
  'summary',
  'stock_plan',
  'undo',
  'loan_report',
  'set_plate_price',
  'yes',
  'no',
  'choose_first',
  'choose_second',
  'unknown',
] as const;
export type Intent = (typeof INTENTS)[number];

export interface ParsedIntent {
  intent: Intent;
  amount?: number;
  category?: string;
  item?: string;
  qty?: number;
  unit?: Unit;
  payment?: Payment;
  platform?: Platform;
  period?: Period;
  confidence: number;
  source: 'rules' | 'llm';
  /** Two candidate amounts when the sentence had more than one bare number. */
  ambiguous?: [number, number];
  /** True when the sentence was just a number with no keyword at all. */
  bare?: boolean;
}

export interface Profile {
  device_id: string;
  name: string | null;
  lang: Lang;
  role: Role | null;
  plate_price: number | null;
  created_at: string;
}

export type EntryType = 'income' | 'expense' | 'event';
export type InputMode = 'voice' | 'keypad' | 'demo';

export interface Entry {
  id: string;
  device_id: string;
  ts: string;
  local_date: string;
  type: EntryType;
  category: string;
  amount: number;
  item: string | null;
  qty: number | null;
  unit: string | null;
  payment: Payment | null;
  platform: string | null;
  transcript: string | null;
  stt_provider: string | null;
  nlu_source: string | null;
  input_mode: InputMode;
  created_at: string;
}

export interface Totals {
  income: number;
  expense: number;
  profit: number;
}
