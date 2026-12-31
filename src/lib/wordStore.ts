import { supabase } from './supabase.ts';
import type { Review } from './cloze.ts';

const vocabulary = 'swedish_word_reviews';
const patterns = 'swedish_drill_reviews';
const tableFor = (row: Review) => /^(grammar|sentence):/.test(row.word) ? patterns : vocabulary;
const fields = 'word,revision,sentence,english,answer,result,rated_at,skip_state';

export async function readReviews(uid: string): Promise<Review[]> {
  const [words, drills] = await Promise.all([readTable(uid, vocabulary), readTable(uid, patterns)]);
  return words.concat(drills);
}

async function readTable(uid: string, table: string): Promise<Review[]> {
  const rows: Review[] = [];
  for (;;) {
    const { data, error } = await supabase.from(table).select(fields).eq('user_id', uid)
      .order('shown_at').order('word').order('revision').range(rows.length, rows.length + 499)
      .abortSignal(AbortSignal.timeout(12000));
    if (error) throw error;
    rows.push(...data);
    if (data.length < 500) return rows;
  }
}

export class ChangedReview extends Error {}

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
