import { describe, expect, it } from 'vitest';
import { normalise } from '../nlu/normalise';
import { parseRules } from '../nlu/rules';
import { parseUtterance } from '../nlu';
import type { ParsedIntent, Role } from '../types';

function parse(text: string, role: Role | null = null): ParsedIntent {
  return parseRules(normalise(text), { role });
}

describe('rule parser (spec section 14)', () => {
  const cases: Array<[string, Role | null, Partial<ParsedIntent>]> = [
    ['Uber ride 320 cash', null, { intent: 'income', amount: 320, platform: 'uber', payment: 'cash' }],
    ['ola ki ride 3,20', null, { intent: 'income', amount: 320, platform: 'ola' }],
    ['₹450 rapido upi', null, { intent: 'income', amount: 450, platform: 'rapido', payment: 'upi' }],
    ['CNG 250', null, { intent: 'expense', amount: 250, category: 'cng' }],
    ['सीएनजी दो सौ पचास भरा', null, { intent: 'expense', amount: 250, category: 'cng' }],
    ['toll 40', null, { intent: 'expense', amount: 40, category: 'toll' }],
    ['petrol teen sau', null, { intent: 'expense', amount: 300, category: 'petrol' }],
    ['bhai aaj sawari wale ne teen sau bees diye', 'driver', { intent: 'income', amount: 320, category: 'ride' }],
    ['customer ne 200 diye', 'vendor', { intent: 'income', amount: 200, category: 'sale' }],
    ['petrol ke 300 diye', 'driver', { intent: 'expense', amount: 300, category: 'petrol' }],
    ['chai wale ko 20 diye', 'driver', { intent: 'expense', amount: 20 }],
    ['aloo 6 kilo 180 ka liya', 'vendor', { intent: 'purchase', item: 'aloo', qty: 6, unit: 'kg', amount: 180 }],
    ['50 plate gaye', 'vendor', { intent: 'sale', qty: 50 }],
    ['aloo khatam', 'vendor', { intent: 'stock_out', item: 'aloo' }],
    ['aaj kitna bacha', null, { intent: 'summary', period: 'today' }],
    ['is hafte ka hisaab', null, { intent: 'summary', period: 'week' }],
    ['kal kya laun', 'vendor', { intent: 'stock_plan' }],
    ['galat hai pichla hatao', null, { intent: 'undo' }],
    ['loan ke liye record banao', null, { intent: 'loan_report' }],
    ['250 ya 350', 'driver', { ambiguous: [250, 350] }],
    ['300', 'driver', { intent: 'income', amount: 300, confidence: 0.5 }],
    ['भाडं 200 मिळाले', null, { intent: 'income', amount: 200 }],
    ['बटाटा संपला', 'vendor', { intent: 'stock_out', item: 'aloo' }],
    ['आज किती उरले', null, { intent: 'summary', period: 'today' }],
    ['சவாரி 300 கிடைச்சது', null, { intent: 'income', amount: 300 }],
    ['பெட்ரோல் 500', null, { intent: 'expense', amount: 500, category: 'petrol' }],
    ['இன்னைக்கு எவ்வளவு மிச்சம்', null, { intent: 'summary', period: 'today' }],
    ['the weather is nice', null, { intent: 'unknown' }],
  ];

  for (const [text, role, expected] of cases) {
    it(`${text} → ${JSON.stringify(expected)}`, () => {
      expect(parse(text, role)).toMatchObject(expected);
    });
  }

  it('confident results use 0.95, category-only 0.75', () => {
    expect(parse('Uber ride 320 cash').confidence).toBe(0.95);
    expect(parse('CNG 250').confidence).toBe(0.75);
  });

  it('nothing matched → confidence 0', () => {
    expect(parse('the weather is nice').confidence).toBe(0);
  });

  it('"CNG dala" is an expense with the amount missing', () => {
    const p = parse('CNG dala', 'driver');
    expect(p).toMatchObject({ intent: 'expense', category: 'cng' });
    expect(p.amount).toBeUndefined();
  });

  it('"ek plate 30 ka" sets the plate price', () => {
    expect(parse('ek plate 30 ka', 'vendor')).toMatchObject({ intent: 'set_plate_price', amount: 30 });
  });

  it('yes/no/choose only when the dialog expects them', () => {
    expect(parseRules(normalise('haan'), {}).intent).toBe('unknown');
    expect(parseRules(normalise('haan'), { expecting: 'yes_no' }).intent).toBe('yes');
    expect(parseRules(normalise('nahi'), { expecting: 'yes_no' }).intent).toBe('no');
    expect(parseRules(normalise('pehla'), { expecting: 'choice' }).intent).toBe('choose_first');
    expect(parseRules(normalise('doosra'), { expecting: 'choice' }).intent).toBe('choose_second');
  });

  it('"the weather is nice" stays unknown with the LLM disabled', async () => {
    const r = await parseUtterance('the weather is nice', { lang: 'hi', llm: false });
    expect(r.parsed.intent).toBe('unknown');
  });
});
