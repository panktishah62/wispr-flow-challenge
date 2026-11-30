import path from 'node:path';

function readKey(name: string): string {
  const raw = (process.env[name] ?? '').trim();
  // Treat the .env.example placeholders as "not set" so copying the example never breaks keyless mode.
  if (!raw || /^your-.*-here$/i.test(raw)) return '';
  return raw;
}

function readBool(name: string, fallback: boolean): boolean {
  const raw = (process.env[name] ?? '').trim().toLowerCase();
  if (!raw) return fallback;
  return !['false', '0', 'no', 'off'].includes(raw);
}

function readNumber(name: string, fallback: number): number {
  const n = Number((process.env[name] ?? '').trim());
  return Number.isFinite(n) && (process.env[name] ?? '').trim() !== '' ? n : fallback;
}

export const config = {
  port: readNumber('PORT', 3000),
  dataDir: (process.env.DATA_DIR ?? '').trim() || path.resolve(process.cwd(), 'data'),
  wisprKey: readKey('WISPR_API_KEY'),
  sarvamKey: readKey('SARVAM_API_KEY'),
  sttPrimary: ((process.env.STT_PRIMARY ?? 'wispr').trim().toLowerCase() === 'sarvam' ? 'sarvam' : 'wispr') as
    | 'wispr'
    | 'sarvam',
  sttDualCheck: readBool('STT_DUAL_CHECK', true),
  llmEnabled: readBool('LLM_ENABLED', true),
  ttsSpeaker: ((process.env.TTS_SPEAKER ?? '').trim() || 'priya').toLowerCase(),
  ttsPace: readNumber('TTS_PACE', 0.9),
  largeAmountConfirm: readNumber('LARGE_AMOUNT_CONFIRM', 5000),
  /** Requests per minute per device to the voice/text/tts/onboarding routes; 0 turns the limit off. */
  rateLimitPerMin: readNumber('RATE_LIMIT_PER_MIN', 20),
  /** Sarvam calls (STT + LLM + TTS) per IST day; after that the app runs as if the key were unset. 0 = no cap. */
  sarvamDailyLimit: readNumber('SARVAM_DAILY_LIMIT', 1500),
  /** Proxy hops in front of the app (Render, Fly and similar add one), so req.ip is the real client. */
  trustProxy: readNumber('TRUST_PROXY', 1),
  /** Speak-cache every fixed reply at startup. Off on hosts whose disk is wiped on each restart. */
  ttsPrewarm: readBool('TTS_PREWARM', true),
};

const budget = { day: '', used: 0 };
const istDay = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);

/** The Sarvam key, or '' once today's SARVAM_DAILY_LIMIT is used up (callers then take their no-key path). */
export function sarvamKey(): string {
  if (!config.sarvamKey) return '';
  if (config.sarvamDailyLimit <= 0) return config.sarvamKey;
  if (budget.day !== istDay()) return config.sarvamKey;
  return budget.used < config.sarvamDailyLimit ? config.sarvamKey : '';
}

/** Count one Sarvam API call against today's budget. */
export function spendSarvam(): void {
  const day = istDay();
  if (budget.day !== day) {
    budget.day = day;
    budget.used = 0;
  }
  budget.used += 1;
  if (budget.used === config.sarvamDailyLimit) console.warn(`[sarvam] daily limit of ${config.sarvamDailyLimit} calls reached; using browser fallbacks until tomorrow (IST)`);
}

/** Test hook. */
export function resetSarvamBudget(): void {
  budget.day = '';
  budget.used = 0;
}

export interface ProviderFlags {
  stt: { wispr: boolean; sarvam: boolean };
  llm: boolean;
  tts: boolean;
  sttPrimary: 'wispr' | 'sarvam';
  dualCheck: boolean;
}

export function providers(): ProviderFlags {
  const wispr = !!config.wisprKey;
  const sarvam = !!sarvamKey();
  return {
    stt: { wispr, sarvam },
    llm: config.llmEnabled && sarvam,
    tts: sarvam,
    sttPrimary: wispr && config.sttPrimary === 'wispr' ? 'wispr' : sarvam ? 'sarvam' : 'wispr',
    dualCheck: config.sttDualCheck && wispr && sarvam,
  };
}
