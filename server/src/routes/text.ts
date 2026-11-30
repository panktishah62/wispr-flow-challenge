import { Router } from 'express';
import { z } from 'zod';
import { LANGS } from '../types';
import { engine, practiceEngine } from '../dialog/deps';
import { ah, buildVoiceResponse, langFor } from './util';

const Body = z.object({
  text: z.string().max(500).default(''),
  alternatives: z.array(z.string().max(500)).max(5).optional(),
  lang: z.enum(LANGS).optional(),
  confidence: z.number().min(0).max(1).optional(),
  rmsDb: z.number().optional(),
  clientTs: z.string().optional(),
  source: z.enum(['browser', 'tap', 'debug']).optional(),
  practice: z.boolean().optional(),
});

export const textRouter = Router();

textRouter.post(
  '/text',
  ah(async (req, res) => {
    const t0 = Date.now();
    const body = Body.safeParse(req.body ?? {});
    if (!body.success) return res.status(400).json({ error: 'invalid_body', message: body.error.message });
    const { text, alternatives, confidence, rmsDb, clientTs, source } = body.data;
    const lang = langFor(req.deviceId, body.data.lang);
    const sttProvider = source === 'tap' || source === 'debug' ? null : 'browser';
    const result = await (body.data.practice ? practiceEngine : engine).handle({
      deviceId: req.deviceId,
      lang,
      transcript: text,
      alternatives: alternatives?.filter((a) => a !== text),
      sttConfidence: confidence,
      rmsDb,
      clientTs: clientTs && !Number.isNaN(Date.parse(clientTs)) ? clientTs : undefined,
      sttProvider,
    });
    res.json(await buildVoiceResponse({ deviceId: req.deviceId, lang, transcript: text, sttProvider, sttMs: null, t0, result }));
  }),
);
