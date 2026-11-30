import { beforeEach, describe, expect, it } from 'vitest';
import { DialogEngine, type DialogDeps, type TurnInput } from '../dialog/engine';
import { parseUtterance } from '../nlu';
import type { NewEntry } from '../db';
import type { Entry, Profile, Role } from '../types';

const DEVICE = 'test-device-0001';

function makeHarness(role: Role = 'driver', platePrice: number | null = null) {
  let clock = Date.parse('2026-11-30T10:00:00Z');
  const entries: Entry[] = [];
  let seq = 0;
  const profile: Profile = { device_id: DEVICE, name: 'Ravi', lang: 'hi', role, plate_price: platePrice, created_at: '' };

  const deps: DialogDeps = {
    now: () => clock,
    today: () => '2026-11-30',
    getProfile: () => profile,
    setPlatePrice: (_id, p) => {
      profile.plate_price = p;
    },
    insertEntry: (_id, e: NewEntry) => {
      const entry: Entry = {
        id: `e${++seq}`,
        device_id: DEVICE,
        ts: new Date(clock).toISOString(),
        local_date: '2026-11-30',
        type: e.type,
        category: e.category,
        amount: Math.round(e.amount ?? 0),
        item: e.item ?? null,
        qty: e.qty ?? null,
        unit: e.unit ?? null,
        payment: e.payment ?? null,
        platform: e.platform ?? null,
        transcript: e.transcript ?? null,
        stt_provider: e.stt_provider ?? null,
        nlu_source: e.nlu_source ?? null,
        input_mode: e.input_mode ?? 'voice',
        created_at: new Date(clock).toISOString(),
      };
      entries.push(entry);
      return entry;
    },
    updateEntryAmount: (_id, entryId, amount) => {
      const e = entries.find((x) => x.id === entryId);
      if (e) e.amount = amount;
      return e ?? null;
    },
    lastEntry: () => entries[entries.length - 1] ?? null,
    deleteEntry: (_id, entryId) => {
      const i = entries.findIndex((x) => x.id === entryId);
      if (i >= 0) entries.splice(i, 1);
      return i >= 0;
    },
    todayTotals: () => {
      const income = entries.filter((e) => e.type === 'income').reduce((a, e) => a + e.amount, 0);
      const expense = entries.filter((e) => e.type === 'expense').reduce((a, e) => a + e.amount, 0);
      const plates = entries.filter((e) => e.category === 'sale').reduce((a, e) => a + (e.qty ?? 0), 0);
      return { income, expense, profit: income - expense, plates };
    },
    averageAmount: (_id, type) => {
      const list = entries.filter((e) => e.type === type && e.amount > 0);
      return { avg: list.length ? list.reduce((a, e) => a + e.amount, 0) / list.length : 0, count: list.length };
    },
    compareWithYesterday: () => null,
    periodTotals: () => ({ income: 0, expense: 0, profit: 0 }),
    stockPlan: () => ({ enoughData: false, tomorrow: '2026-12-01', weekday: 2, items: [] }),
    parse: (text, ctx) => parseUtterance(text, { ...ctx, llm: false }),
    largeAmountLimit: () => 5000,
  };

  const engine = new DialogEngine(deps);
  const say = (transcript: string, extra: Partial<TurnInput> = {}) =>
    engine.handle({ deviceId: DEVICE, lang: 'hi', transcript, ...extra });
  return {
    engine,
    entries,
    profile,
    say,
    advance: (ms: number) => {
      clock += ms;
    },
  };
}

describe('dialog engine', () => {
  let h: ReturnType<typeof makeHarness>;
  beforeEach(() => {
    h = makeHarness();
  });

  it('saves a clear income entry and speaks the total', async () => {
    const r = await h.say('Uber ride 320 cash');
    expect(r.outcome).toBe('saved');
    expect(r.entry).toMatchObject({ type: 'income', category: 'ride', amount: 320, platform: 'uber', payment: 'cash' });
    expect(r.replyText).toBe('320 रुपये कमाई जोड़ी। आज की कमाई 320।');
    expect(r.ui.pending).toBe('none');
  });

  it('empty transcript → no_speech, loud → noisy with vibration', async () => {
    const quiet = await h.say('', { rmsDb: -45 });
    expect(quiet.replyKey).toBe('no_speech');
    const loud = await h.say('', { rmsDb: -12 });
    expect(loud.replyKey).toBe('noisy');
    expect(loud.ui.vibrate).toEqual([80, 60, 80]);
  });

  describe('choose_amount', () => {
    it('"250 ya 350" asks, and "pehla" picks the first', async () => {
      const ask = await h.say('CNG 250 ya 350');
      expect(ask.replyKey).toBe('choose_amount');
      expect(ask.replyText).toBe('250 बोला या 350?');
      expect(ask.ui).toMatchObject({ pending: 'choose_amount', choices: [250, 350] });

      const done = await h.say('pehla');
      expect(done.outcome).toBe('saved');
      expect(done.entry).toMatchObject({ type: 'expense', category: 'cng', amount: 250 });
    });

    it('accepts a tapped/spoken number equal to a candidate', async () => {
      await h.say('CNG 250 ya 350');
      const done = await h.say('350');
      expect(done.entry).toMatchObject({ amount: 350, transcript: 'CNG 250 ya 350 → 350' });
    });

    it('repeats once, then cancels', async () => {
      await h.say('CNG 250 ya 350');
      const again = await h.say('hmm kya bola');
      expect(again.replyKey).toBe('choose_amount');
      const cancel = await h.say('kuch bhi');
      expect(cancel.replyKey).toBe('cancelled');
      expect(h.entries).toHaveLength(0);
    });

    it('dual-check STT candidates trigger the question', async () => {
      const r = await h.say('CNG 250', { sttCandidates: [250, 350] });
      expect(r.ui.choices).toEqual([250, 350]);
    });

    it('browser STT alternatives with low confidence trigger the question', async () => {
      const r = await h.say('CNG 250', { alternatives: ['CNG 350'], sttConfidence: 0.5 });
      expect(r.ui.choices).toEqual([250, 350]);
    });
  });

  describe('confirm_large', () => {
    it('₹6,000 asks yes/no; "haan" saves', async () => {
      const ask = await h.say('ride 6000');
      expect(ask.replyKey).toBe('confirm_amount');
      expect(ask.ui).toMatchObject({ pending: 'confirm_large', yesNo: true });
      const yes = await h.say('haan');
      expect(yes.outcome).toBe('saved');
      expect(yes.entry?.amount).toBe(6000);
    });

    it('"nahi" cancels', async () => {
      await h.say('ride 6000');
      const no = await h.say('nahi');
      expect(no.replyKey).toBe('cancelled');
      expect(h.entries).toHaveLength(0);
    });

    it('a new smaller number replaces the amount and saves', async () => {
      await h.say('ride 6000');
      const fixed = await h.say('600');
      expect(fixed.outcome).toBe('saved');
      expect(fixed.entry?.amount).toBe(600);
    });

    it('more than 3× the average (with ≥10 entries) needs confirmation', async () => {
      for (let i = 0; i < 10; i++) {
        await h.say('ride 200');
        h.advance(20_000);
      }
      const r = await h.say('ride 900');
      expect(r.replyKey).toBe('confirm_amount');
    });
  });

  describe('ask_slot', () => {
    it('"CNG dala" asks the amount, then "250" saves', async () => {
      const ask = await h.say('CNG dala');
      expect(ask.replyKey).toBe('ask_amount');
      expect(ask.replyText).toBe('कितने का CNG?');
      const done = await h.say('250');
      expect(done.entry).toMatchObject({ type: 'expense', category: 'cng', amount: 250 });
    });

    it('bare number asks the type; "kamai" saves income', async () => {
      const ask = await h.say('300');
      expect(ask.replyKey).toBe('ask_type');
      const done = await h.say('kamai');
      expect(done.entry).toMatchObject({ type: 'income', amount: 300 });
    });

    it('bare number right after an entry reuses its type', async () => {
      await h.say('ola ride 250');
      h.advance(5_000);
      const r = await h.say('300');
      expect(r.outcome).toBe('saved');
      expect(r.entry).toMatchObject({ type: 'income', category: 'ride', amount: 300, platform: 'ola' });
    });

    it('vendor sale without plate price asks for it, then fixes the amount', async () => {
      const v = makeHarness('vendor', null);
      const sale = await v.say('50 plate gaye');
      expect(sale.entry).toMatchObject({ category: 'sale', qty: 50, amount: 0 });
      expect(sale.replyText).toContain('एक प्लेट कितने की बेचते हैं?');
      const price = await v.say('30');
      expect(price.replyKey).toBe('plate_price_saved');
      expect(v.profile.plate_price).toBe(30);
      expect(v.entries[0].amount).toBe(1500);
    });
  });

  it('pending state expires after 15 s', async () => {
    await h.say('CNG dala');
    h.advance(16_000);
    const r = await h.say('250');
    // treated fresh: a bare number for a driver → ask the type
    expect(r.replyKey).toBe('ask_type');
  });

  it('shows the keypad after 3 failures and resets after a keypad entry', async () => {
    await h.say('the weather is nice');
    await h.say('blah blah');
    const third = await h.say('hmm okay');
    expect(third.replyKey).toBe('keypad_fallback');
    expect(third.ui.showKeypad).toBe(true);
    h.engine.resetFails(DEVICE);
    const next = await h.say('the weather is nice');
    expect(next.replyKey).toBe('unknown');
    expect(next.ui.showKeypad).toBeUndefined();
  });

  it('undo removes the last entry within 10 minutes', async () => {
    await h.say('CNG 250');
    const r = await h.say('galat hai pichla hatao');
    expect(r.replyKey).toBe('undo_done');
    expect(r.replyText).toBe('पिछला 250 CNG हटाया।');
    expect(h.entries).toHaveLength(0);
    const again = await h.say('undo');
    expect(again.replyKey).toBe('undo_nothing');
  });

  it('undo ignores entries older than 10 minutes', async () => {
    await h.say('CNG 250');
    h.advance(11 * 60_000);
    const r = await h.say('undo');
    expect(r.replyKey).toBe('undo_nothing');
  });

  it('loan report → confirm_share → yes gives the share action', async () => {
    const ask = await h.say('loan ke liye record banao');
    expect(ask.replyKey).toBe('loan_ready');
    expect(ask.ui).toMatchObject({ pending: 'confirm_share', yesNo: true, reportUrl: '/api/report.pdf?month=2026-11' });
    const yes = await h.say('haan');
    expect(yes.ui).toMatchObject({ action: 'share_report', reportUrl: '/api/report.pdf?month=2026-11' });
  });
});
