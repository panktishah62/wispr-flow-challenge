import { Router } from 'express';
import { z } from 'zod';
import { deleteEntries, getProfile, insertEntriesBulk, upsertProfile } from '../db';
import { engine } from '../dialog/deps';
import { DEMO_PLATE_PRICE, generateDemoEntries } from '../logic/demo';
import { ah } from './util';

const Body = z.object({ role: z.enum(['driver', 'vendor']).optional() });

export const demoRouter = Router();

demoRouter.post(
  '/demo/seed',
  ah(async (req, res) => {
    const parsed = Body.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ error: 'invalid_body', message: parsed.error.message });
    const role = parsed.data.role ?? getProfile(req.deviceId)?.role ?? 'driver';
    const profile = getProfile(req.deviceId);
    upsertProfile(req.deviceId, {
      role,
      plate_price: role === 'vendor' ? (profile?.plate_price ?? DEMO_PLATE_PRICE) : profile?.plate_price ?? null,
    });
    deleteEntries(req.deviceId, 'demo');
    const inserted = insertEntriesBulk(req.deviceId, generateDemoEntries(role));
    res.json({ inserted });
  }),
);

demoRouter.post(
  '/demo/reset',
  ah(async (req, res) => {
    deleteEntries(req.deviceId);
    engine.resetFails(req.deviceId);
    res.json({ ok: true });
  }),
);
