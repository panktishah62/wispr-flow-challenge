// Code point of native zero for each Indic script; digits 0–9 follow it contiguously.
const DIGIT_ZEROS = [
  0x0966, // Devanagari
  0x09e6, // Bengali
  0x0a66, // Gurmukhi
  0x0ae6, // Gujarati
  0x0b66, // Odia
  0x0be6, // Tamil
  0x0c66, // Telugu
  0x0ce6, // Kannada
  0x0d66, // Malayalam
];
const NATIVE_DIGITS: Record<string, string> = {};
for (const zero of DIGIT_ZEROS) for (let i = 0; i < 10; i++) NATIVE_DIGITS[String.fromCharCode(zero + i)] = String(i);
const NATIVE_DIGIT_RE = new RegExp(`[${DIGIT_ZEROS.map((z) => `\\u${z.toString(16).padStart(4, '0')}-\\u${(z + 9).toString(16).padStart(4, '0')}`).join('')}]`, 'g');

/**
 * Canonical form used for both input text and lexicon keys:
 * NFC, lowercase Latin, nukta removed, chandrabindu folded to anusvara,
 * zero-width joiners removed, native digits converted to ASCII.
 */
export function fold(input: string): string {
  return input
    .normalize('NFC')
    .normalize('NFD')
    .replace(/[\u093C\u09BC\u0A3C\u0ABC\u0B3C\u0CBC]/g, '') // nukta in Devanagari, Bengali, Gurmukhi, Gujarati, Odia, Kannada
    .normalize('NFC')
    .replace(/\u0901/g, '\u0902') // chandrabindu → anusvara (हाँ → हां)
    .replace(/[\u0981\u0B01]/g, '') // Bengali/Odia chandrabindu (হ্যাঁ → হ্যা)
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(NATIVE_DIGIT_RE, (d) => NATIVE_DIGITS[d] ?? d)
    .toLowerCase();
}

export function isLatin(token: string): boolean {
  return /^[a-z0-9.'&-]+$/.test(token);
}

/** Split folded text into tokens; separates digits from letters and strips punctuation (keeps decimals). */
export function tokenize(folded: string): string[] {
  let s = folded
    .replace(/₹/g, ' ₹ ')
    .replace(/(\d),(?=\d)/g, '$1') // 1,450 → 1450 ; 1,00,000 → 100000 ; 3,20 → 320
    .replace(/[,!?।॥;:"“”‘’()[\]{}/\\|*+=_~`<>]/g, ' ')
    .replace(/(\d)\.(?=\d)/g, '$1\u0000') // protect decimal points
    .replace(/\./g, ' ')
    .replace(/\u0000/g, '.')
    .replace(/-/g, ' ');
  s = s.replace(/(\d)(?=[^\d\s.])/g, '$1 ').replace(/([^\d\s.])(?=\d)/g, '$1 ');
  return s.split(/\s+/).filter(Boolean);
}

/** Does a spoken token match a lexicon keyword token? */
export function tokenMatches(tok: string, kw: string): boolean {
  if (tok === kw) return true;
  if (isLatin(kw)) return tok === `${kw}s` || tok === `${kw}es`;
  // Indic words often carry suffixes (पेट्रोलला, சவாரிக்கு); allow prefix match for longer keywords.
  return kw.length >= 4 && tok.startsWith(kw);
}

/** Index of the first occurrence of the phrase (array of keyword tokens) in tokens, or -1. */
export function findPhrase(tokens: string[], phrase: string[]): number {
  outer: for (let i = 0; i + phrase.length <= tokens.length; i++) {
    for (let j = 0; j < phrase.length; j++) {
      if (!tokenMatches(tokens[i + j], phrase[j])) continue outer;
    }
    return i;
  }
  return -1;
}
