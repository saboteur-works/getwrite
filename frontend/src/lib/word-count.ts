/** A token is a word when it holds a letter or digit of any script, or `_`. */
const WORD_CHARACTER = /[\p{L}\p{N}_]/u;

/**
 * Letters and digits of the scripts written without spaces between words.
 * Hangul is not listed: Korean separates words with spaces.
 */
const UNSPACED_CHARACTER =
  /(?=[\p{L}\p{N}])[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}\p{sc=Thai}\p{sc=Lao}\p{sc=Khmer}\p{sc=Myanmar}]/gu;

/**
 * The words of `text`, in order: whitespace-separated tokens that hold a word
 * character. A run of text written without spaces (Chinese, Japanese, Thai)
 * is one token; a rule for splitting such runs belongs here.
 */
export function tokenizeWords(text: string): string[] {
  if (!text || !text.trim()) return [];
  return text
    .trim()
    .split(/\s+/)
    .filter((token) => WORD_CHARACTER.test(token));
}

export function countWords(text: string): number {
  return tokenizeWords(text).length;
}

/**
 * How much text there is, for judging how much a change removes: the words,
 * with every character of a script written without spaces counted by itself.
 * Equal to {@link countWords} for text that has no such character. Not a word
 * count: never show it to the writer.
 */
export function measureTextSize(text: string): number {
  const unspaced = text.match(UNSPACED_CHARACTER)?.length ?? 0;
  if (unspaced === 0) return countWords(text);
  return unspaced + countWords(text.replace(UNSPACED_CHARACTER, " "));
}
