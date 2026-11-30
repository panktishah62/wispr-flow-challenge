import { config, sarvamKey } from '../config';
import { normalise, type Normalised } from './normalise';
import { parseRules, type RuleContext } from './rules';
import { parseWithLlm } from './llm';
import { CATEGORY_WORDS, ITEM_WORDS } from './lexicon';
import type { Lang, ParsedIntent } from '../types';

export interface ParseContext extends RuleContext {
  lang: Lang;
  pending?: string;
  /** Overrides LLM usage (tests, or when no key). Defaults to config. */
  llm?: boolean;
}

export interface ParseResult {
  parsed: ParsedIntent;
  norm: Normalised;
  nluMs: number;
}

const KNOWN_CATEGORIES = new Set([...Object.keys(CATEGORY_WORDS), 'ride', 'sale', 'stock', 'stock_out', 'other']);
const KNOWN_ITEMS = new Set(Object.keys(ITEM_WORDS));

/** Rules first; the LLM only when rules are not confident (section 7.4). */
export async function parseUtterance(text: string, ctx: ParseContext): Promise<ParseResult> {
  const t0 = Date.now();
  const norm = normalise(text);
  const rules = parseRules(norm, ctx);
  const llmAllowed = ctx.llm ?? (config.llmEnabled && !!sarvamKey());

  if (!llmAllowed || !norm.text || !(rules.confidence === 0 || rules.confidence === 0.5)) {
    return { parsed: rules, norm, nluMs: Date.now() - t0 };
  }

  const llm = await parseWithLlm({ text: norm.text, role: ctx.role, lang: ctx.lang, pending: ctx.pending ?? 'none' });
  if (llm.intent === 'unknown' || llm.confidence <= rules.confidence) {
    return { parsed: rules, norm, nluMs: Date.now() - t0 };
  }

  // Never trust an amount the user did not say.
  const said = new Set(norm.numbers.map((x) => Math.round(x.value)));
  if (llm.amount !== undefined && !said.has(llm.amount)) delete llm.amount;
  if (llm.qty !== undefined && !norm.numbers.some((x) => x.value === llm.qty)) delete llm.qty;
  if (llm.category && !KNOWN_CATEGORIES.has(llm.category)) llm.category = 'other';
  if (llm.item && !KNOWN_ITEMS.has(llm.item)) llm.item = llm.item.toLowerCase();
  // Keep dialog answers to the contexts where they make sense.
  if (['yes', 'no', 'choose_first', 'choose_second'].includes(llm.intent) && !ctx.expecting) {
    return { parsed: rules, norm, nluMs: Date.now() - t0 };
  }
  if (llm.intent === 'income') llm.category = llm.category ?? 'ride';
  if (llm.intent === 'purchase') llm.category = 'stock';
  if (llm.intent === 'sale') llm.category = 'sale';

  return { parsed: llm, norm, nluMs: Date.now() - t0 };
}
