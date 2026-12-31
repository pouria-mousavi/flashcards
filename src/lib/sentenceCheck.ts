import { sentenceOrders } from '../data/sentenceOrders.ts';
import { isWord, lookup, tokenize } from './wordLookup.ts';

export type SentenceResult = {
  match: 'exact' | 'alternative' | 'miss';
  attempt: string;
};

// Use the very same boundaries for tiles and scoring, including e-bok, tv:n
// and numbers. Punctuation isn't a tile. Swedish letters retain their accents.
export function sentenceWords(sentence: string) {
  const words = tokenize(sentence.normalize('NFC')).flatMap(piece =>
    isWord(piece) ? [piece] : piece.match(/\d+/g) ?? []);
  const initial = words[0];
  if (initial && !['Name', 'Place'].includes(lookup(initial).kind)) words[0] = initial.toLowerCase();
  return words;
}

function matches(attempt: string[], sentence: string) {
  const expected = sentenceWords(sentence);
  return attempt.length === expected.length &&
    expected.every((word, i) => word.toLowerCase() === attempt[i].toLowerCase());
}

export function checkSentence(sentence: string, tiles: string[]): SentenceResult {
  const match = matches(tiles, sentence) ? 'exact'
    : sentenceOrders[sentence]?.some(option => matches(tiles, option)) ? 'alternative' : 'miss';
  return { match, attempt: tiles.join(' ') };
}
