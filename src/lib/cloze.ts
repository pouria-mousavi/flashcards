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
  skip_state?: 'known' | 'restored' | null;
};

export const intervals = [0, 1, 10, 30, 180] as const;
export const roundSize = 5;
export const dailyGoal = 20;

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
  let due = '';
  for (const row of history) {
    if (row.result === null || !row.rated_at || row.skip_state) continue;
    const day = studyDay(Date.parse(row.rated_at));
    // Optional early recall earns daily credit but can't push out a review.
    // A miss still needs a same-day retry. Use the server's rating date so
    // an interrupted card answered on its due day counts as a normal review.
    if (row.result && day < due) continue;
    step = row.result ? Math.min(step + 1, intervals.length - 1) : 0;
    const date = new Date(day);
    date.setUTCDate(date.getUTCDate() + intervals[step]);
    due = date.toISOString().slice(0, 10);
  }
  return { percent: step * 25, due };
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
  const studied = new Set<string>();
  const shownToday = new Set<string>();
  for (const row of rows) {
    if (row.rated_at && studyDay(Date.parse(row.rated_at)) === day) {
      shownToday.add(identity(row.sentence));
      if (!row.skip_state) studied.add(row.word);
    }
  }
  type Candidate = { word: Word; used: Set<string>; revision: number; due: string; last: string };
  const ready: Candidate[] = [];
  const fresh: Candidate[] = [];
  const optional: Candidate[] = [];
  const paused: Review[] = [];
  const pausedReviews = new Set<string>();
  let mastered = 0;
  let known = 0;
  let depleted = 0;
  let nextDay = '';
  for (const word of words) {
    const history = groups.get(word.key) ?? [];
    const last = history.at(-1);
    if (last?.skip_state === 'known') {
      known++;
      continue;
    }
    const state = reviewState(history);
    if (state.percent === 100) mastered++;
    const early = state.due > day;
    if (early && (!nextDay || state.due < nextDay)) nextDay = state.due;
    // An interrupted prompt is the same attempt, even after a device switch.
    if (last?.result === null) {
      paused.push(last);
      if (!early && last.revision > 1) pausedReviews.add(word.key);
      continue;
    }
    if (early && (reviewOnly || studied.has(word.key))) continue;
    const used = new Set(history.map(r => identity(r.sentence)));
    let remaining = 0;
    for (const s of word.sentences) {
      if (!used.has(identity(s.sentence)) && ++remaining === (early ? 2 : 1)) break;
    }
    if (!remaining) {
      depleted++;
      continue;
    }
    const candidate = { word, used, revision: (last?.revision ?? 0) + 1, due: state.due, last: last?.rated_at ?? '' };
    // Save at least one unused sentence for the scheduled review.
    if (early) {
      if (remaining > 1) optional.push(candidate);
    } else if (last) ready.push(candidate);
    else fresh.push(candidate);
  }
  ready.sort((a, b) => a.due.localeCompare(b.due) || a.last.localeCompare(b.last));
  const pending = paused.filter(r => !reviewOnly || pausedReviews.has(r.word));
  const extraPractice = !reviewOnly && !ready.length && !fresh.length &&
    !paused.some(r => r.revision === 1 || pausedReviews.has(r.word)) && !!(optional.length || pending.length);
  if (extraPractice) optional.sort((a, b) => a.last.localeCompare(b.last) || a.due.localeCompare(b.due));
  const round: Review[] = [];
  const inRound = new Set<string>();
  const projected = new Set(studied);
  const filled = () => round.length >= roundSize || (studied.size < dailyGoal && projected.size >= dailyGoal);
  function include(attempt: Review) {
    const id = identity(attempt.sentence);
    if (inRound.has(id)) return;
    inRound.add(id);
    projected.add(attempt.word);
    round.push(attempt);
  }
  for (const attempt of pending) {
    if (filled()) break;
    include(attempt);
  }
  // Give new words a turn even when the last five answers were all misses.
  const due = ready.filter(r => !studied.has(r.word.key));
  const misses = ready.filter(r => studied.has(r.word.key));
  const candidates = reviewOnly ? ready : extraPractice ? optional
    : [...due, ...misses.slice(0, 2), ...fresh, ...misses.slice(2)];
  for (const { word, used, revision } of candidates) {
    if (filled()) break;
    const available = (s: Sentence) => !used.has(identity(s.sentence)) && !inRound.has(identity(s.sentence));
    // A sibling blank is more useful on another day. Allow it sooner only if
    // there is no other unused sentence for this word, never twice in a round.
    const example = word.sentences.find(s => available(s) && !shownToday.has(identity(s.sentence)))
      ?? word.sentences.find(available);
    if (!example) continue;
    include({ ...example, word: word.key, revision, result: null, rated_at: null });
  }
  return {
    round, studiedToday: studied.size, known,
    reviews: ready.length + pausedReviews.size, extraPractice,
    started: groups.size, mastered, depleted, nextDay,
  };
}
