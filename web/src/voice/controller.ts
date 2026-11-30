import { ApiError, NetworkError, api } from '../api';
import { t } from '../i18n/ui-strings';
import { useStore } from '../store';
import type { VoiceResponse } from '../types';
import { hasBrowserStt, recognize, stopBrowserStt } from './browserStt';
import { enqueue, listQueue, removeFromQueue } from './offlineQueue';
import { playReply, speakWithBrowser, stopPlayback } from './player';
import { MicError, recorder } from './recorder';

const S = useStore.getState;

function vibrate(pattern: number | number[]): void {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* unsupported */
  }
}

export function serverSttAvailable(): boolean {
  const c = S().config;
  return !!c && (c.stt.wispr || c.stt.sarvam);
}

export function voiceAvailable(): boolean {
  return serverSttAvailable() || hasBrowserStt();
}

let usingBrowser = false;

async function say(text: string, audio: string | null = null): Promise<void> {
  S().set({ caption: text, mic: 'speaking' });
  await playReply(text, audio, S().lang());
  if (S().mic === 'speaking') S().set({ mic: 'idle' });
}

async function sayLocal(text: string): Promise<void> {
  S().set({ caption: text, mic: 'speaking' });
  await speakWithBrowser(text, S().lang());
  if (S().mic === 'speaking') S().set({ mic: 'idle' });
}

/** Apply a /api/voice or /api/text response to the UI, then speak it. */
export async function applyResponse(res: VoiceResponse, opts: { speak?: boolean } = {}): Promise<void> {
  const st = S();
  st.set({
    today: res.today,
    caption: res.replyText,
    heard: res.transcript,
    ui: res.ui,
    lastStt: res.sttProvider ?? st.lastStt,
    lastNlu: res.nluSource ?? st.lastNlu,
    keypadOpen: res.ui.showKeypad ? true : st.keypadOpen,
    undoable: res.entry && !res.deleted ? { id: res.entry.id, until: Date.now() + 10_000 } : st.undoable,
  });
  if (res.entry || res.deleted) void st.refreshEntries();
  if (res.ui.vibrate) vibrate(res.ui.vibrate);

  if (res.ui.action === 'share_report' && res.ui.reportUrl) void prepareShare(res.ui.reportUrl);

  if (opts.speak !== false) await say(res.replyText, res.replyAudio);
  else st.set({ mic: 'idle' });
}

async function sendText(text: string, source: 'browser' | 'tap' | 'debug', extra: { alternatives?: string[]; confidence?: number; rmsDb?: number } = {}) {
  S().set({ mic: 'thinking' });
  try {
    const res = await api.text({ text, lang: S().lang(), source, ...extra });
    await applyResponse(res);
  } catch (err) {
    S().set({ mic: 'idle' });
    await sayLocal(err instanceof NetworkError ? t(S().lang(), 'offlineSaved') : t(S().lang(), 'serverError'));
  }
}

async function browserTurn(): Promise<void> {
  usingBrowser = true;
  S().set({ mic: 'listening', caption: '' });
  vibrate(30);
  const r = await recognize(S().lang());
  vibrate(30);
  usingBrowser = false;
  if (r.error === 'not-allowed' || r.error === 'service-not-allowed' || r.error === 'unsupported') {
    S().set({ mic: 'idle', keypadOpen: true });
    await sayLocal(t(S().lang(), 'micError'));
    return;
  }
  if (r.error === 'network') {
    S().set({ mic: 'idle' });
    await sayLocal(t(S().lang(), 'offlineSaved'));
    return;
  }
  await sendText(r.text, 'browser', { alternatives: r.alternatives, confidence: r.confidence });
}

async function vadTurn(): Promise<void> {
  S().set({ mic: 'listening', caption: '' });
  vibrate(30);
  let result;
  try {
    result = await recorder.record();
  } catch (err) {
    console.warn('VAD unavailable, falling back', err);
    S().set({ mic: 'idle' });
    if (!(err instanceof MicError) && hasBrowserStt()) return browserTurn();
    S().set({ keypadOpen: true });
    await sayLocal(t(S().lang(), 'micError'));
    return;
  }
  vibrate(30);

  if (result.kind === 'misfire') {
    S().set({ mic: 'idle' });
    await sayLocal(t(S().lang(), 'noSpeech'));
    return;
  }
  if (result.kind === 'no_speech') {
    await sendText('', 'tap', { rmsDb: result.rmsDb });
    return;
  }

  S().set({ mic: 'thinking' });
  const payload = {
    wav: result.wav,
    lang: S().lang(),
    rmsDb: result.rmsDb,
    durationMs: result.durationMs,
    clientTs: new Date().toISOString(),
  };
  try {
    const res = await api.voice(payload);
    await applyResponse(res);
  } catch (err) {
    if (err instanceof NetworkError || !navigator.onLine) {
      const id = `q-${Date.now()}`;
      await enqueue({ id, ...payload });
      S().set({ pendingCards: [{ id, clientTs: payload.clientTs }, ...S().pendingCards], mic: 'idle' });
      await sayLocal(t(S().lang(), 'offlineSaved'));
      return;
    }
    if (err instanceof ApiError && err.code === 'stt_key_not_set') {
      await S().refreshConfig();
      S().set({ mic: 'idle' });
      if (hasBrowserStt()) return browserTurn();
    }
    S().set({ mic: 'idle' });
    await sayLocal(t(S().lang(), 'serverError'));
  }
}

/** The mic button. */
export async function onMicTap(): Promise<void> {
  const mic = S().mic;
  if (mic === 'listening') {
    if (usingBrowser) stopBrowserStt();
    else await recorder.stop();
    return;
  }
  if (mic === 'thinking') return;
  if (mic === 'speaking') stopPlayback();

  if (serverSttAvailable()) return vadTurn();
  if (hasBrowserStt()) return browserTurn();
  S().set({ keypadOpen: true });
}

export function onChoice(n: number): Promise<void> {
  stopPlayback();
  return sendText(String(n), 'tap');
}

export function onYesNo(yes: boolean): Promise<void> {
  stopPlayback();
  return sendText(yes ? 'haan' : 'nahi', 'tap');
}

export function onDebugText(text: string): Promise<void> {
  return sendText(text, 'debug');
}

/** Capture one utterance and return only the transcript (onboarding). */
export async function captureTranscript(): Promise<string | null> {
  const lang = S().lang();
  if (serverSttAvailable()) {
    S().set({ mic: 'listening' });
    vibrate(30);
    try {
      const r = await recorder.record();
      vibrate(30);
      if (r.kind !== 'speech') {
        S().set({ mic: 'idle' });
        return '';
      }
      S().set({ mic: 'thinking' });
      const res = await api.stt(r.wav, lang);
      S().set({ mic: 'idle' });
      return res.text;
    } catch (err) {
      S().set({ mic: 'idle' });
      if (err instanceof MicError || !hasBrowserStt()) return null;
    }
  }
  if (hasBrowserStt()) {
    usingBrowser = true;
    S().set({ mic: 'listening' });
    const r = await recognize(lang);
    usingBrowser = false;
    S().set({ mic: 'idle' });
    return r.error && r.error !== 'no-speech' ? null : r.text;
  }
  return null;
}

export function stopCapture(): void {
  if (usingBrowser) stopBrowserStt();
  else void recorder.stop();
}

// ---------------- loan report sharing ----------------

async function prepareShare(url: string): Promise<void> {
  try {
    const blob = await api.report(url);
    const month = new URL(url, location.origin).searchParams.get('month') ?? 'report';
    const file = new File([blob], `kamai-khata-${month}.pdf`, { type: 'application/pdf' });
    const s = S().today;
    const text = `Kamai Khata ${month}: income ₹${s.income}, expense ₹${s.expense}`;
    S().set({ share: { file, text } });
    await shareFile(file, text);
  } catch (err) {
    console.warn('share failed', err);
  }
}

/** navigator.share with the PDF; falls back to WhatsApp text + download. Returns true when shared. */
export async function shareFile(file: File, text: string): Promise<boolean> {
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: 'Kamai Khata – Monthly Income Statement', text });
      S().set({ share: null });
      return true;
    } catch (err) {
      // NotAllowedError: the tap that started this turn is too old; the Share button stays visible.
      if ((err as Error).name === 'AbortError') S().set({ share: null });
      return false;
    }
  }
  return false;
}

export function whatsappFallback(file: File, text: string): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
}

export async function shareReportForMonth(month: string): Promise<void> {
  const blob = await api.report(`/api/report.pdf?month=${month}`);
  const file = new File([blob], `kamai-khata-${month}.pdf`, { type: 'application/pdf' });
  const s = await api.summary('month');
  const text = `Kamai Khata ${month}: income ₹${s.income}, expenses ₹${s.expense}, net ₹${s.profit}`;
  const ok = await shareFile(file, text);
  if (!ok) whatsappFallback(file, text);
}

// ---------------- offline queue ----------------

let flushing = false;

export async function flushOfflineQueue(): Promise<void> {
  if (flushing || !navigator.onLine) return;
  flushing = true;
  try {
    const queue = await listQueue();
    if (!queue.length) return;
    const replies: VoiceResponse[] = [];
    for (const item of queue) {
      try {
        const res = await api.voice(item);
        replies.push(res);
        await removeFromQueue(item.id);
        S().set({ pendingCards: S().pendingCards.filter((c) => c.id !== item.id) });
      } catch (err) {
        if (err instanceof NetworkError) break;
        // Server rejected it (bad audio etc.): drop it so the queue does not get stuck.
        await removeFromQueue(item.id);
        S().set({ pendingCards: S().pendingCards.filter((c) => c.id !== item.id) });
      }
    }
    await S().refreshEntries();
    if (replies.length === 1) await applyResponse(replies[0]);
    else if (replies.length > 1) {
      const last = replies[replies.length - 1];
      await applyResponse(last, { speak: false });
      const saved = replies.filter((r) => r.entry && !r.deleted).length;
      await sayLocal(t(S().lang(), 'entriesWritten', { n: saved }));
    }
  } finally {
    flushing = false;
  }
}

export async function loadPendingCards(): Promise<void> {
  const q = await listQueue();
  S().set({ pendingCards: q.map((x) => ({ id: x.id, clientTs: x.clientTs })).reverse() });
}

export function warmupVoice(): void {
  if (serverSttAvailable()) recorder.warmup();
}
