import { Router } from 'express';
import { compareWithYesterday, getSummary } from '../logic/summary';
import { ah } from './util';
import type { Period } from '../types';

export const summaryRouter = Router();

summaryRouter.get(
  '/summary',
  ah(async (req, res) => {
    const q = req.query.period;
    const period: Period = q === 'week' || q === 'month' ? q : 'today';
    const s = getSummary(req.deviceId, period);
    res.json({ ...s, compare: period === 'today' ? compareWithYesterday(req.deviceId) : null });
  }),
);
