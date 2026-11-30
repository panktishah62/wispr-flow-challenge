import { amountsOf, normalise } from '../nlu/normalise';
import type { ParseContext, ParseResult } from '../nlu';
import type { NewEntry } from '../db';
import type { StockPlan } from '../logic/stockPlan';
import {
  categoryName,
  formatQty,
  itemName,
  periodWord,
  reply,
  unitName,
  weekdayName,
  type ReplyKey,
} from '../replies/templates';
import type { Entry, Intent, Lang, Payment, Period, Profile, Role, Totals, Unit } from '../types';

export const PENDING_TTL_MS = 15_000;
export const UNDO_WINDOW_MS = 10 * 60_000;
export const KEYPAD_AFTER_FAILS = 3;
const LOW_CONFIDENCE = 0.7;

export interface Draft {
  intent: 'income' | 'expense' | 'purchase' | 'sale' | 'unknown';
  amount?: number;
  category?: string;
  item?: string;
  qty?: number;
  unit?: Unit;
  payment?: Payment;
  platform?: string;
  /** What the user said when this draft was first created. */
  transcript?: string;
}

export type Pending =
  | { kind: 'none' }
  | { kind: 'choose_amount'; candidates: [number, number]; draft: Draft; repeated?: boolean }
  | { kind: 'confirm_large'; draft: Draft }
  | { kind: 'ask_slot'; slot: 'amount' | 'type' | 'plate_price'; draft: Draft; entryId?: string }
  | { kind: 'confirm_share'; reportUrl: string };

export type Outcome = 'saved' | 'asked' | 'cancelled' | 'unknown' | 'noisy' | 'no_speech' | 'answered';

export interface TurnInput {
  deviceId: string;
  lang: Lang;
  transcript: string;
  alternatives?: string[];
  /** Two differing amounts from the dual STT check. */
  sttCandidates?: [number, number];
  /** Top-result confidence from the browser recogniser. */
  sttConfidence?: number;
  rmsDb?: number;
  clientTs?: string;
  sttProvider?: string | null;
}

export interface TurnUi {
  pending: Pending['kind'];
  choices?: [number, number];
  yesNo?: boolean;
  showKeypad?: boolean;
  vibrate?: number[];
  action?: 'share_report';
  reportUrl?: string;
}

export interface TurnResult {
  intent: Intent;
  replyKey: ReplyKey;
  replyText: string;
  entry?: Entry;
  deleted?: boolean;
  ui: TurnUi;
  outcome: Outcome;
  nluSource: 'rules' | 'llm' | null;
  confidence: number | null;
  nluMs: number;
}

export interface DialogDeps {
  now(): number;
  today(): string;
  getProfile(deviceId: string): Profile | null;
  setPlatePrice(deviceId: string, price: number): void;
  insertEntry(deviceId: string, e: NewEntry): Entry;
  updateEntryAmount(deviceId: string, entryId: string, amount: number): Entry | null;
  lastEntry(deviceId: string): Entry | null;
  deleteEntry(deviceId: string, entryId: string): boolean;
  todayTotals(deviceId: string): Totals & { plates: number };
  averageAmount(deviceId: string, type: 'income' | 'expense'): { avg: number; count: number };
  compareWithYesterday(deviceId: string): { diff: number; more: boolean } | null;
  periodTotals(deviceId: string, period: Period): Totals;
  stockPlan(deviceId: string): StockPlan;
  parse(text: string, ctx: ParseContext): Promise<ParseResult>;
  largeAmountLimit(): number;
}

interface DeviceState {
  pending: Pending;
  pendingAt: number;
  failCount: number;
}

const NONE: Pending = { kind: 'none' };

/** SQLite datetime('now') is "YYYY-MM-DD HH:MM:SS" in UTC. */
function createdAtMs(e: Entry): number {
  const raw = e.created_at.includes('T') ? e.created_at : `${e.created_at.replace(' ', 'T')}Z`;
  return new Date(raw).getTime();
}

export class DialogEngine {
  private states = new Map<string, DeviceState>();

  constructor(private deps: DialogDeps) {}

  state(deviceId: string): DeviceState {
    let st = this.states.get(deviceId);
    if (!st) {
      st = { pending: NONE, pendingAt: 0, failCount: 0 };
      this.states.set(deviceId, st);
    }
    if (st.pending.kind !== 'none' && this.deps.now() - st.pendingAt > PENDING_TTL_MS) st.pending = NONE;
    return st;
  }

  /** Called after a keypad entry. */
  resetFails(deviceId: string): void {
    const st = this.state(deviceId);
    st.failCount = 0;
    st.pending = NONE;
  }

  clear(deviceId: string): void {
    this.states.delete(deviceId);
  }

  async handle(inp: TurnInput): Promise<TurnResult> {
    const st = this.state(inp.deviceId);
    const turn = new Turn(this.deps, st, inp);
    return turn.run();
  }
}

class Turn {
  private profile: Profile | null;
  private role: Role | null;
  private lang: Lang;
  private nluSource: 'rules' | 'llm' | null = null;
  private confidence: number | null = null;
  private nluMs = 0;
  private normAmounts: number[] = [];

  constructor(
    private deps: DialogDeps,
    private st: DeviceState,
    private inp: TurnInput,
  ) {
    this.profile = deps.getProfile(inp.deviceId);
    this.role = this.profile?.role ?? null;
    this.lang = inp.lang;
  }

  // ---------- helpers ----------

  private setPending(p: Pending): void {
    if ('draft' in p && !p.draft.transcript) p.draft = { ...p.draft, transcript: this.inp.transcript };
    this.st.pending = p;
    this.st.pendingAt = this.deps.now();
  }

  private ui(extra: Partial<TurnUi> = {}): TurnUi {
    const p = this.st.pending;
    const ui: TurnUi = { pending: p.kind };
    if (p.kind === 'choose_amount') ui.choices = p.candidates;
    if (p.kind === 'confirm_large' || p.kind === 'confirm_share') ui.yesNo = true;
    if (p.kind === 'confirm_share') ui.reportUrl = p.reportUrl;
    return { ...ui, ...extra };
  }

  private result(
    intent: Intent,
    key: ReplyKey,
    outcome: Outcome,
    opts: { vars?: Record<string, string | number | undefined>; text?: string; entry?: Entry; deleted?: boolean; ui?: Partial<TurnUi> } = {},
  ): TurnResult {
    if (outcome === 'saved' || outcome === 'answered') this.st.failCount = 0;
    return {
      intent,
      replyKey: key,
      replyText: opts.text ?? reply(this.lang, key, opts.vars),
      entry: opts.entry,
      deleted: opts.deleted,
      ui: this.ui(opts.ui),
      outcome,
      nluSource: this.nluSource,
      confidence: this.confidence,
      nluMs: this.nluMs,
    };
  }

  private fail(intent: Intent, key: ReplyKey, outcome: Outcome, ui: Partial<TurnUi> = {}): TurnResult {
    this.st.failCount++;
    if (this.st.failCount >= KEYPAD_AFTER_FAILS) {
      this.st.pending = NONE;
      return this.result(intent, 'keypad_fallback', outcome, { ui: { ...ui, showKeypad: true } });
    }
    return this.result(intent, key, outcome, { ui });
  }

  private async parse(text: string, expecting: ParseContext['expecting']): Promise<ParseResult> {
    const pr = await this.deps.parse(text, {
      lang: this.lang,
      role: this.role,
      expecting,
      pending: this.st.pending.kind,
    });
    this.nluSource = pr.parsed.source;
    this.confidence = pr.parsed.confidence;
    this.nluMs += pr.nluMs;
    this.normAmounts = pr.norm.numbers.filter((n) => !n.unit).map((n) => Math.round(n.value));
    return pr;
  }

  // ---------- main ----------

  async run(): Promise<TurnResult> {
    const text = (this.inp.transcript ?? '').trim();

    // 1. No speech or noise.
    if (!text) {
      const noisy = this.inp.rmsDb !== undefined && this.inp.rmsDb > -20;
      return noisy
        ? this.fail('unknown', 'noisy', 'noisy', { vibrate: [80, 60, 80] })
        : this.fail('unknown', 'no_speech', 'no_speech');
    }

    // 2. Pending state.
    const pending = this.st.pending;
    if (pending.kind !== 'none') {
      const expecting = pending.kind === 'choose_amount' ? 'choice' : 'yes_no';
      const pr = await this.parse(text, expecting);
      const handled = this.handlePending(pending, pr);
      if (handled) return handled;
      this.st.pending = NONE;
      const reparsed = ['yes', 'no', 'choose_first', 'choose_second'].includes(pr.parsed.intent)
        ? await this.parse(text, null)
        : pr;
      return this.fresh(reparsed);
    }

    // 3. Parse.
    return this.fresh(await this.parse(text, null));
  }

  private handlePending(p: Pending, pr: ParseResult): TurnResult | null {
    const parsed = pr.parsed;
    const amount = parsed.amount;

    switch (p.kind) {
      case 'choose_amount': {
        let chosen: number | undefined;
        if (parsed.intent === 'choose_first') chosen = p.candidates[0];
        else if (parsed.intent === 'choose_second') chosen = p.candidates[1];
        else chosen = this.normAmounts.find((n) => p.candidates.includes(n));
        if (chosen !== undefined) {
          this.st.pending = NONE;
          return this.finalize({ ...p.draft, amount: chosen }, { candidates: false, confidence: false, large: false });
        }
        if (parsed.intent === 'no' || p.repeated) {
          this.st.pending = NONE;
          return this.result('no', 'cancelled', 'cancelled');
        }
        this.setPending({ ...p, repeated: true });
        return this.result('unknown', 'choose_amount', 'asked', { vars: { a: p.candidates[0], b: p.candidates[1] } });
      }

      case 'confirm_large': {
        if (amount !== undefined && amount !== p.draft.amount) {
          this.st.pending = NONE;
          return this.finalize({ ...p.draft, amount }, { candidates: false, confidence: false, large: true });
        }
        if (parsed.intent === 'yes') {
          this.st.pending = NONE;
          return this.save(p.draft);
        }
        if (parsed.intent === 'no') {
          this.st.pending = NONE;
          return this.result('no', 'cancelled', 'cancelled');
        }
        return null;
      }

      case 'ask_slot': {
        if (p.slot === 'amount') {
          const a = amount ?? parsed.ambiguous?.[0] ?? this.normAmounts[0];
          if (a !== undefined && a > 0) {
            this.st.pending = NONE;
            return this.finalize({ ...p.draft, amount: a }, { candidates: !!parsed.ambiguous, confidence: false, large: true, ambiguous: parsed.ambiguous });
          }
          if (parsed.intent === 'no') {
            this.st.pending = NONE;
            return this.result('no', 'cancelled', 'cancelled');
          }
          return null;
        }
        if (p.slot === 'type') {
          let draft: Draft | null = null;
          const yesMeansIncome = parsed.intent === 'yes' && this.role !== 'vendor';
          if (parsed.intent === 'income' || yesMeansIncome) {
            draft = { ...p.draft, intent: 'income', category: 'ride', platform: parsed.platform ?? p.draft.platform ?? 'direct', payment: parsed.payment ?? p.draft.payment ?? 'cash' };
          } else if (parsed.intent === 'expense') {
            draft = { ...p.draft, intent: 'expense', category: parsed.category ?? 'other', payment: parsed.payment ?? p.draft.payment ?? 'cash' };
          } else if (parsed.intent === 'purchase') {
            draft = { ...p.draft, intent: 'purchase', category: 'stock', item: parsed.item, qty: parsed.qty, unit: parsed.unit };
          } else if (parsed.intent === 'sale') {
            draft = { ...p.draft, intent: 'sale', category: 'sale', qty: parsed.qty ?? p.draft.qty };
          } else if (parsed.intent === 'no') {
            this.st.pending = NONE;
            return this.result('no', 'cancelled', 'cancelled');
          }
          if (!draft) return null;
          if (amount !== undefined) draft.amount = amount;
          this.st.pending = NONE;
          return this.finalize(draft, { candidates: false, confidence: false, large: true });
        }
        // plate_price
        const price = amount ?? this.normAmounts[0];
        if (price !== undefined && price > 0) {
          this.st.pending = NONE;
          return this.applyPlatePrice(price, p.entryId);
        }
        if (parsed.intent === 'no') {
          this.st.pending = NONE;
          return this.result('no', 'cancelled', 'cancelled');
        }
        return null;
      }

      case 'confirm_share': {
        if (parsed.intent === 'yes') {
          this.st.pending = NONE;
          return this.result('yes', 'share_ok', 'answered', { ui: { action: 'share_report', reportUrl: p.reportUrl } });
        }
        if (parsed.intent === 'no') {
          this.st.pending = NONE;
          return this.result('no', 'cancelled', 'cancelled');
        }
        return null;
      }
    }
    return null;
  }

  private fresh(pr: ParseResult): TurnResult {
    const p = pr.parsed;
    this.nluSource = p.source;
    this.confidence = p.confidence;

    switch (p.intent) {
      case 'income':
      case 'expense':
      case 'purchase':
      case 'sale': {
        const draft: Draft = {
          intent: p.intent,
          amount: p.amount,
          category: p.category,
          item: p.item,
          qty: p.qty,
          unit: p.unit,
          payment: p.payment,
          platform: p.platform,
        };
        if (p.bare) return this.bare(draft, p.ambiguous);
        return this.finalize(draft, { candidates: true, confidence: true, large: true, ambiguous: p.ambiguous, parsedConfidence: p.confidence });
      }
      case 'stock_out': {
        const entry = this.deps.insertEntry(this.inp.deviceId, {
          ...this.meta(),
          type: 'event',
          category: 'stock_out',
          item: p.item ?? null,
        });
        return this.result('stock_out', 'stock_out_saved', 'saved', { entry, vars: { item: itemName(this.lang, p.item) } });
      }
      case 'summary':
        return this.summary(p.period ?? 'today');
      case 'stock_plan':
        return this.stockPlan();
      case 'undo':
        return this.undo();
      case 'loan_report': {
        const month = this.deps.today().slice(0, 7);
        const reportUrl = `/api/report.pdf?month=${month}`;
        this.setPending({ kind: 'confirm_share', reportUrl });
        return this.result('loan_report', 'loan_ready', 'asked', { ui: { reportUrl } });
      }
      case 'set_plate_price':
        if (p.amount) return this.applyPlatePrice(p.amount);
        return this.fail('unknown', 'unknown', 'unknown');
      case 'unknown':
        if (p.bare && (p.amount !== undefined || p.ambiguous)) {
          return this.bare({ intent: 'unknown', amount: p.amount, payment: p.payment }, p.ambiguous);
        }
        return this.fail('unknown', 'unknown', 'unknown');
      default:
        // yes / no / choose_* with nothing pending
        return this.fail('unknown', 'unknown', 'unknown');
    }
  }

  /** A number with no keyword: reuse the previous entry's type if it was within 15 s, else ask. */
  private bare(draft: Draft, ambiguous?: [number, number]): TurnResult {
    const last = this.deps.lastEntry(this.inp.deviceId);
    const recent = last && last.type !== 'event' && this.deps.now() - createdAtMs(last) <= PENDING_TTL_MS;
    if (recent && last) {
      const intent: Draft['intent'] =
        last.type === 'income' ? (last.category === 'sale' ? 'sale' : 'income') : last.category === 'stock' ? 'purchase' : 'expense';
      const next: Draft = {
        intent,
        amount: draft.amount,
        category: last.category,
        platform: last.platform ?? undefined,
        payment: draft.payment ?? last.payment ?? 'cash',
        item: intent === 'purchase' ? (last.item ?? undefined) : undefined,
      };
      return this.finalize(next, { candidates: true, confidence: false, large: true, ambiguous });
    }
    return this.finalize({ ...draft, intent: 'unknown' }, { candidates: true, confidence: false, large: false, ambiguous });
  }

  private altCandidates(amount: number | undefined): [number, number] | undefined {
    if (amount === undefined) return undefined;
    if (this.inp.sttCandidates && this.inp.sttCandidates[0] !== this.inp.sttCandidates[1]) return this.inp.sttCandidates;
    const conf = this.inp.sttConfidence;
    if (conf === undefined || conf >= LOW_CONFIDENCE || !this.inp.alternatives?.length) return undefined;
    for (const alt of this.inp.alternatives) {
      const a = amountsOf(normalise(alt))[0];
      if (a && Math.round(a.value) !== amount) return [amount, Math.round(a.value)];
    }
    return undefined;
  }

  private needsLargeConfirm(d: Draft): boolean {
    if (!d.amount) return false;
    if (d.amount > this.deps.largeAmountLimit()) return true;
    const type = d.intent === 'income' || d.intent === 'sale' ? 'income' : 'expense';
    const { avg, count } = this.deps.averageAmount(this.inp.deviceId, type);
    return count >= 10 && avg > 0 && d.amount > 3 * avg;
  }

  /** Section 8 step 4: ambiguity checks, then save. */
  private finalize(
    draft: Draft,
    checks: { candidates: boolean; confidence: boolean; large: boolean; ambiguous?: [number, number]; parsedConfidence?: number },
  ): TurnResult {
    if (checks.candidates) {
      const cands = checks.ambiguous ?? this.altCandidates(draft.amount);
      if (cands) {
        this.setPending({ kind: 'choose_amount', candidates: cands, draft });
        return this.result('unknown', 'choose_amount', 'asked', { vars: { a: cands[0], b: cands[1] } });
      }
    }

    if (draft.intent === 'unknown') {
      if (draft.amount === undefined) return this.fail('unknown', 'unknown', 'unknown');
      this.setPending({ kind: 'ask_slot', slot: 'type', draft });
      return this.result('unknown', 'ask_type', 'asked');
    }

    if (checks.confidence && draft.amount !== undefined && (checks.parsedConfidence ?? 1) < LOW_CONFIDENCE) {
      this.setPending({ kind: 'confirm_large', draft });
      return this.result(draft.intent, 'confirm_amount', 'asked', { vars: { amount: draft.amount } });
    }

    if (checks.large && this.needsLargeConfirm(draft)) {
      this.setPending({ kind: 'confirm_large', draft });
      return this.result(draft.intent, 'confirm_amount', 'asked', { vars: { amount: draft.amount } });
    }

    if (draft.amount === undefined && draft.intent !== 'sale') {
      this.setPending({ kind: 'ask_slot', slot: 'amount', draft });
      const label =
        draft.intent === 'purchase' ? itemName(this.lang, draft.item) : categoryName(this.lang, draft.category ?? (draft.intent === 'income' ? 'ride' : 'other'));
      return this.result(draft.intent, 'ask_amount', 'asked', { vars: { category: label } });
    }

    return this.save(draft);
  }

  private meta(d?: Draft): Pick<NewEntry, 'ts' | 'transcript' | 'stt_provider' | 'nlu_source' | 'input_mode'> {
    const now = this.inp.transcript;
    return {
      ts: this.inp.clientTs,
      transcript: d?.transcript && d.transcript !== now ? `${d.transcript} → ${now}` : now,
      stt_provider: this.inp.sttProvider ?? null,
      nlu_source: this.nluSource,
      input_mode: 'voice',
    };
  }

  private save(d: Draft): TurnResult {
    const id = this.inp.deviceId;
    const L = this.lang;
    switch (d.intent) {
      case 'income': {
        const entry = this.deps.insertEntry(id, {
          ...this.meta(d),
          type: 'income',
          category: d.category && d.category !== 'other' ? d.category : 'ride',
          amount: d.amount,
          platform: d.platform ?? 'direct',
          payment: d.payment ?? 'cash',
        });
        const t = this.deps.todayTotals(id);
        return this.result('income', 'income_saved', 'saved', { entry, vars: { amount: d.amount, todayIncome: t.income } });
      }
      case 'expense': {
        const entry = this.deps.insertEntry(id, {
          ...this.meta(d),
          type: 'expense',
          category: d.category ?? 'other',
          amount: d.amount,
          payment: d.payment ?? 'cash',
        });
        return this.result('expense', 'expense_saved', 'saved', {
          entry,
          vars: { amount: d.amount, category: categoryName(L, d.category ?? 'other') },
        });
      }
      case 'purchase': {
        const entry = this.deps.insertEntry(id, {
          ...this.meta(d),
          type: 'expense',
          category: 'stock',
          item: d.item ?? null,
          qty: d.qty ?? null,
          unit: d.unit ?? null,
          amount: d.amount,
          payment: d.payment ?? 'cash',
        });
        return this.result('purchase', 'purchase_saved', 'saved', {
          entry,
          vars: { qty: formatQty(d.qty), unit: unitName(L, d.unit), item: itemName(L, d.item), amount: d.amount },
        });
      }
      case 'sale': {
        const price = this.profile?.plate_price ?? null;
        let qty = d.qty;
        let amount = d.amount;
        if (amount === undefined && qty !== undefined && price) amount = Math.round(qty * price);
        if (qty === undefined && amount !== undefined && price) qty = Math.round((amount / price) * 10) / 10;
        const entry = this.deps.insertEntry(id, {
          ...this.meta(d),
          type: 'income',
          category: 'sale',
          item: d.item ?? null,
          qty: qty ?? null,
          unit: qty !== undefined ? 'plate' : null,
          amount: amount ?? 0,
          payment: d.payment ?? 'cash',
        });
        const t = this.deps.todayTotals(id);
        const saleText = reply(L, 'sale_saved', { qty: formatQty(qty ?? 0), todayPlates: formatQty(t.plates) });
        if (amount === undefined && !price) {
          this.setPending({ kind: 'ask_slot', slot: 'plate_price', draft: d, entryId: entry.id });
          return this.result('sale', 'ask_plate_price', 'saved', { entry, text: `${saleText} ${reply(L, 'ask_plate_price')}` });
        }
        return this.result('sale', 'sale_saved', 'saved', { entry, text: saleText });
      }
      default:
        return this.fail('unknown', 'unknown', 'unknown');
    }
  }

  private applyPlatePrice(price: number, saleEntryId?: string): TurnResult {
    this.deps.setPlatePrice(this.inp.deviceId, price);
    let entry: Entry | undefined;
    if (saleEntryId) {
      const last = this.deps.lastEntry(this.inp.deviceId);
      if (last && last.id === saleEntryId && last.qty) {
        entry = this.deps.updateEntryAmount(this.inp.deviceId, saleEntryId, last.qty * price) ?? undefined;
      }
    }
    return this.result('set_plate_price', 'plate_price_saved', 'saved', { entry, vars: { amount: price } });
  }

  private summary(period: Period): TurnResult {
    const t = this.deps.periodTotals(this.inp.deviceId, period);
    let compare = '';
    if (period === 'today') {
      const c = this.deps.compareWithYesterday(this.inp.deviceId);
      if (c && c.diff > 0) compare = reply(this.lang, c.more ? 'compare_more' : 'compare_less', { diff: c.diff });
    }
    return this.result('summary', 'summary', 'answered', {
      vars: { periodWord: periodWord(this.lang, period), income: t.income, expense: t.expense, profit: t.profit, compare },
    });
  }

  private stockPlan(): TurnResult {
    const plan = this.deps.stockPlan(this.inp.deviceId);
    if (!plan.enoughData || plan.items.length === 0) return this.result('stock_plan', 'stock_plan_no_data', 'answered');
    const items = plan.items
      .map((i) => `${formatQty(i.qty)} ${unitName(this.lang, i.unit)} ${itemName(this.lang, i.item)}`.replace(/\s+/g, ' ').trim())
      .join(', ');
    return this.result('stock_plan', 'stock_plan', 'answered', { vars: { weekday: weekdayName(this.lang, plan.weekday), items } });
  }

  private undo(): TurnResult {
    const last = this.deps.lastEntry(this.inp.deviceId);
    if (!last || this.deps.now() - createdAtMs(last) > UNDO_WINDOW_MS) {
      return this.result('undo', 'undo_nothing', 'answered');
    }
    this.deps.deleteEntry(this.inp.deviceId, last.id);
    const label = last.item ? itemName(this.lang, last.item) : categoryName(this.lang, last.category);
    return this.result('undo', 'undo_done', 'saved', {
      entry: last,
      deleted: true,
      vars: { amount: last.amount || undefined, category: label },
    });
  }
}
