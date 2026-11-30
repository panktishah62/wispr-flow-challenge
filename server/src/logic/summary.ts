import { listEntriesBetween, platesForDate, totalsForDates } from '../db';
import { addDays, daysBetween, localDate } from '../time';
import type { Entry, Period, Totals } from '../types';

export interface DaySummary extends Totals {
  date: string;
}

export interface CategorySummary {
  type: 'income' | 'expense';
  category: string;
  amount: number;
}

export interface Summary extends Totals {
  period: Period;
  from: string;
  to: string;
  byDay: DaySummary[];
  byCategory: CategorySummary[];
}

export function periodRange(period: Period, today: string = localDate()): { from: string; to: string } {
  if (period === 'week') return { from: addDays(today, -6), to: today };
  if (period === 'month') return { from: `${today.slice(0, 7)}-01`, to: today };
  return { from: today, to: today };
}

export function summarise(entries: Entry[], period: Period, from: string, to: string): Summary {
  const days = new Map<string, DaySummary>();
  for (const d of daysBetween(from, to)) days.set(d, { date: d, income: 0, expense: 0, profit: 0 });
  const cats = new Map<string, CategorySummary>();
  let income = 0;
  let expense = 0;
  for (const e of entries) {
    if (e.type === 'event') continue;
    const day = days.get(e.local_date);
    if (e.type === 'income') {
      income += e.amount;
      if (day) day.income += e.amount;
    } else {
      expense += e.amount;
      if (day) day.expense += e.amount;
    }
    const key = `${e.type}:${e.category}`;
    const c = cats.get(key) ?? { type: e.type, category: e.category, amount: 0 };
    c.amount += e.amount;
    cats.set(key, c);
  }
  for (const d of days.values()) d.profit = d.income - d.expense;
  return {
    period,
    from,
    to,
    income,
    expense,
    profit: income - expense,
    byDay: [...days.values()],
    byCategory: [...cats.values()].sort((a, b) => b.amount - a.amount),
  };
}

export function getSummary(deviceId: string, period: Period, today: string = localDate()): Summary {
  const { from, to } = periodRange(period, today);
  return summarise(listEntriesBetween(deviceId, from, to), period, from, to);
}

export function todayTotals(deviceId: string, today: string = localDate()): Totals & { plates: number } {
  return { ...totalsForDates(deviceId, today, today), plates: platesForDate(deviceId, today) };
}

/** Today's profit compared with yesterday's; null when yesterday has no entries. */
export function compareWithYesterday(deviceId: string, today: string = localDate()): { diff: number; more: boolean } | null {
  const y = addDays(today, -1);
  const yEntries = listEntriesBetween(deviceId, y, y);
  if (!yEntries.some((e) => e.type !== 'event')) return null;
  const t = totalsForDates(deviceId, today, today);
  const yt = totalsForDates(deviceId, y, y);
  const diff = t.profit - yt.profit;
  return { diff: Math.abs(diff), more: diff >= 0 };
}
