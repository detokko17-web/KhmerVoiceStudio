import type { CleanTextResult } from '../types/studio';

/**
 * Normalizes Khmer Unicode text to prevent robotic TTS pronunciation and broken ligatures:
 * 1. Normalizes Unicode NFC and replaces legacy/invisible control characters.
 * 2. Removes stray zero-width spaces (\u200B) inside Khmer clusters while keeping word breaks readable.
 * 3. Reorders dependent vowels that erroneously precede Coeng subscripts (្ + consonant).
 * 4. Deduplicates stacked Khmer signs (Robat, Bantoc, Musakatoan, Triisap, Nikahit, Reahmuk).
 * 5. Standardizes Khmer punctuation spacing around Khan (។) and Bariyoosan (៕).
 */
export function cleanKhmerText(input: string): CleanTextResult {
  let text = input.normalize('NFC');
  const changes: Array<{ label: string; count: number }> = [];

  const track = (label: string, regex: RegExp, replacer: string | ((...args: string[]) => string)) => {
    let count = 0;
    const next = text.replace(regex, (...args) => {
      count += 1;
      return typeof replacer === 'function' ? replacer(...args) : replacer;
    });
    if (count > 0) {
      changes.push({ label, count });
    }
    text = next;
  };

  // 1. Strip zero-width non-joiner / joiner & stray BOMs
  track('Removed stray zero-width joiners & BOM', /[\uFEFF\u200C\u200D]/g, '');

  // 2. Collapse consecutive zero-width spaces (\u200B) and strip ZWS directly adjacent to subscripts/vowels
  track('Fixed zero-width spaces inside Khmer clusters', /\u200B+([\u17B6-\u17D3\u17D2])/g, '$1');
  track('Collapsed duplicate zero-width spaces', /\u200B{2,}/g, '\u200B');

  // 3. Reorder Khmer vowel placed BEFORE Coeng subscript (e.g. vowel + ្ + consonant -> ្ + consonant + vowel)
  // Dependent vowels: \u17B6-\u17C5, Register shifters: \u17C9-\u17CA, Signs: \u17C6-\u17C8, \u17CB-\u17D1, \u17D3
  track(
    'Reordered vowel placed before Coeng subscript',
    /([\u17B6-\u17C5])(\u17D2[\u1780-\u17A2])/g,
    '$2$1'
  );

  // 4. Reorder register shifters (Musakatoan \u17C9 / Triisap \u17CA) placed after dependent vowel -> before vowel
  track(
    'Fixed register shifter & vowel ordering',
    /([\u17B6-\u17C5])([\u17C9\u17CA])/g,
    '$2$1'
  );

  // 5. Fix common Khmer vowel decomposition: E + AA (\u17C1\u17B6 -> \u17C4 AU) and E + I (\u17C1\u17B8 -> \u17BE OE)
  track('Merged split Khmer E+AA into AU (\u17C4)', /\u17C1\u17B6/g, '\u17C4');
  track('Merged split Khmer E+II into OE (\u17BE)', /\u17C1\u17B8/g, '\u17BE');

  // 6. Deduplicate repeated Khmer vowel signs & diacritics
  track(
    'Removed duplicate Khmer diacritics',
    /([\u17B6-\u17D1\u17D3])\1+/g,
    '$1'
  );

  // 7. Standardize spacing before Khmer Khan (។) and Bariyoosan (៕) and collapse multiple spaces
  track('Normalized spacing before Khmer punctuation', /[ \t]+([\u17D4\u17D5])/g, '$1');
  track('Added clean space after Khmer sentence marks', /([\u17D4\u17D5])(?=[^\s\u17D4\u17D5])/g, '$1 ');
  track('Collapsed excessive whitespace', /[ \t]{2,}/g, ' ');
  track('Normalized excessive blank lines', /\n{3,}/g, '\n\n');

  text = text.trim();

  const khmerChars = (text.match(/[\u1780-\u17FF]/g) || []).length;
  const latinChars = (text.match(/[A-Za-z]/g) || []).length;
  // Approximate spoken words: Khmer averages ~4.2 chars per syllable-word chunk when unspaced
  const latinWords = text
    .replace(/[\u1780-\u17FF]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  const khmerWords = Math.round(khmerChars / 4.2);
  const words = latinWords + khmerWords;
  const estimatedSeconds = words > 0 ? Math.max(2, Math.round((words / 135) * 60)) : 0;

  const totalFixes = changes.reduce((sum, item) => sum + item.count, 0);

  return {
    cleaned: text,
    totalFixes,
    changes,
    stats: {
      khmerChars,
      latinChars,
      words,
      estimatedSeconds,
    },
  };
}
