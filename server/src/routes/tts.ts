import { Router } from 'express';
import { z } from 'zod';
import { LANGS } from '../types';
import { sarvamKey } from '../config';
import { synthesize } from '../tts/sarvam';
import { ah } from './util';

const Body = z.object({ text: z.string().min(1).max(500), lang: z.enum(LANGS) });

export const ttsRouter = Router();

ttsRouter.post(
  '/tts',
  ah(async (req, res) => {
    if (!sarvamKey()) return res.status(503).json({ error: 'tts_key_not_set' });
    const body = Body.safeParse(req.body ?? {});
    if (!body.success) return res.status(400).json({ error: 'invalid_body', message: body.error.message });
    const audio = await synthesize(body.data.text, body.data.lang);
    if (!audio) return res.status(502).json({ error: 'tts_failed' });
    res.setHeader('Content-Type', 'audio/wav');
    res.send(Buffer.from(audio, 'base64'));
  }),
);
