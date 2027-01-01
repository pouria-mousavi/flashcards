import { studyDay } from './studyTime.ts';

type Pair = [string, string];
export type Scene = [Pair[], Pair[]];
export type WordSeed = [string, string, string, Pair[]];
export type Sentence = { sentence: string; english: string; answer: string };
export type Word = {
  key: string;
  kind?: 'grammar' | 'sentence';
  personal?: boolean;
  gloss: string;
  tip: string;
  sentences: (Sentence & { note?: string; cue?: string; fsi?: boolean })[];
};
export type Review = Sentence & {
  word: string;
  revision: number;
  result: boolean | null;
  rated_at: string | null;
  skip_state?: 'known' | 'restored' | null;
  // Latest day of optional practice on this same reservation, if any.
  practised_on?: string;
};

export const intervals = [0, 1, 10, 30, 180] as const;
export const roundSize = 20;
export const dailyGoal = 20;

/** Match punctuation, spacing and case edits to the same sentence. */
export function identity(sentence: string) {
  return sentence.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

// A grammar gap can also be a vocabulary target. Protect the exact blank
// across both histories while allowing a different word in the same line.
export function blankKey(row: Sentence) {
  return identity(row.answer) + '|' + identity(row.sentence);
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

// The meter and its examples must come from the same scheduled successes.
// The revision number also counts legacy misses, skips and early practice.
export function masteryProgress(history: Review[]) {
  const levels: { percent: number; row: Review }[] = [];
  let due = '';
  for (const row of history) {
    if (row.result === null || !row.rated_at || row.skip_state) continue;
    const day = studyDay(Date.parse(row.rated_at));
    // Historical misses still reset mastery. New Again taps leave the prompt
    // open. Only a completed review on or after its due day advances the step.
    if (row.result && day < due) continue;
    if (!row.result) levels.length = 0;
    else if (levels.length < intervals.length - 1) {
      levels.push({ percent: (levels.length + 1) * 25, row });
    }
    const date = new Date(day);
    date.setUTCDate(date.getUTCDate() + intervals[levels.length]);
    due = date.toISOString().slice(0, 10);
  }
  return { percent: levels.length * 25, due, levels };
}

export function reviewState(history: Review[]) {
  const { percent, due } = masteryProgress(history);
  return { percent, due };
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
  const seenBlanks = new Set(rows.map(blankKey));
  for (const row of rows) {
    if (row.practised_on === day) {
      studied.add(row.word);
      shownToday.add(identity(row.sentence));
    }
    if (row.rated_at && studyDay(Date.parse(row.rated_at)) === day) {
      shownToday.add(identity(row.sentence));
      if (row.result === true && !row.skip_state) studied.add(row.word);
    }
  }
  type Candidate = { word: Word; due: string; last: string } & (
    { prompt: Review } | { used: Set<string>; revision: number }
  );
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
    // A successful warm-up leaves this level's prompt reserved. Put it back
    // among optional cards until due, without treating it as interrupted work.
    if (last?.result === null && last.practised_on) {
      if (early && (reviewOnly || studied.has(word.key))) continue;
      (early ? optional : ready).push({ word, prompt: last, due: state.due, last: last.practised_on });
      continue;
    }
    // An interrupted prompt is the same attempt, even after a device switch.
    if (last?.result === null) {
      paused.push(last);
      if (!early && last.revision > 1) pausedReviews.add(word.key);
      continue;
    }
    if (early && (reviewOnly || studied.has(word.key))) continue;
    const used = new Set(history.map(r => identity(r.sentence)));
    let remaining = 0;
    // Keep distinct prompts for all remaining steps and the first
    // long-term review of a saved word, even if the learner plays extra.
    const reserved = word.personal || word.kind ? Math.max(1, 5 - state.percent / 25) : 1;
    for (const s of word.sentences) {
      if (!used.has(identity(s.sentence)) && !seenBlanks.has(blankKey(s)) &&
        ++remaining === (early ? reserved + 1 : 1)) break;
    }
    if (!remaining) {
      depleted++;
      continue;
    }
    const candidate = { word, used, revision: (last?.revision ?? 0) + 1, due: state.due, last: last?.rated_at ?? '' };
    if (early) {
      if (remaining > reserved) optional.push(candidate);
    } else if (last) ready.push(candidate);
    else fresh.push(candidate);
  }
  ready.sort((a, b) => a.due.localeCompare(b.due) || a.last.localeCompare(b.last));
  const pending = paused.filter(r => !reviewOnly || pausedReviews.has(r.word));
  const extraPractice = !reviewOnly && !ready.length && !fresh.length &&
    !paused.some(r => r.revision === 1 || pausedReviews.has(r.word)) && !!(optional.length || pending.length);
  optional.sort((a, b) => a.last.localeCompare(b.last) || a.due.localeCompare(b.due));
  const round: Review[] = [];
  const inRound = new Set<string>();
  const lanes = { vocabulary: [] as Review[], grammar: [] as Review[], sentence: [] as Review[] };
  const kinds = new Map<string, keyof typeof lanes>(words.map(w => [w.key, w.kind ?? 'vocabulary']));
  const mixed = !reviewOnly && words.some(w => w.kind);
  function include(attempt: Review) {
    const id = identity(attempt.sentence);
    if (inRound.has(id)) return;
    inRound.add(id);
    round.push(attempt);
    lanes[kinds.get(attempt.word)!].push(attempt);
  }
  for (const attempt of pending) {
    if (round.length >= roundSize) break;
    include(attempt);
  }
  // The daily target is a milestone, never a reason to interrupt a session.
  // Pending attempts always keep their place. Each category uses its due
  // work, new targets, then safe extra practice before giving up slots.
  function addCandidate(candidate: Candidate) {
    if ('prompt' in candidate) return include(candidate.prompt);
    const { word, used, revision } = candidate;
    const available = (s: Sentence) => !used.has(identity(s.sentence)) && !inRound.has(identity(s.sentence))
      && !seenBlanks.has(blankKey(s));
    // A sibling blank is more useful on another day. Allow it sooner only if
    // there is no other unused sentence for this word, never twice in a round.
    const example = word.sentences.find(s => available(s) && !shownToday.has(identity(s.sentence)))
      ?? word.sentences.find(available);
    if (example) include({ sentence: example.sentence, english: example.english, answer: example.answer,
      word: word.key, revision, result: null, rated_at: null });
  }
  const candidates = reviewOnly ? ready : [...ready, ...fresh, ...optional];
  const spare: Candidate[] = [];
  for (const candidate of candidates) {
    if (round.length >= roundSize) break;
    const kind = candidate.word.kind ?? 'vocabulary';
    if (mixed && lanes[kind].length >= (kind === 'vocabulary' ? 10 : 5)) spare.push(candidate);
    else addCandidate(candidate);
  }
  for (const candidate of spare) {
    if (round.length >= roundSize) break;
    addCandidate(candidate);
  }
  if (mixed) {
    // Keep an interrupted prompt first, then weave short runs together.
    const order = [lanes.vocabulary, lanes.vocabulary, lanes.grammar, lanes.sentence];
    let slot = pending.length ? order.indexOf(lanes[kinds.get(pending[0].word)!]) : 0;
    for (let i = 0; i < round.length; i++) {
      while (!order[slot % order.length].length) slot++;
      round[i] = order[slot++ % order.length].shift()!;
    }
  }
  return {
    round, studiedToday: studied.size, known, interrupted: paused.length > 0,
    reviews: ready.length + pausedReviews.size, extraPractice,
    started: groups.size, mastered, depleted, nextDay,
  };
}
