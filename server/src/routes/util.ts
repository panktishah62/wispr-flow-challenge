import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { getProfile, logVoice } from '../db';
import { todayTotals } from '../logic/summary';
import { synthesize } from '../tts/sarvam';
import type { TurnResult } from '../dialog/engine';
import { LANGS, type Entry, type Lang } from '../types';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      deviceId: string;
    }
  }
}

const DEVICE_RE = /^[A-Za-z0-9-]{8,64}$/;

/** Every route except health and config needs X-Device-Id (or ?device= for plain links like the PDF). */
export function requireDevice(req: Request, res: Response, next: NextFunction): void {
  const id = (req.header('x-device-id') ?? (typeof req.query.device === 'string' ? req.query.device : '')).trim();
  if (!DEVICE_RE.test(id)) {
    res.status(400).json({ error: 'device_id_required', message: 'Send a UUID in the X-Device-Id header.' });
    return;
  }
  req.deviceId = id;
  next();
}

export function ah(fn: (req: Request, res: Response) => Promise<unknown>): RequestHandler {
  return (req, res, next) => {
    fn(req, res).catch(next);
  };
}

export function langFor(deviceId: string, requested?: unknown): Lang {
  if ((LANGS as readonly unknown[]).includes(requested)) return requested as Lang;
  return getProfile(deviceId)?.lang ?? 'hi';
}

export interface VoiceResponse {
  transcript: string;
  sttProvider: 'wispr' | 'sarvam' | 'browser' | null;
  nluSource: 'rules' | 'llm' | null;
  intent: TurnResult['intent'];
  replyText: string;
  replyAudio: string | null;
  entry?: Entry;
  deleted?: boolean;
  today: { income: number; expense: number; profit: number };
  ui: TurnResult['ui'];
}

export async function buildVoiceResponse(opts: {
  deviceId: string;
  lang: Lang;
  transcript: string;
  sttProvider: VoiceResponse['sttProvider'];
  sttMs: number | null;
  t0: number;
  result: TurnResult;
}): Promise<VoiceResponse> {
  const { deviceId, lang, result } = opts;
  const ttsStart = Date.now();
  const replyAudio = await synthesize(result.replyText, lang);
  const ttsMs = Date.now() - ttsStart;
  const t = todayTotals(deviceId);

  logVoice({
    device_id: deviceId,
    lang,
    stt_provider: opts.sttProvider,
    stt_ms: opts.sttMs,
    nlu_source: result.nluSource,
    nlu_ms: result.nluMs,
    tts_ms: replyAudio ? ttsMs : null,
    total_ms: Date.now() - opts.t0,
    intent: result.intent,
    confidence: result.confidence,
    outcome: result.outcome,
  });

  return {
    transcript: opts.transcript,
    sttProvider: opts.sttProvider,
    nluSource: result.nluSource,
    intent: result.intent,
    replyText: result.replyText,
    replyAudio,
    entry: result.entry,
    deleted: result.deleted,
    today: { income: t.income, expense: t.expense, profit: t.profit },
    ui: result.ui,
  };
}
