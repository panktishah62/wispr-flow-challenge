import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { LANGS } from '../types';
import { getProfile } from '../db';
import { engine } from '../dialog/deps';
import { SttKeyNotSetError, transcribe } from '../stt';
import { ah, buildVoiceResponse, langFor } from './util';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024 } });

const Fields = z.object({
  lang: z.enum(LANGS).optional(),
  rmsDb: z.coerce.number().optional(),
  durationMs: z.coerce.number().optional(),
  clientTs: z.string().datetime({ offset: true }).optional().catch(undefined),
});

export const voiceRouter = Router();

voiceRouter.post(
  '/voice',
  upload.single('audio'),
  ah(async (req, res) => {
    const t0 = Date.now();
    if (!req.file) return res.status(400).json({ error: 'audio_required' });
    const fields = Fields.safeParse(req.body);
    if (!fields.success) return res.status(400).json({ error: 'invalid_body', message: fields.error.message });
    const lang = langFor(req.deviceId, fields.data.lang);

    let stt;
    try {
      stt = await transcribe(req.file.buffer, lang, getProfile(req.deviceId)?.name ?? null);
    } catch (err) {
      if (err instanceof SttKeyNotSetError) return res.status(503).json({ error: 'stt_key_not_set' });
      throw err;
    }

    const result = await engine.handle({
      deviceId: req.deviceId,
      lang,
      transcript: stt.text,
      alternatives: stt.alternatives,
      sttCandidates: stt.candidates,
      rmsDb: fields.data.rmsDb,
      clientTs: fields.data.clientTs,
      sttProvider: stt.provider,
    });
    res.json(
      await buildVoiceResponse({
        deviceId: req.deviceId,
        lang,
        transcript: stt.text,
        sttProvider: stt.provider,
        sttMs: stt.sttMs,
        t0,
        result,
      }),
    );
  }),
);

/** STT only (used by onboarding to capture the name). */
voiceRouter.post(
  '/stt',
  upload.single('audio'),
  ah(async (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'audio_required' });
    const lang = langFor(req.deviceId, req.body?.lang);
    try {
      const stt = await transcribe(req.file.buffer, lang, null);
      res.json({ text: stt.text, provider: stt.provider, alternatives: stt.alternatives });
    } catch (err) {
      if (err instanceof SttKeyNotSetError) return res.status(503).json({ error: 'stt_key_not_set' });
      throw err;
    }
  }),
);
