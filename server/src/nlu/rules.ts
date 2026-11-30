import { AGENT_MARKERS, CATEGORY_WORDS, GAS_WORDS, GIVE_WORDS, ITEM_WORDS, PLATFORM_WORDS, findKey, hasAny, hasGroup } from './lexicon';
import { amountsOf, type Normalised } from './normalise';
import type { ParsedIntent, Payment, Platform, Role } from '../types';

export interface RuleContext {
  role?: Role | null;
  /** What the dialog is waiting for, if anything. yes/no/choose are only matched then. */
  expecting?: 'yes_no' | 'choice' | null;
}

export function parseRules(n: Normalised, ctx: RuleContext = {}): ParsedIntent {
  const tokens = n.tokens;
  const has = (g: Parameters<typeof hasGroup>[1]) => hasGroup(tokens, g);

  // ---- slots ----
  let bare = amountsOf(n);
  // "ek ride 300": a spoken "one" next to a real amount is an article, not an amount.
  if (bare.length > 1) bare = bare.filter((x) => !(x.fromWords && x.value === 1));
  const amounts = bare.map((x) => Math.round(x.value)).filter((v) => v > 0);
  const amount = amounts.length === 1 ? amounts[0] : undefined;
  const ambiguous: [number, number] | undefined =
    amounts.length >= 2 && amounts[0] !== amounts[1] ? [amounts[0], amounts[1]] : undefined;
  const sameTwice = amounts.length >= 2 && !ambiguous ? amounts[0] : undefined;
  const amt = amount ?? sameTwice;

  const qtyNum = n.numbers.find((x) => x.unit);
  const qty = qtyNum?.value;
  const unit = qtyNum?.unit;

  const payment: Payment | undefined = has('upi') ? 'upi' : has('cash') ? 'cash' : undefined;
  const platform: Platform | undefined = findKey(tokens, PLATFORM_WORDS);
  const period = has('month') ? 'month' : has('week') ? 'week' : has('today') ? 'today' : undefined;

  let category = findKey(tokens, CATEGORY_WORDS) as string | undefined;
  let item = findKey(tokens, ITEM_WORDS) as string | undefined;
  if (hasAny(tokens, GAS_WORDS)) {
    if (ctx.role === 'vendor') item = item ?? 'gas';
    else category = category ?? 'cng';
  }

  const base = { amount: amt, ambiguous, source: 'rules' as const };

  // ---- dialog answers (only when the dialog is waiting for one) ----
  if (ctx.expecting === 'choice') {
    if (has('choose_first')) return { ...base, intent: 'choose_first', confidence: 0.95 };
    if (has('choose_second')) return { ...base, intent: 'choose_second', confidence: 0.95 };
  }
  if (ctx.expecting) {
    if (has('no')) return { ...base, intent: 'no', confidence: 0.95 };
    if (has('yes')) return { ...base, intent: 'yes', confidence: 0.95 };
  }

  // ---- intents by priority ----
  if (has('undo')) return { intent: 'undo', confidence: 0.95, source: 'rules' };
  if (has('loan_report')) return { intent: 'loan_report', confidence: 0.95, source: 'rules' };
  if (has('summary')) return { intent: 'summary', period: period ?? 'today', confidence: 0.95, source: 'rules' };
  if (has('stock_plan')) return { intent: 'stock_plan', confidence: 0.95, source: 'rules' };

  if (amt !== undefined) {
    const platePriceWords = has('plate_price');
    const onePlate = unit === 'plate' && qty === 1 && has('plate_price_marker') && !has('sale');
    if (platePriceWords || onePlate) return { intent: 'set_plate_price', amount: amt, confidence: 0.95, source: 'rules' };
  }

  if (has('stock_out')) return { intent: 'stock_out', item, confidence: 0.95, source: 'rules' };

  const saleSlots = { ...base, item, qty, unit: unit ?? (qty !== undefined ? 'plate' : undefined), payment: payment ?? 'cash' };
  if (has('sale')) return { ...saleSlots, intent: 'sale', category: 'sale', confidence: 0.95 };

  const purchaseKw = has('purchase');
  if (purchaseKw) {
    if (item) {
      return { ...base, intent: 'purchase', category: 'stock', item, qty, unit, payment: payment ?? 'cash', confidence: 0.95 };
    }
    if (category) return { ...base, intent: 'expense', category, payment: payment ?? 'cash', confidence: 0.95 };
  }

  if (unit === 'plate' && qty !== undefined && ctx.role !== 'driver') {
    return { ...saleSlots, intent: 'sale', category: 'sale', confidence: 0.75 };
  }

  if (item && (amt !== undefined || ambiguous || qty !== undefined || purchaseKw)) {
    return {
      ...base,
      intent: 'purchase',
      category: 'stock',
      item,
      qty,
      unit,
      payment: payment ?? 'cash',
      confidence: purchaseKw ? 0.95 : 0.75,
    };
  }

  const gaveOnly = tokens.some((t) => GIVE_WORDS.has(t)) && !hasGroup(tokens.filter((t) => !GIVE_WORDS.has(t)), 'expense');
  const givenToUser = gaveOnly && !category && (tokens.some((t) => AGENT_MARKERS.has(t)) || has('income'));
  if (givenToUser) {
    const slots = { ...base, category: ctx.role === 'vendor' ? 'sale' : 'ride', platform: platform ?? ('direct' as const), payment: payment ?? 'cash' };
    return { ...slots, intent: 'income', confidence: has('income') ? 0.95 : 0.75 };
  }

  if (has('expense')) {
    return { ...base, intent: 'expense', category: category ?? 'other', payment: payment ?? 'cash', confidence: 0.95 };
  }
  if (category) return { ...base, intent: 'expense', category, payment: payment ?? 'cash', confidence: 0.75 };

  const incomeSlots = { ...base, category: 'ride', platform: platform ?? ('direct' as const), payment: payment ?? 'cash' };
  if (has('income')) return { ...incomeSlots, intent: 'income', confidence: 0.95 };
  if (platform) return { ...incomeSlots, intent: 'income', confidence: 0.75 };

  if (purchaseKw) {
    return { ...base, intent: 'purchase', category: 'stock', qty, unit, payment: payment ?? 'cash', confidence: 0.75 };
  }

  if (amt !== undefined || ambiguous) {
    if (ctx.role === 'driver') return { ...incomeSlots, intent: 'income', payment: payment ?? 'cash', confidence: 0.5, bare: true };
    return { ...base, intent: 'unknown', payment, confidence: 0.5, bare: true };
  }

  return { intent: 'unknown', confidence: 0, source: 'rules' };
}
