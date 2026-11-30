import type { MicVAD } from '@ricky0123/vad-web';
import { encodeWav, rmsDb } from './wav';

export type RecordResult =
  | { kind: 'speech'; wav: Blob; durationMs: number; rmsDb: number }
  /** Nothing that looked like speech before the cap or a manual stop. rmsDb is the loudest frame. */
  | { kind: 'no_speech'; rmsDb: number }
  /** VAD heard something shorter than the minimum speech length. */
  | { kind: 'misfire' };

/** The microphone could not be opened (permission denied, no device, or blocked by the browser). */
export class MicError extends Error {
  constructor(
    message: string,
    public kind = 'NotAllowedError',
  ) {
    super(message);
  }
}

const SAMPLE_RATE = 16000;
const HARD_CAP_MS = 15000;

// Chrome starts an AudioContext "suspended" unless it is created or resumed inside a user gesture.
// The mic often opens automatically after a spoken prompt (no gesture), so unlock one shared
// context on the first tap anywhere and hand it to MicVAD.
let sharedCtx: AudioContext | null = null;

function audioContext(): AudioContext {
  if (!sharedCtx) sharedCtx = new AudioContext();
  return sharedCtx;
}

function unlockAudio(): void {
  const ctx = audioContext();
  if (ctx.state === 'suspended') void ctx.resume();
}

if (typeof window !== 'undefined') {
  for (const ev of ['pointerdown', 'keydown', 'touchend'] as const) {
    window.addEventListener(ev, unlockAudio, { capture: true, passive: true });
  }
}

/** Thin wrapper around MicVAD: one utterance per record() call. */
class Recorder {
  private vad: MicVAD | null = null;
  private loading: Promise<MicVAD> | null = null;
  private resolve: ((r: RecordResult) => void) | null = null;
  private capTimer: ReturnType<typeof setTimeout> | null = null;
  private maxFrameDb = -90;

  private async load(): Promise<MicVAD> {
    if (this.vad) return this.vad;
    if (!this.loading) {
      this.loading = (async () => {
        const { MicVAD } = await import('@ricky0123/vad-web');
        const vad = await MicVAD.new({
          model: 'v5',
          baseAssetPath: '/vad/',
          onnxWASMBasePath: '/vad/',
          audioContext: audioContext(),
          startOnLoad: false,
          redemptionMs: 1200,
          minSpeechMs: 300,
          preSpeechPadMs: 300,
          submitUserSpeechOnPause: true,
          getStream: () =>
            navigator.mediaDevices.getUserMedia({
              audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
            }),
          onFrameProcessed: (_probs, frame) => {
            const db = rmsDb(frame);
            if (db > this.maxFrameDb) this.maxFrameDb = db;
          },
          onSpeechEnd: (audio) => {
            this.finish({
              kind: 'speech',
              wav: encodeWav(audio, SAMPLE_RATE),
              durationMs: Math.round((audio.length / SAMPLE_RATE) * 1000),
              rmsDb: rmsDb(audio),
            });
          },
          onVADMisfire: () => this.finish({ kind: 'misfire' }),
        });
        this.vad = vad;
        return vad;
      })();
      this.loading.catch(() => {
        this.loading = null;
      });
    }
    return this.loading;
  }

  /** Pre-load the model so the first tap is fast (still needs a user gesture to open the mic). */
  warmup(): void {
    void import('@ricky0123/vad-web').catch(() => undefined);
  }

  get busy(): boolean {
    return this.resolve !== null;
  }

  async record(): Promise<RecordResult> {
    const vad = await this.load();
    const ctx = audioContext();
    if (ctx.state !== 'running') {
      // resume() stays pending without a user gesture; don't wait for the 15 s cap.
      await Promise.race([ctx.resume().catch(() => undefined), new Promise((r) => setTimeout(r, 400))]);
      if ((ctx.state as AudioContextState) !== 'running') return { kind: 'no_speech', rmsDb: -90 };
    }
    if (this.resolve) this.finish({ kind: 'no_speech', rmsDb: this.maxFrameDb });
    this.maxFrameDb = -90;
    const result = new Promise<RecordResult>((resolve) => {
      this.resolve = resolve;
    });
    try {
      await vad.start();
      // MicVAD swallows start() after a failed init and just logs; surface it instead of waiting 15 s.
      if (vad.errored) throw new MicError(vad.errored);
    } catch (err) {
      this.resolve = null;
      await this.reset();
      throw err instanceof MicError ? err : new MicError((err as Error)?.message ?? String(err), (err as Error)?.name);
    }
    this.capTimer = setTimeout(() => void this.stop(), HARD_CAP_MS);
    return result;
  }

  /** Manual stop: submits speech in progress, otherwise resolves as no speech. */
  async stop(): Promise<void> {
    if (!this.vad || !this.resolve) return;
    await this.vad.pause();
    // pause() fires onSpeechEnd/onVADMisfire synchronously-ish when speech was in progress.
    setTimeout(() => this.finish({ kind: 'no_speech', rmsDb: this.maxFrameDb }), 250);
  }

  /** Drop a broken MicVAD so the next record() asks for the mic again. */
  private async reset(): Promise<void> {
    const vad = this.vad;
    this.vad = null;
    this.loading = null;
    try {
      await vad?.destroy();
    } catch {
      /* already broken */
    }
  }

  private finish(r: RecordResult): void {
    if (!this.resolve) return;
    const resolve = this.resolve;
    this.resolve = null;
    if (this.capTimer) clearTimeout(this.capTimer);
    this.capTimer = null;
    void this.vad?.pause();
    resolve(r);
  }
}

export const recorder = new Recorder();
