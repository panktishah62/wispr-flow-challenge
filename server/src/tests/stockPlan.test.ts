import { describe, expect, it } from 'vitest';
import { generateDemoEntries } from '../logic/demo';
import { planStock } from '../logic/stockPlan';
import { addDays, localDate, weekdayOf } from '../time';
import type { NewEntry } from '../db';
import type { Entry } from '../types';

function toEntries(list: NewEntry[]): Entry[] {
  return list.map((e, i) => ({
    id: String(i),
    device_id: 'd',
    ts: e.ts!,
    local_date: localDate(e.ts!),
    type: e.type,
    category: e.category,
    amount: e.amount ?? 0,
    item: e.item ?? null,
    qty: e.qty ?? null,
    unit: e.unit ?? null,
    payment: e.payment ?? null,
    platform: e.platform ?? null,
    transcript: null,
    stt_provider: null,
    nlu_source: null,
    input_mode: 'demo',
    created_at: e.ts!,
  }));
}

// A Friday, so "tomorrow" is a Saturday (the day with stock-outs in the demo data).
const TODAY = '2026-11-27';

describe('stock planner', () => {
  it('returns no_data with fewer than 7 distinct days', () => {
    const few = toEntries(generateDemoEntries('vendor', TODAY)).filter((e) => e.local_date >= addDays(TODAY, -5));
    expect(planStock(few, TODAY).enoughData).toBe(false);
  });

  it('is deterministic for the seeded demo data', () => {
    const a = planStock(toEntries(generateDemoEntries('vendor', TODAY)), TODAY);
    const b = planStock(toEntries(generateDemoEntries('vendor', TODAY)), TODAY);
    expect(a).toEqual(b);
  });

  it('plans tomorrow from the same weekday, top 4 by spend, rounded to 0.5', () => {
    const entries = toEntries(generateDemoEntries('vendor', TODAY));
    const plan = planStock(entries, TODAY);
    expect(plan.enoughData).toBe(true);
    expect(weekdayOf(plan.tomorrow)).toBe(6);
    expect(plan.weekday).toBe(6);
    expect(plan.items.length).toBeGreaterThan(0);
    expect(plan.items.length).toBeLessThanOrEqual(4);
    for (const i of plan.items) expect((i.qty * 2) % 1).toBe(0);
    const spends = plan.items.map((i) => i.spent);
    expect([...spends].sort((x, y) => y - x)).toEqual(spends);
    expect(plan.items.map((i) => i.item)).toContain('aloo');
  });

  it('averages same-weekday quantities and adds 10% for an early stock-out', () => {
    const tomorrow = addDays(TODAY, 1);
    const sameDays = [7, 14, 21, 28].map((n) => addDays(tomorrow, -n));
    const list: NewEntry[] = [];
    // fill 7+ distinct days with something
    for (let i = 0; i < 10; i++) list.push({ ts: `${addDays(TODAY, -i)}T05:00:00Z`, type: 'income', category: 'sale', amount: 100, qty: 3 });
    // aloo bought 5, 6, 7, (none) kg on the same weekday
    [5, 6, 7].forEach((q, i) =>
      list.push({ ts: `${sameDays[i]}T05:00:00Z`, type: 'expense', category: 'stock', item: 'aloo', qty: q, unit: 'kg', amount: q * 30 }),
    );
    // tel bought only on other weekdays → not planned
    list.push({ ts: `${addDays(TODAY, -2)}T05:00:00Z`, type: 'expense', category: 'stock', item: 'tel', qty: 2, unit: 'litre', amount: 280 });

    const plain = planStock(toEntries(list), TODAY);
    expect(plain.items).toEqual([{ item: 'aloo', qty: 6, unit: 'kg', spent: 540 }]);

    // aloo ran out at 19:00 IST (13:30 UTC) on one of those days → 6 × 1.1 = 6.6 → 6.5
    list.push({ ts: `${sameDays[1]}T13:30:00Z`, type: 'event', category: 'stock_out', item: 'aloo' });
    expect(planStock(toEntries(list), TODAY).items[0].qty).toBe(6.5);

    // a stock-out after 20:00 IST does not count
    list.pop();
    list.push({ ts: `${sameDays[1]}T15:00:00Z`, type: 'event', category: 'stock_out', item: 'aloo' });
    expect(planStock(toEntries(list), TODAY).items[0].qty).toBe(6);
  });
});
