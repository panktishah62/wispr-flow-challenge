export const LANGS = ['hi', 'mr', 'ta', 'bn', 'gu', 'kn', 'ml', 'od', 'pa', 'te', 'en'] as const;
export type Lang = (typeof LANGS)[number];
export type Role = 'driver' | 'vendor';
export type Period = 'today' | 'week' | 'month';

export interface Profile {
  device_id: string;
  name: string | null;
  lang: Lang;
  role: Role | null;
  plate_price: number | null;
  created_at: string;
}

export interface Entry {
  id: string;
  ts: string;
  local_date: string;
  type: 'income' | 'expense' | 'event';
  category: string;
  amount: number;
  item: string | null;
  qty: number | null;
  unit: string | null;
  payment: 'cash' | 'upi' | null;
  platform: string | null;
  transcript: string | null;
  stt_provider: string | null;
  nlu_source: string | null;
  input_mode: 'voice' | 'keypad' | 'demo';
}

export interface ProviderConfig {
  stt: { wispr: boolean; sarvam: boolean };
  llm: boolean;
  tts: boolean;
  sttPrimary: 'wispr' | 'sarvam';
  dualCheck: boolean;
}

export type PendingKind = 'none' | 'choose_amount' | 'confirm_large' | 'ask_slot' | 'confirm_share';

export interface Totals {
  income: number;
  expense: number;
  profit: number;
}

export interface VoiceUi {
  pending: PendingKind;
  choices?: [number, number];
  yesNo?: boolean;
  showKeypad?: boolean;
  vibrate?: number[];
  action?: 'share_report';
  reportUrl?: string;
}

export interface VoiceResponse {
  transcript: string;
  sttProvider: 'wispr' | 'sarvam' | 'browser' | null;
  nluSource: 'rules' | 'llm' | null;
  intent: string;
  replyText: string;
  replyAudio: string | null;
  entry?: Entry;
  deleted?: boolean;
  today: Totals;
  ui: VoiceUi;
}

export interface Summary extends Totals {
  period: Period;
  from: string;
  to: string;
  byDay: Array<Totals & { date: string }>;
  byCategory: Array<{ type: 'income' | 'expense'; category: string; amount: number }>;
  compare: { diff: number; more: boolean } | null;
}

export interface OnboardingResponse {
  ok: boolean;
  next: 'name' | 'role' | 'plate_price' | 'done';
  profile: Profile | null;
  replyText: string;
  replyAudio: string | null;
}
