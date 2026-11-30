import { Router } from 'express';
import { z } from 'zod';
import { deleteEntry, getProfile, insertEntry, listEntriesByDate } from '../db';
import { engine } from '../dialog/deps';
import { todayTotals } from '../logic/summary';
import { localDate } from '../time';
import { ah } from './util';

const EXPENSE_CATEGORIES = ['cng', 'petrol', 'toll', 'parking', 'rent', 'repair', 'commission', 'food', 'stock', 'other'] as const;

const Body = z.object({
  type: z.enum(['income', 'expense', 'event']).optional(),
  category: z.string().min(1).max(32),
  amount: z.number().int().min(0).max(10_000_000).optional(),
  qty: z.number().min(0).max(100_000).optional(),
  unit: z.enum(['plate', 'kg', 'litre', 'piece']).optional(),
  item: z.string().max(32).optional(),
  payment: z.enum(['cash', 'upi']).optional(),
  platform: z.string().max(16).optional(),
  ts: z.string().optional(),
});

export const entriesRouter = Router();

entriesRouter.get(
  '/entries',
  ah(async (req, res) => {
    const date = typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date) ? req.query.date : localDate();
    res.json(listEntriesByDate(req.deviceId, date));
  }),
);

/** Keypad entries. */
entriesRouter.post(
  '/entries',
  ah(async (req, res) => {
    const parsed = Body.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ error: 'invalid_body', message: parsed.error.message });
    const b = parsed.data;
    const category = b.category.toLowerCase();
    let type = b.type;
    if (!type) {
      if (category === 'ride' || category === 'sale') type = 'income';
      else if (category === 'stock_out') type = 'event';
      else type = 'expense';
    }
    if (type === 'expense' && !(EXPENSE_CATEGORIES as readonly string[]).includes(category)) {
      return res.status(400).json({ error: 'invalid_category' });
    }

    let amount = b.amount;
    let qty = b.qty;
    let unit = b.unit;
    if (category === 'sale') {
      const price = getProfile(req.deviceId)?.plate_price ?? null;
      unit = unit ?? 'plate';
      if (amount === undefined && qty !== undefined && price) amount = Math.round(qty * price);
      if (qty === undefined && amount !== undefined && price) qty = Math.round((amount / price) * 10) / 10;
    }
    if (type !== 'event' && !amount && !(category === 'sale' && qty)) {
      return res.status(400).json({ error: 'amount_required' });
    }

    const entry = insertEntry(req.deviceId, {
      ts: b.ts && !Number.isNaN(Date.parse(b.ts)) ? b.ts : undefined,
      type,
      category,
      amount: amount ?? 0,
      qty: qty ?? null,
      unit: unit ?? null,
      item: b.item ?? null,
      payment: type === 'event' ? null : (b.payment ?? 'cash'),
      platform: category === 'ride' ? (b.platform ?? 'direct') : null,
      input_mode: 'keypad',
    });
    engine.resetFails(req.deviceId);
    const t = todayTotals(req.deviceId);
    res.status(201).json({ ...entry, today: { income: t.income, expense: t.expense, profit: t.profit } });
  }),
);

entriesRouter.delete(
  '/entries/:id',
  ah(async (req, res) => {
    const ok = deleteEntry(req.deviceId, req.params.id);
    if (!ok) return res.status(404).json({ error: 'not_found' });
    res.json({ ok: true });
  }),
);
