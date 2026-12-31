import { groupHistory, planRound, roundSize, type Review, type Word } from './cloze.ts';
import { studyDay } from './studyTime.ts';

export type Session = {
  queue: Review[];
  index: number;
  size: number;
  startCount: number;
  reviewOnly: boolean;
  skipped: number;
  exhausted: boolean;
};

export function newSession(queue: Review[], startCount: number, reviewOnly: boolean): Session {
  return { queue, index: 0, size: queue.length, startCount, reviewOnly, skipped: 0, exhausted: false };
}

// Keep the initial size fixed. A miss goes behind every outstanding card,
// including earlier retries, and is only reserved when it reaches the front.
export function advance(session: Session, saved: Review, word: Word, rows: Review[]) {
  const next = { ...session, queue: [...session.queue], index: session.index + 1 };
  if (saved.skip_state === 'known') next.skipped++;
  if (saved.result === false) {
    // Use the server's date, even if a phone clock is behind at midnight.
    const day = studyDay(Date.parse(saved.rated_at!));
    const retry = planRound([word], rows, day, true, session.queue.map(r => r.sentence)).round[0];
    if (retry) next.queue.push(retry);
    else next.exhausted = true;
  }
  return next;
}

function key(uid: string, reviewOnly: boolean) {
  return 'svenska:session:v1:' + uid + (reviewOnly ? ':review' : ':play');
}

// Only the order and progress through the session live here. The server
// remains authoritative for every reservation, answer, and skip.
export function remember(uid: string, session: Session) {
  const slot = key(uid, session.reviewOnly);
  try {
    if (session.index === session.queue.length) localStorage.removeItem(slot);
    else {
      const queue = session.queue.map(({ word, revision, sentence }) => ({ word, revision, sentence }));
      localStorage.setItem(slot, JSON.stringify({ ...session, queue }));
    }
  } catch { /* Storage is optional. The open prompt can still resume from the server. */ }
}

export function resume(uid: string, reviewOnly: boolean, words: Map<string, Word>, rows: Review[]) {
  try {
    const raw = localStorage.getItem(key(uid, reviewOnly));
    if (!raw) return;
    const session: Session = JSON.parse(raw);
    const { queue, index, size } = session;
    if (session.reviewOnly !== reviewOnly || !Number.isInteger(index) || index < 0 ||
      !Array.isArray(queue) || !queue[index] || !Number.isInteger(size) || size < 1 ||
      size > roundSize || size > queue.length) return;
    const history = groupHistory(rows);
    for (let i = 0; i < queue.length; i++) {
      const { word, revision, sentence } = queue[i];
      if (!words.has(word)) return;
      const entries = history.get(word) ?? [];
      const last = entries.at(-1);
      if (i < index) {
        const rated = entries.find(r => r.revision === revision);
        if (!rated || rated.result === null || rated.sentence !== sentence) return;
        queue[i] = rated;
      } else if (last?.result === null) {
        if (last.revision !== revision || last.sentence !== sentence) return;
        queue[i] = last;
      } else {
        // A different device may have answered or skipped a queued word.
        if (last?.skip_state === 'known' || (last?.revision ?? 0) + 1 !== revision) return;
        const example = words.get(word)?.sentences.find(s => s.sentence === sentence);
        if (!example || entries.some(r => r.sentence === sentence)) return;
        queue[i] = { ...example, word, revision, result: null, rated_at: null };
      }
    }
    return session;
  } catch { return; }
}
