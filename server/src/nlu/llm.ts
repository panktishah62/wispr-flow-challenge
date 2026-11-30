import { z } from 'zod';
import { config, sarvamKey, spendSarvam } from '../config';
import { INTENTS, type ParsedIntent } from '../types';

const SYSTEM_PROMPT = `You convert one short spoken sentence from an Indian auto driver or street food vendor into JSON.
The sentence may be in Hindi, Marathi, Tamil, Bengali, Gujarati, Kannada, Malayalam, Odia, Punjabi, Telugu or English, often mixed with English. Numbers are already digits.
Intents: income (money earned, e.g. a ride fare), expense (money spent), purchase (vendor bought stock, has item and usually qty),
sale (plates sold), stock_out (an item ran out), summary (asks profit/total; set period today/week/month),
stock_plan (asks what to buy tomorrow), undo (last entry was wrong / delete it), loan_report (wants income record for a loan),
set_plate_price (states the price of one plate), yes, no, choose_first, choose_second, unknown.
Rules: amount is rupees as an integer. qty is a count of plates/kg/litres. Never invent an amount that is not in the sentence.
If unsure, use intent "unknown" and confidence below 0.5. Output only JSON matching the schema.`;

const nullable = (type: string, values?: string[]) =>
  values ? { type: [type, 'null'], enum: [...values, null] } : { type: [type, 'null'] };

const JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['intent', 'amount', 'category', 'item', 'qty', 'unit', 'payment', 'platform', 'period', 'confidence'],
  properties: {
    intent: { type: 'string', enum: [...INTENTS] },
    amount: nullable('integer'),
    category: nullable('string'),
    item: nullable('string'),
    qty: nullable('number'),
    unit: nullable('string', ['plate', 'kg', 'litre', 'piece']),
    payment: nullable('string', ['cash', 'upi']),
    platform: nullable('string', ['uber', 'ola', 'rapido', 'nammayatri', 'direct']),
    period: nullable('string', ['today', 'week', 'month']),
    confidence: { type: 'number' },
  },
};

const LlmIntent = z.object({
  intent: z.enum(INTENTS),
  amount: z.number().nullable().optional(),
  category: z.string().nullable().optional(),
  item: z.string().nullable().optional(),
  qty: z.number().nullable().optional(),
  unit: z.enum(['plate', 'kg', 'litre', 'piece']).nullable().optional(),
  payment: z.enum(['cash', 'upi']).nullable().optional(),
  platform: z.enum(['uber', 'ola', 'rapido', 'nammayatri', 'direct']).nullable().optional(),
  period: z.enum(['today', 'week', 'month']).nullable().optional(),
  confidence: z.number().min(0).max(1),
});

export interface LlmInput {
  text: string;
  role: string | null | undefined;
  lang: string;
  pending: string;
}

const UNKNOWN: ParsedIntent = { intent: 'unknown', confidence: 0, source: 'llm' };

function extractJson(content: string): unknown {
  const cleaned = content
    .replace(/<think>[\s\S]*?<\/think>/g, '')
    .replace(/```(?:json)?/g, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end < start) throw new Error('no json');
  return JSON.parse(cleaned.slice(start, end + 1));
}

async function callOnce(input: LlmInput, format: 'json_schema' | 'json_object', signal: AbortSignal): Promise<Response> {
  const response_format =
    format === 'json_schema'
      ? { type: 'json_schema', json_schema: { name: 'parsed_intent', strict: true, schema: JSON_SCHEMA } }
      : { type: 'json_object' };
  spendSarvam();
  return fetch('https://api.sarvam.ai/v1/chat/completions', {
    method: 'POST',
    signal,
    headers: { 'api-subscription-key': config.sarvamKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'sarvam-105b',
      temperature: 0,
      reasoning_effort: null,
      max_tokens: 200,
      response_format,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        {
          role: 'user',
          content: `role=${input.role ?? 'driver'}; lang=${input.lang}; pending=${input.pending || 'none'}; text=${input.text}`,
        },
      ],
    }),
  });
}

export async function parseWithLlm(input: LlmInput, timeoutMs = 6000): Promise<ParsedIntent> {
  if (!sarvamKey() || !config.llmEnabled) return UNKNOWN;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let format: 'json_schema' | 'json_object' = 'json_schema';
  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      const res = await callOnce(input, format, controller.signal);
      if (!res.ok) {
        if (res.status === 400 && format === 'json_schema') {
          format = 'json_object';
          continue;
        }
        console.warn('[llm] http', res.status, (await res.text()).slice(0, 200));
        return UNKNOWN;
      }
      const body = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const content = body.choices?.[0]?.message?.content ?? '';
      try {
        const parsed = LlmIntent.parse(extractJson(content));
        const out: ParsedIntent = { intent: parsed.intent, confidence: parsed.confidence, source: 'llm' };
        if (parsed.amount != null) out.amount = Math.round(parsed.amount);
        if (parsed.category != null) out.category = parsed.category;
        if (parsed.item != null) out.item = parsed.item;
        if (parsed.qty != null) out.qty = parsed.qty;
        if (parsed.unit != null) out.unit = parsed.unit;
        if (parsed.payment != null) out.payment = parsed.payment;
        if (parsed.platform != null) out.platform = parsed.platform;
        if (parsed.period != null) out.period = parsed.period;
        return out;
      } catch {
        // invalid output: retry once (the loop allows one schema-downgrade plus one retry)
        if (attempt >= 1) return UNKNOWN;
      }
    }
    return UNKNOWN;
  } catch (err) {
    console.warn('[llm] failed', (err as Error).message);
    return UNKNOWN;
  } finally {
    clearTimeout(timer);
  }
}
