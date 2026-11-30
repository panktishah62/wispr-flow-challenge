import { Router } from 'express';
import { providers } from '../config';

export const configRouter = Router();

configRouter.get('/health', (_req, res) => {
  res.json({ ok: true });
});

configRouter.get('/config', (_req, res) => {
  res.json(providers());
});
