import { addDays, istToIso, localDate, weekdayOf } from '../time';
import type { NewEntry } from '../db';
import type { Role } from '../types';

/** mulberry32: small seeded PRNG so demo data is identical on every run. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DEMO_PLATE_PRICE = 30;
const DAYS = 28;

export function generateDemoEntries(role: Role, today: string = localDate()): NewEntry[] {
  const rnd = seededRandom(role === 'driver' ? 20261 : 20262);
  const int = (min: number, max: number) => min + Math.floor(rnd() * (max - min + 1));
  const pick = <T>(weighted: Array<[T, number]>): T => {
    let r = rnd();
    for (const [v, w] of weighted) {
      if ((r -= w) < 0) return v;
    }
    return weighted[weighted.length - 1][0];
  };
  const out: NewEntry[] = [];
  const at = (date: string, h: number, m: number) => istToIso(date, h, m);
  const demo = { input_mode: 'demo' as const, transcript: null, nlu_source: null, stt_provider: null };

  const dates: string[] = [];
  for (let i = DAYS; i >= 1; i--) dates.push(addDays(today, -i));

  if (role === 'driver') {
    for (const date of dates) {
      out.push({ ...demo, ts: at(date, 7, int(0, 20)), type: 'expense', category: 'rent', amount: 350, payment: 'cash' });
      const rides = int(12, 20);
      const times = Array.from({ length: rides }, () => int(7 * 60 + 30, 22 * 60)).sort((a, b) => a - b);
      for (const t of times) {
        out.push({
          ...demo,
          ts: at(date, Math.floor(t / 60), t % 60),
          type: 'income',
          category: 'ride',
          amount: int(8, 45) * 10,
          platform: pick<string>([['uber', 0.3], ['ola', 0.25], ['rapido', 0.2], ['direct', 0.25]]),
          payment: rnd() < 0.7 ? 'cash' : 'upi',
        });
      }
      const cngTimes = int(1, 2) === 1 ? [8] : [8, 15];
      for (const h of cngTimes) {
        out.push({ ...demo, ts: at(date, h, int(0, 50)), type: 'expense', category: 'cng', amount: int(20, 35) * 10, payment: rnd() < 0.5 ? 'cash' : 'upi' });
      }
      if (rnd() < 0.3) out.push({ ...demo, ts: at(date, int(10, 18), int(0, 59)), type: 'expense', category: 'toll', amount: 40, payment: 'cash' });
      if (rnd() < 0.6) out.push({ ...demo, ts: at(date, 13, int(0, 45)), type: 'expense', category: 'food', amount: 60, payment: 'cash' });
    }
    return out;
  }

  // vendor
  const saturdays = dates.filter((d) => weekdayOf(d) === 6).slice(-3);
  for (const date of dates) {
    const wd = weekdayOf(date);
    const weekend = wd === 0 || wd === 6;
    const buy = (item: string, qty: number, unit: string, price: number, minute: number) =>
      out.push({ ...demo, ts: at(date, 10, minute), type: 'expense', category: 'stock', item, qty, unit, amount: Math.round(qty * price), payment: 'cash' });
    buy('aloo', int(4, 8) + (weekend ? 1 : 0), 'kg', 30, 5);
    buy('tel', int(1, 3), 'litre', 140, 15);
    buy('pav', int(6, 15) * 10, 'piece', 3, 25);
    buy('besan', int(1, 2), 'kg', 90, 35);

    let plates = Math.round(int(60, 140) * (weekend ? 1.3 : 1));
    const batches = int(5, 8);
    const times = Array.from({ length: batches }, () => int(16 * 60, 22 * 60)).sort((a, b) => a - b);
    times.forEach((t, i) => {
      const qty = i === batches - 1 ? plates : Math.max(1, Math.round(plates / (batches - i) + int(-4, 4)));
      plates -= qty;
      if (qty <= 0) return;
      out.push({
        ...demo,
        ts: at(date, Math.floor(t / 60), t % 60),
        type: 'income',
        category: 'sale',
        qty,
        unit: 'plate',
        amount: qty * DEMO_PLATE_PRICE,
        payment: rnd() < 0.6 ? 'cash' : 'upi',
      });
    });
    if (saturdays.includes(date)) {
      out.push({ ...demo, ts: at(date, 19, int(0, 45)), type: 'event', category: 'stock_out', item: 'aloo' });
    }
  }
  return out;
}
