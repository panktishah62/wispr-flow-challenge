import { addDays, localHour, weekdayOf } from '../time';
import type { Entry } from '../types';

export interface PlanItem {
  item: string;
  qty: number;
  unit: string | null;
  spent: number;
}

export interface StockPlan {
  enoughData: boolean;
  tomorrow: string;
  weekday: number;
  items: PlanItem[];
}

const MAX_ITEMS = 4;

/**
 * Section 10.4: for each item bought in the last 28 days, average the quantity bought on the
 * same weekday as tomorrow over the last 4 weeks, add 10% if it ran out before 20:00 on any of
 * those days, round to 0.5, and return the top items by money spent.
 */
export function planStock(entries: Entry[], today: string): StockPlan {
  const tomorrow = addDays(today, 1);
  const weekday = weekdayOf(tomorrow);
  const windowStart = addDays(today, -27);
  const recent = entries.filter((e) => e.local_date >= windowStart && e.local_date <= today);

  const distinctDays = new Set(recent.map((e) => e.local_date));
  if (distinctDays.size < 7) return { enoughData: false, tomorrow, weekday, items: [] };

  const sameWeekday = new Set([7, 14, 21, 28].map((n) => addDays(tomorrow, -n)).filter((d) => d >= windowStart));

  const purchases = recent.filter((e) => e.type === 'expense' && e.category === 'stock' && e.item);
  const items = new Map<string, { spent: number; units: Map<string, number>; byDay: Map<string, number> }>();
  for (const p of purchases) {
    const rec = items.get(p.item!) ?? { spent: 0, units: new Map(), byDay: new Map() };
    rec.spent += p.amount;
    if (p.unit) rec.units.set(p.unit, (rec.units.get(p.unit) ?? 0) + 1);
    if (sameWeekday.has(p.local_date) && p.qty) rec.byDay.set(p.local_date, (rec.byDay.get(p.local_date) ?? 0) + p.qty);
    items.set(p.item!, rec);
  }

  const earlyStockOut = new Set(
    recent
      .filter((e) => e.category === 'stock_out' && e.item && sameWeekday.has(e.local_date) && localHour(e.ts) < 20)
      .map((e) => e.item!),
  );

  const plan: PlanItem[] = [];
  for (const [item, rec] of items) {
    if (rec.byDay.size === 0) continue;
    let base = [...rec.byDay.values()].reduce((a, b) => a + b, 0) / rec.byDay.size;
    if (earlyStockOut.has(item)) base *= 1.1;
    const qty = Math.round(base * 2) / 2;
    if (qty <= 0) continue;
    const unit = [...rec.units.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    plan.push({ item, qty, unit, spent: rec.spent });
  }
  plan.sort((a, b) => b.spent - a.spent);

  return { enoughData: true, tomorrow, weekday, items: plan.slice(0, MAX_ITEMS) };
}
