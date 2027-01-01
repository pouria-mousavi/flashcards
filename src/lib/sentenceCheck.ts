import { sentenceOrders } from '../data/sentenceOrders.ts';
import { isWord, lookup, tokenize } from './wordLookup.ts';

export type SentenceResult = {
  match: 'exact' | 'different-order' | 'miss';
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
  if (matches(tiles, sentence)) return { match: 'exact', attempt: sentence };
  // Recognise a valid translation for feedback without awarding the exercise.
  // The target order is paired with the English prompt in the course data.
  const alternative = sentenceOrders[sentence]?.find(option => matches(tiles, option));
  if (alternative) return { match: 'different-order', attempt: alternative };
  return { match: 'miss', attempt: tiles.join(' ') };
}
