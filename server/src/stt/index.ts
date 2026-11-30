import { config, providers } from '../config';
import { firstAmount } from '../nlu/normalise';
import type { Lang } from '../types';
import { transcribeSarvam } from './sarvam';
import { transcribeWispr } from './wispr';

export type SttProvider = 'wispr' | 'sarvam';

export interface SttResult {
  text: string;
  provider: SttProvider | null;
  alternatives: string[];
  /** Set when the dual check heard two different amounts. */
  candidates?: [number, number];
  sttMs: number;
}

export class SttKeyNotSetError extends Error {
  constructor() {
    super('stt_key_not_set');
  }
}

const TIMEOUT_MS = 5000;

async function run(provider: SttProvider, wav: Buffer, lang: Lang, name: string | null): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return provider === 'wispr'
      ? await transcribeWispr(wav, lang, name, controller.signal)
      : await transcribeSarvam(wav, lang, controller.signal);
  } finally {
    clearTimeout(timer);
  }
}

async function attempt(provider: SttProvider, wav: Buffer, lang: Lang, name: string | null): Promise<string | null> {
  try {
    const text = await run(provider, wav, lang, name);
    return text || null;
  } catch (err) {
    console.warn(`[stt] ${provider} failed:`, (err as Error).message);
    return null;
  }
}

export function sttOrder(): { primary: SttProvider; secondary: SttProvider | null } | null {
  const p = providers();
  if (p.stt.wispr && config.sttPrimary === 'wispr') return { primary: 'wispr', secondary: p.stt.sarvam ? 'sarvam' : null };
  if (p.stt.sarvam) return { primary: 'sarvam', secondary: p.stt.wispr ? 'wispr' : null };
  if (p.stt.wispr) return { primary: 'wispr', secondary: null };
  return null;
}

/** Section 6.3: primary → secondary chain, or both in parallel when the dual check is on. */
export async function transcribe(wav: Buffer, lang: Lang, name: string | null): Promise<SttResult> {
  const order = sttOrder();
  if (!order) throw new SttKeyNotSetError();
  const t0 = Date.now();

  if (providers().dualCheck && order.secondary) {
    const [a, b] = await Promise.all([
      attempt(order.primary, wav, lang, name),
      attempt(order.secondary, wav, lang, name),
    ]);
    const sttMs = Date.now() - t0;
    if (a && b) {
      const amtA = firstAmount(a);
      const amtB = firstAmount(b);
      const candidates: [number, number] | undefined =
        amtA !== undefined && amtB !== undefined && amtA !== amtB ? [amtA, amtB] : undefined;
      return { text: a, provider: order.primary, alternatives: [b], candidates, sttMs };
    }
    if (a) return { text: a, provider: order.primary, alternatives: [], sttMs };
    if (b) return { text: b, provider: order.secondary, alternatives: [], sttMs };
    return { text: '', provider: null, alternatives: [], sttMs };
  }

  const first = await attempt(order.primary, wav, lang, name);
  if (first) return { text: first, provider: order.primary, alternatives: [], sttMs: Date.now() - t0 };
  if (order.secondary) {
    const second = await attempt(order.secondary, wav, lang, name);
    if (second) return { text: second, provider: order.secondary, alternatives: [], sttMs: Date.now() - t0 };
  }
  return { text: '', provider: null, alternatives: [], sttMs: Date.now() - t0 };
}
