import { describe, expect, it } from 'vitest';
import { normalise } from '../nlu/normalise';

const values = (text: string) => normalise(text).numbers.map((n) => n.value);

describe('number normaliser', () => {
  it.each([
    // Hindi, Roman and Devanagari
    ['teen sau bees', 320],
    ['तीन सौ बीस', 320],
    ['dedh sau', 150],
    ['डेढ़ सौ', 150],
    ['dhai hazaar', 2500],
    ['saade teen sau', 350],
    ['do hazaar paanch sau', 2500],
    ['pachas', 50],
    ['सत्तासी', 87],
    ['निन्यानवे', 99],
    ['ek lakh', 100000],
    ['2 hazaar', 2000],
    // Marathi
    ['दोनशे पन्नास', 250],
    ['तीनशे', 300],
    ['दीडशे', 150],
    ['पंचाहत्तर', null],
    ['पंच्याहत्तर', 75],
    ['शंभर', 100],
    ['अडीचशे', 250],
    // Tamil
    ['முன்னூற்று இருபது', 320],
    ['முன்னூற்றிருபது', 320],
    ['இருநூறு', 200],
    ['இருபத்தைந்து', 25],
    ['ஐநூறு', 500],
    ['இரண்டாயிரம்', 2000],
    ['ஆயிரத்து ஐநூறு', 1500],
    ['நூற்று ஐம்பது', 150],
    // English
    ['three hundred twenty', 320],
    ['twenty five', 25],
    ['one thousand two hundred', 1200],
  ])('%s → %s', (text, expected) => {
    if (expected === null) expect(values(text as string)).toEqual([]);
    else expect(values(text as string)).toEqual([expected]);
  });

  it('removes thousands separators (Indian and Western)', () => {
    expect(values('1,00,000')).toEqual([100000]);
    expect(values('1,450')).toEqual([1450]);
    expect(values('3,20')).toEqual([320]);
  });

  it('converts native digits', () => {
    expect(values('३२०')).toEqual([320]);
    expect(values('௩௨௦')).toEqual([320]);
  });

  it('strips currency words and remembers the amount', () => {
    const n = normalise('₹320 रुपये');
    expect(n.numbers).toHaveLength(1);
    expect(n.numbers[0]).toMatchObject({ value: 320, money: true });
    expect(n.text).toBe('320');
    expect(normalise('rs. 450').numbers[0]).toMatchObject({ value: 450, money: true });
  });

  it('"three twenty" is 320 only next to a money word', () => {
    expect(values('ride three twenty')).toEqual([320]);
    expect(values('three twenty rupees')).toEqual([320]);
    expect(values('three twenty')).toEqual([3, 20]);
  });

  it('keeps separate digit numbers apart', () => {
    expect(values('250 ya 350')).toEqual([250, 350]);
  });

  it('attaches units', () => {
    const n = normalise('aloo 6 kilo 180');
    expect(n.numbers).toEqual([
      expect.objectContaining({ value: 6, unit: 'kg' }),
      expect.objectContaining({ value: 180, unit: undefined }),
    ]);
    expect(normalise('50 plate').numbers[0].unit).toBe('plate');
    expect(normalise('2 लीटर तेल').numbers[0].unit).toBe('litre');
    expect(normalise('dedh kilo').numbers[0]).toMatchObject({ value: 1.5, unit: 'kg' });
  });

  it('replaces number words with digits in the normalised text', () => {
    expect(normalise('Petrol TEEN sau').text).toBe('petrol 300');
    expect(normalise('सीएनजी दो सौ पचास भरा').text).toBe('सीएनजी 250 भरा');
  });

  it('handles Wispr-style formatting', () => {
    expect(values('Uber ride ₹320, cash.')).toEqual([320]);
  });
});
