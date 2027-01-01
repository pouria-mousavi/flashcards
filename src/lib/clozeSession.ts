import { groupHistory, roundSize, type Review, type Word } from './cloze.ts';

export type Session = {
  queue: Review[];
  // Only cleared slots precede index. Turn also counts reveals sent back with Again.
  index: number;
  turn: number;
  size: number;
  startCount: number;
  reviewOnly: boolean;
  skipped: number;
};

export function newSession(queue: Review[], startCount: number, reviewOnly: boolean): Session {
  return { queue, index: 0, turn: 0, size: queue.length, startCount, reviewOnly, skipped: 0 };
}

// Again rotates the open reservation, including its exact sentence and blank.
// The new turn remounts the card face down even if it is the only one left.
export function advance(session: Session, rating: boolean | 'known'): Session {
  const queue = [...session.queue];
  if (rating === false) {
    const [current] = queue.splice(session.index, 1);
    queue.push(current);
  }
  return {
    ...session, queue, turn: session.turn + 1,
    index: session.index + Number(rating !== false),
    skipped: session.skipped + Number(rating === 'known'),
  };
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
    const restored: Review[] = [];
    let cleared = 0;
    for (let i = 0; i < queue.length; i++) {
      const { word, revision, sentence } = queue[i];
      if (!words.has(word)) return;
      const entries = history.get(word) ?? [];
      const last = entries.at(-1);
      if (i < index) {
        const rated = entries.find(r => r.revision === revision);
        // Extra practice clears a session slot but keeps the level open.
        if (!rated || (rated.result === null && !rated.practised_on) || rated.sentence !== sentence) return;
        // Older saved sessions appended a new revision on every miss.
        // Discard those closed misses from the counter, leaving their queued
        // replacements and the original server history untouched.
        if (rated.result === false) continue;
        restored.push(rated);
        cleared++;
      } else if (last?.result === null) {
        if (last.revision !== revision || last.sentence !== sentence) return;
        restored.push(last);
      } else {
        // A different device may have answered or skipped a queued word.
        if (last?.skip_state === 'known' || (last?.revision ?? 0) + 1 !== revision) return;
        const example = words.get(word)?.sentences.find(s => s.sentence === sentence);
        if (!example || entries.some(r => r.sentence === sentence)) return;
        restored.push({ ...example, word, revision, result: null, rated_at: null });
      }
    }
    if (restored.length !== size || new Set(restored.map(r => r.word)).size !== size) return;
    const turn = Number.isSafeInteger(session.turn) && session.turn >= index ? session.turn : index;
    return { ...session, queue: restored, index: cleared, turn };
  } catch { return; }
}
