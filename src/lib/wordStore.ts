import { supabase } from './supabase.ts';
import type { Review } from './cloze.ts';

const vocabulary = 'swedish_word_reviews';
const patterns = 'swedish_drill_reviews';
const practice = 'swedish_practice_days';
const tableFor = (row: Review) => /^(grammar|sentence):/.test(row.word) ? patterns : vocabulary;
const fields = 'word,revision,sentence,english,answer,result,rated_at,skip_state';

export async function readReviews(uid: string): Promise<Review[]> {
  const [words, drills, days] = await Promise.all([
    readTable<Review>(uid, vocabulary, fields, 'shown_at'),
    readTable<Review>(uid, patterns, fields, 'shown_at'),
    readTable<{ word: string; revision: number; practised_on: string }>(uid, practice, 'word,revision,practised_on', 'practised_on'),
  ]);
  // Rows arrive oldest first. Only the latest practice date per prompt is
  // needed for today's count and for resuming a session on another day.
  const latest = new Map(days.map(r => [r.word + '|' + r.revision, r.practised_on]));
  const rows = words.concat(drills);
  for (const row of rows) {
    const day = latest.get(row.word + '|' + row.revision);
    if (day) row.practised_on = day;
  }
  return rows;
}

async function readTable<T>(uid: string, table: string, columns: string, by: string): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await supabase.from(table).select(columns).eq('user_id', uid)
      .order(by).order('word').order('revision').range(rows.length, rows.length + 499)
      .abortSignal(AbortSignal.timeout(12000)).overrideTypes<T[], { merge: false }>();
    if (error) throw error;
    rows.push(...data);
    if (data.length < 500) return rows;
  }
}

export class ChangedReview extends Error {}

export async function practiseWord(uid: string, attempt: Review): Promise<Review> {
  const { word, revision } = attempt;
  const { data, error } = await supabase.from(practice).insert({ word, revision })
    .select('practised_on').abortSignal(AbortSignal.timeout(12000)).single();
  if (!error) return { ...attempt, practised_on: data.practised_on };
  if (error.code === '42501') throw new ChangedReview();
  if (error.code !== '23505') throw error;
  // A retry after a lost response must never turn practice into a grade.
  const saved = await lookup(uid, attempt);
  if (saved.result !== null) throw new ChangedReview();
  const latest = await supabase.from(practice).select('practised_on').eq('user_id', uid)
    .eq('word', word).eq('revision', revision).order('practised_on', { ascending: false })
    .limit(1).abortSignal(AbortSignal.timeout(12000)).single();
  if (latest.error) throw latest.error;
  return { ...saved, practised_on: latest.data.practised_on };
}

async function lookup(uid: string, attempt: Review) {
  const { data, error } = await supabase.from(tableFor(attempt)).select(fields).eq('user_id', uid)
    .eq('word', attempt.word).eq('revision', attempt.revision).abortSignal(AbortSignal.timeout(12000)).maybeSingle();
  if (error) throw error;
  if (!data || data.sentence !== attempt.sentence) throw new ChangedReview();
  return data as Review;
}

export async function reserve(uid: string, attempt: Review) {
  const { word, revision, sentence, english, answer } = attempt;
  const { error } = await supabase.from(tableFor(attempt)).insert({ user_id: uid, word, revision, sentence, english, answer })
    .abortSignal(AbortSignal.timeout(12000));
  if (!error) return attempt;
  if (error.code !== '23505') throw error;
  // Reload, lost response, or two tabs. Resume only if the original is still open.
  const existing = await lookup(uid, attempt);
  if (existing.result !== null) throw new ChangedReview();
  return existing;
}

export async function rateWord(uid: string, attempt: Review, rating: true | 'known'): Promise<Review> {
  const skip_state = rating === 'known' ? 'known' : null;
  const { data, error } = await supabase.from(tableFor(attempt)).update({ result: true, skip_state }).eq('user_id', uid)
    .eq('word', attempt.word).eq('revision', attempt.revision).eq('sentence', attempt.sentence)
    .is('result', null).select(fields).abortSignal(AbortSignal.timeout(12000)).maybeSingle();
  if (error) throw error;
  const saved = data ?? await lookup(uid, attempt);
  if (saved.result !== true || saved.skip_state !== skip_state) throw new ChangedReview();
  return saved;
}

export async function restoreWord(uid: string, attempt: Review): Promise<Review> {
  const { data, error } = await supabase.from(tableFor(attempt)).update({ skip_state: 'restored' })
    .eq('user_id', uid).eq('word', attempt.word).eq('revision', attempt.revision)
    .eq('skip_state', 'known').select(fields).abortSignal(AbortSignal.timeout(12000)).maybeSingle();
  if (error) throw error;
  const saved = data ?? await lookup(uid, attempt);
  if (saved.skip_state !== 'restored') throw new ChangedReview();
  return saved;
}
