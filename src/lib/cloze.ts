import { studyDay } from './studyTime.ts';

type Pair = [string, string];
export type Scene = [Pair[], Pair[]];
export type WordSeed = [string, string, string, Pair[]];
export type Sentence = { sentence: string; english: string; answer: string };
export type Word = {
  key: string;
  gloss: string;
  tip: string;
  sentences: Sentence[];
};
export type Review = Sentence & {
  word: string;
  revision: number;
  result: boolean | null;
  rated_at: string | null;
};

export const intervals = [0, 1, 10, 30, 180] as const;
export const roundSize = 5;

/** Match punctuation, spacing and case edits to the same sentence. */
export function identity(sentence: string) {
  return sentence.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export function splitSentence(row: Sentence) {
  const index = wordIndex(row.sentence, row.answer);
  return [row.sentence.slice(0, index), row.sentence.slice(index + row.answer.length)];
}

export function wordIndex(sentence: string, word: string) {
  if (!word) throw new Error('An answer is required.');
  const text = sentence.toLowerCase();
  const target = word.toLowerCase();
  for (let i = text.indexOf(target); i !== -1; i = text.indexOf(target, i + 1)) {
    if (!/\p{L}/u.test(text[i - 1] ?? '') && !/\p{L}/u.test(text[i + target.length] ?? '')) return i;
  }
  throw new Error('The answer is missing from this sentence.');
}

export function reviewState(history: Review[]) {
  let step = 0;
  let latest: string | null = null;
  for (const row of history) {
    if (row.result === null || !row.rated_at) continue;
    step = row.result ? Math.min(step + 1, intervals.length - 1) : 0;
    latest = row.rated_at;
  }
  if (!latest) return { percent: 0, due: '' };
  const date = new Date(studyDay(Date.parse(latest)));
  date.setUTCDate(date.getUTCDate() + intervals[step]);
  return { percent: step * 25, due: date.toISOString().slice(0, 10) };
}

export function groupHistory(rows: Review[]) {
  const groups = new Map<string, Review[]>();
  for (const row of rows) {
    const history = groups.get(row.word) ?? [];
    history.push(row);
    groups.set(row.word, history);
  }
  for (const history of groups.values()) history.sort((a, b) => a.revision - b.revision);
  return groups;
}

export function planRound(words: Word[], rows: Review[], day: string, reviewOnly = false) {
  const groups = groupHistory(rows);
  const used = new Set(rows.map(r => identity(r.sentence)));
  const ready: { due: string; last: string; attempt: Review }[] = [];
  const fresh: Review[] = [];
  const paused: Review[] = [];
  let mastered = 0;
  let depleted = 0;
  let nextDay = '';
  for (const word of words) {
    const history = groups.get(word.key) ?? [];
    const last = history.at(-1);
    const state = reviewState(history);
    if (state.percent === 100) mastered++;
    // An interrupted prompt is the same attempt, even after a device switch.
    if (last?.result === null) {
      paused.push(last);
      continue;
    }
    if (state.due > day) {
      if (!nextDay || state.due < nextDay) nextDay = state.due;
      continue;
    }
    const sentence = word.sentences.find(s => !used.has(identity(s.sentence)));
    // Never wrap to the first example, even after all the alternatives run out.
    if (!sentence) {
      depleted++;
      continue;
    }
    const attempt = { ...sentence, word: word.key, revision: (last?.revision ?? 0) + 1, result: null, rated_at: null };
    if (last) ready.push({ due: state.due, last: last.rated_at!, attempt });
    else fresh.push(attempt);
  }
  // Oldest due date first. A miss goes behind other words due today.
  ready.sort((a, b) => a.due.localeCompare(b.due) || a.last.localeCompare(b.last));
  const pending = paused.filter(r => !reviewOnly || r.revision > 1);
  return {
    round: [...pending, ...ready.map(r => r.attempt), ...(reviewOnly ? [] : fresh)].slice(0, roundSize),
    reviews: ready.length + paused.filter(r => r.revision > 1).length,
    started: groups.size, mastered, depleted, nextDay,
  };
}
