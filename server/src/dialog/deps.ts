import crypto from 'node:crypto';
import { config } from '../config';
import * as db from '../db';
import { parseUtterance } from '../nlu';
import { compareWithYesterday, getSummary, todayTotals } from '../logic/summary';
import { planStock } from '../logic/stockPlan';
import { addDays, localDate } from '../time';
import { DialogEngine, type DialogDeps } from './engine';

export const dbDeps: DialogDeps = {
  now: () => Date.now(),
  today: () => localDate(),
  getProfile: db.getProfile,
  setPlatePrice: (id, price) => {
    db.upsertProfile(id, { plate_price: Math.round(price) });
  },
  insertEntry: db.insertEntry,
  updateEntryAmount: db.updateEntryAmount,
  lastEntry: db.lastEntry,
  deleteEntry: db.deleteEntry,
  todayTotals: (id) => todayTotals(id),
  averageAmount: (id, type) => db.averageAmount(id, type),
  compareWithYesterday: (id) => compareWithYesterday(id),
  periodTotals: (id, period) => {
    const s = getSummary(id, period);
    return { income: s.income, expense: s.expense, profit: s.profit };
  },
  stockPlan: (id) => {
    const today = localDate();
    return planStock(db.listEntriesBetween(id, addDays(today, -27), today), today);
  },
  parse: parseUtterance,
  largeAmountLimit: () => config.largeAmountConfirm,
};

export const engine = new DialogEngine(dbDeps);

/** Onboarding practice: same parsing and replies, but nothing is written to the database. */
const practiceTotals = new Map<string, { income: number; expense: number; plates: number }>();

const practiceDeps: DialogDeps = {
  ...dbDeps,
  setPlatePrice: () => {},
  insertEntry: (deviceId, e) => {
    const ts = e.ts ? new Date(e.ts).toISOString() : new Date().toISOString();
    const amount = Math.max(0, Math.round(e.amount ?? 0));
    practiceTotals.set(deviceId, {
      income: e.type === 'income' ? amount : 0,
      expense: e.type === 'expense' ? amount : 0,
      plates: e.category === 'sale' ? Math.round(e.qty ?? 0) : 0,
    });
    return {
      id: `practice-${crypto.randomUUID()}`,
      device_id: deviceId,
      ts,
      local_date: localDate(ts),
      type: e.type,
      category: e.category,
      amount,
      item: e.item ?? null,
      qty: e.qty ?? null,
      unit: e.unit ?? null,
      payment: e.payment ?? null,
      platform: e.platform ?? null,
      transcript: e.transcript ?? null,
      stt_provider: e.stt_provider ?? null,
      nlu_source: e.nlu_source ?? null,
      input_mode: e.input_mode ?? 'voice',
      created_at: new Date().toISOString(),
    };
  },
  updateEntryAmount: () => null,
  lastEntry: () => null,
  deleteEntry: () => false,
  todayTotals: (deviceId) => {
    const t = practiceTotals.get(deviceId) ?? { income: 0, expense: 0, plates: 0 };
    return { ...t, profit: t.income - t.expense };
  },
};

export const practiceEngine = new DialogEngine(practiceDeps);
