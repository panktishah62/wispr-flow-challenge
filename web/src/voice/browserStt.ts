import { SPEECH_LANG } from '../i18n/ui-strings';
import type { Lang } from '../types';

export interface BrowserSttResult {
  text: string;
  alternatives: string[];
  confidence?: number;
  error?: string;
}

interface SpeechAlternative {
  transcript: string;
  confidence: number;
}
interface SpeechRecognitionLike {
  lang: string;
  maxAlternatives: number;
  interimResults: boolean;
  continuous: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<SpeechAlternative>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}

function ctor(): (new () => SpeechRecognitionLike) | null {
  const w = window as unknown as Record<string, unknown>;
  return (w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null) as (new () => SpeechRecognitionLike) | null;
}

export function hasBrowserStt(): boolean {
  return ctor() !== null;
}

let active: SpeechRecognitionLike | null = null;

/** One utterance through the Web Speech API (Chrome). Never rejects. */
export function recognize(lang: Lang): Promise<BrowserSttResult> {
  const C = ctor();
  if (!C) return Promise.resolve({ text: '', alternatives: [], error: 'unsupported' });
  return new Promise((resolve) => {
    const rec = new C();
    active = rec;
    rec.lang = SPEECH_LANG[lang];
    rec.maxAlternatives = 3;
    rec.interimResults = false;
    rec.continuous = false;
    let done = false;
    const finish = (r: BrowserSttResult) => {
      if (done) return;
      done = true;
      active = null;
      resolve(r);
    };
    const cap = setTimeout(() => rec.stop(), 15000);
    rec.onresult = (e) => {
      const first = e.results[0];
      const alts: SpeechAlternative[] = [];
      for (let i = 0; i < first.length; i++) alts.push(first[i]);
      finish({
        text: alts[0]?.transcript?.trim() ?? '',
        alternatives: alts.slice(1).map((a) => a.transcript.trim()).filter(Boolean),
        confidence: alts[0]?.confidence || undefined,
      });
    };
    rec.onerror = (e) => {
      clearTimeout(cap);
      finish({ text: '', alternatives: [], error: e.error });
    };
    rec.onend = () => {
      clearTimeout(cap);
      finish({ text: '', alternatives: [] });
    };
    try {
      rec.start();
    } catch (err) {
      finish({ text: '', alternatives: [], error: (err as Error).message });
    }
  });
}

export function stopBrowserStt(): void {
  active?.stop();
}
