import { Router } from 'express';
import { getProfile } from '../db';
import { generateReport } from '../logic/report';
import { localDate } from '../time';
import { ah } from './util';

export const reportRouter = Router();

reportRouter.get(
  '/report.pdf',
  ah(async (req, res) => {
    const month =
      typeof req.query.month === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(req.query.month)
        ? req.query.month
        : localDate().slice(0, 7);
    const pdf = await generateReport(req.deviceId, getProfile(req.deviceId), month);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="kamai-khata-${month}.pdf"`);
    res.send(pdf);
  }),
);
