import test from 'node:test';
import assert from 'node:assert/strict';
import { course } from '../src/data/swedishCourse.ts';
import { groupHistory, identity, masteryProgress, planRound, reviewState, splitSentence } from '../src/lib/cloze.ts';
import { advance, newSession } from '../src/lib/clozeSession.ts';

function attempt(word, revision, result = null, rated_at = null) {
  return { ...word.sentences[revision - 1], word: word.key, revision, result, rated_at };
}

test('all 96 Swedish targets have distinct translated contexts and exactly one complete word or phrase to hide', () => {
  assert.equal(course.length, 96);
  assert.equal(new Set(course.map(w => identity(w.key))).size, course.length);
  for (const word of course) {
    const seen = new Set();
    assert.ok(word.key.trim() && word.gloss.trim() && word.tip.trim());
    assert.ok(word.sentences.length >= 40, `Not enough contexts for ${word.key}`);
    const target = new RegExp(`(?<![\\p{L}\\p{N}])${word.key}(?![\\p{L}\\p{N}])`, 'giu');
    for (const row of word.sentences) {
      const label = `${word.key} in ${row.sentence}`;
      assert.ok(row.english.trim(), label);
      assert.doesNotMatch(row.english + row.sentence, /___|undefined/, label);
      const matches = [...row.sentence.matchAll(target)];
      assert.equal(matches.length, 1, label);
      assert.equal(row.answer, matches[0][0], label);
      const [left, right] = splitSentence(row);
      assert.equal(left.length, matches[0].index, label);
      assert.equal(left + row.answer + right, row.sentence, label);
      const key = identity(row.sentence);
      assert.ok(!seen.has(key), `Duplicate Swedish sentence: ${row.sentence}`);
      seen.add(key);
    }
  }
});

test('the review ladder follows actual Stockholm review dates, including summer time and the 180-day cap', () => {
  const [word] = course;
  const rows = [];
  assert.deepEqual(reviewState(rows), { percent: 0, due: '' });
  // The spring clock change makes the first two local midnights 23 hours apart.
  const ratings = [
    ['2026-03-28T23:10:00Z', 25, '2026-03-30'],
    ['2026-03-29T22:10:00Z', 50, '2026-04-09'],
    ['2026-04-09T08:00:00Z', 75, '2026-05-09'],
    ['2026-05-09T08:00:00Z', 100, '2026-11-05'],
    ['2026-11-05T07:00:00Z', 100, '2027-05-04'],
  ];
  for (const [at, percent, due] of ratings) {
    rows.push(attempt(word, rows.length + 1, true, at));
    assert.deepEqual(reviewState(rows), { percent, due });
    assert.deepEqual(masteryProgress(rows).levels,
      rows.slice(0, 4).map((row, i) => ({ percent: 25 * (i + 1), row })));
  }
  const future = planRound([word], rows, '2027-05-03', true);
  assert.equal(future.nextDay, '2027-05-04');
  assert.equal(future.mastered, 1);
  assert.equal(future.reviews, 0);
  assert.deepEqual(future.round, []);
  const late = planRound([word], rows, '2027-05-19');
  assert.equal(late.reviews, 1);
  assert.deepEqual(late.round, [attempt(word, 6)]);
  rows.push(attempt(word, 6, false, '2027-05-19T13:00:00Z'));
  assert.equal(planRound([word], rows, '2027-05-19').mastered, 0);
  assert.deepEqual(reviewState(rows), { percent: 0, due: '2027-05-19' });
  assert.deepEqual(masteryProgress(rows).levels, []);
});

test('only the sentence that earned each current level appears in its history', () => {
  const [word] = course;
  const old = attempt(word, 1, true, '2026-03-24T12:00:00Z');
  const miss = attempt(word, 2, false, '2026-03-25T12:00:00Z');
  const first = attempt(word, 3, true, '2026-03-25T13:00:00Z');
  const known = { ...attempt(word, 4, true, '2026-03-26T12:00:00Z'), skip_state: 'known' };
  const history = [old, miss, first, known];
  assert.deepEqual(masteryProgress(history), {
    percent: 25, due: '2026-03-26', levels: [{ percent: 25, row: first }],
  });
  const second = attempt(word, 5, true, '2026-03-27T12:00:00Z');
  const early = attempt(word, 6, true, '2026-03-30T12:00:00Z');
  const rows = [old, miss, first, { ...known, skip_state: 'restored' }, second, early, attempt(word, 7)];
  const saved = structuredClone(rows);
  assert.deepEqual(masteryProgress(rows), {
    percent: 50, due: '2026-04-06', levels: [{ percent: 25, row: first }, { percent: 50, row: second }],
  });
  assert.deepEqual(rows, saved);
});

test('a miss is due on that same Stockholm day and the next success starts over at 25%', () => {
  const [word] = course;
  const rows = [
    attempt(word, 1, true, '2026-10-24T11:00:00Z'),
    // Both these instants are on 25 October in Stockholm, a 25-hour day.
    attempt(word, 2, false, '2026-10-24T22:30:00Z'),
  ];
  assert.deepEqual(reviewState(rows), { percent: 0, due: '2026-10-25' });
  const review = planRound([word], rows, '2026-10-25', true);
  assert.equal(review.reviews, 1);
  assert.deepEqual(review.round, [attempt(word, 3)]);
  rows.push(attempt(word, 3, true, '2026-10-25T22:30:00Z'));
  assert.deepEqual(reviewState(rows), { percent: 25, due: '2026-10-26' });
});

test('reloading a reserved prompt resumes the same attempt, even if the course or history order changed', () => {
  const [first, second] = course;
  const pending = attempt(first, 2);
  const prior = attempt(first, 1, true, '2026-04-01T10:00:00Z');
  const pendingNew = attempt(second, 1);
  const rows = [pending, pendingNew, prior];
  const words = [{ ...first, sentences: first.sentences.slice(3) }, second];
  const history = groupHistory(rows);
  assert.deepEqual(history.get(first.key), [prior, pending]);
  assert.deepEqual(reviewState(history.get(first.key)), { percent: 25, due: '2026-04-02' });
  const resume = planRound(words, rows, '2026-05-01');
  assert.deepEqual(resume.round, [pending, pendingNew]);
  assert.equal(resume.started, 2);
  assert.equal(resume.reviews, 1);
  assert.deepEqual(planRound(words, rows, '2026-05-01', true).round, [pending]);
  assert.deepEqual(rows, [pending, pendingNew, prior]);
});

test('Play prioritises overdue words, due words and misses before filling a 20-card session', () => {
  const [miss, fresh, due, oldest, future, older, extra] = course;
  const rows = [
    attempt(miss, 1, false, '2026-05-12T10:30:00Z'),
    attempt(due, 1, true, '2026-05-11T09:30:00Z'),
    attempt(future, 1, true, '2026-05-12T09:00:00Z'),
    attempt(older, 1, true, '2026-05-07T08:00:00Z'),
    attempt(oldest, 1, true, '2026-05-01T12:00:00Z'),
  ];
  const words = [miss, fresh, due, oldest, future, older, extra];
  const mixed = planRound(words, rows, '2026-05-12');
  const reviews = [oldest, older, due, miss].map(w => attempt(w, 2));
  assert.deepEqual(mixed.round, [...reviews, attempt(fresh, 1), attempt(extra, 1)]);
  assert.equal(mixed.reviews, 4);
  assert.equal(mixed.started, 5);
  assert.equal(mixed.nextDay, '2026-05-13');
  assert.deepEqual(planRound(words, rows, '2026-05-12', true).round, reviews);
  assert.equal(planRound(course, [], '2026-05-12', true).round.length, 0);
  assert.equal(planRound(course, [], '2026-05-12').round.length, 20);
});

test('a different blank can return another day, while case, punctuation, spacing and Unicode changes cannot repeat the same blank', () => {
  const previous = {
    sentence: 'Jag åker hem!', english: 'I’m going home!', answer: 'åker',
    word: 'åker', revision: 1, result: true, rated_at: '2026-05-01T09:00:00Z',
  };
  const copy = { sentence: 'JAG   A\u030AKER hem…', english: 'I go home.', answer: 'hem' };
  const fresh = { sentence: 'Vi går hem.', english: 'We walk home.', answer: 'hem' };
  const word = { key: 'hem', sentences: [copy, fresh] };
  assert.notEqual(identity('har'), identity('här'));
  assert.equal(planRound([word], [previous], '2026-05-01').round[0].sentence, fresh.sentence);
  assert.equal(planRound([word], [previous], '2026-05-02').round[0].sentence, copy.sentence);
  const used = { ...previous, word: 'hem', answer: 'hem' };
  assert.equal(planRound([word], [used], '2026-05-02').round[0].sentence, fresh.sentence);
  const paired = [{ key: 'åker', sentences: [previous] }, word];
  assert.deepEqual(planRound(paired, [], '2026-05-01').round.map(r => r.sentence), [previous.sentence, fresh.sentence]);
});

test('Known and restored prompts stay out of scoring. Restoring resumes with fresh material', () => {
  const [word] = course;
  const today = '2026-05-02';
  const missed = attempt(word, 1, false, '2026-05-01T10:00:00Z');
  const known = { ...attempt(word, 2, true, '2026-05-02T09:00:00Z'), skip_state: 'known' };
  const plan = planRound([word], [missed, known], today);
  assert.equal(plan.known, 1);
  assert.equal(plan.studiedToday, 0);
  assert.equal(plan.reviews, 0);
  assert.deepEqual(plan.round, []);
  const restored = { ...known, skip_state: 'restored' };
  assert.deepEqual(reviewState([missed, restored]), reviewState([missed]));
  const next = planRound([word], [missed, restored], today);
  assert.equal(next.studiedToday, 0);
  assert.equal(next.known, 0);
  assert.deepEqual(next.round, [attempt(word, 3)]);
});

test('daily count includes each practised target once, resets at Stockholm midnight and can exceed 20', () => {
  const day = '2026-06-02';
  const rows = course.slice(0, 20).map(w => attempt(w, 1, true, '2026-06-01T22:00:00Z'));
  assert.equal(planRound(course, rows.slice(0, 19), day).round.length, 20);
  rows[0].result = false;
  assert.equal(planRound(course, rows, day).studiedToday, 19, 'historical misses are not cleared cards');
  rows.push(attempt(course[0], 2, true, '2026-06-02T08:03:00Z'));
  rows.push(attempt(course[20], 1));
  const atGoal = planRound(course, rows, day);
  assert.equal(atGoal.studiedToday, 20);
  assert.equal(atGoal.round.length, 20);
  assert.equal(planRound(course, rows, '2026-06-03').studiedToday, 0);
  rows[21] = attempt(course[20], 1, true, '2026-06-02T21:59:59Z');
  assert.equal(planRound(course, rows, day).studiedToday, 21);
});

test('two unfinished prompts for different blanks of one sentence resume in separate rounds', () => {
  const pair = ['bussen', 'väntar'].map(key => course.find(word => word.key === key));
  const pending = pair.map(word => ({
    ...word.sentences.find(s => s.sentence === 'Jag väntar på bussen.'),
    word: word.key, revision: 1, result: null, rated_at: null,
  }));
  assert.deepEqual(planRound(pair, pending, '2026-12-30').round, pending.slice(0, 1));
});

test('extra practice keeps the same open sentence until its scheduled level is earned', () => {
  const [word, fresh] = course;
  const earned = [attempt(word, 1, true, '2026-03-26T09:00:00Z'), attempt(word, 2, true, '2026-03-27T09:00:00Z')];
  const [prompt] = planRound([word], earned, '2026-03-30').round;
  assert.equal(planRound([word], [...earned, prompt], '2026-03-30').interrupted, true);
  const practised = { ...prompt, practised_on: '2026-03-30' };
  const rows = [...earned, practised];
  const today = planRound([word], rows, '2026-03-30');
  assert.equal(today.studiedToday, 1);
  assert.equal(today.interrupted, false);
  assert.deepEqual(today.round, []);
  assert.deepEqual(masteryProgress(rows), masteryProgress(earned));
  const tomorrow = planRound([word], rows, '2026-03-31');
  assert.equal(tomorrow.studiedToday, 0);
  assert.equal(tomorrow.extraPractice, true);
  assert.equal(tomorrow.interrupted, false);
  assert.deepEqual(tomorrow.round, [practised]);
  assert.deepEqual(planRound([word, fresh], rows, '2026-03-31').round, [attempt(fresh, 1), practised]);
  assert.deepEqual(planRound([word], rows, '2026-03-31', true).round, []);
  const due = planRound([word], rows, '2026-04-06', true);
  assert.equal(due.reviews, 1);
  assert.deepEqual(due.round, [practised]);
  const passed = { ...due.round[0], result: true, rated_at: '2026-04-06T09:00:00Z' };
  const completed = [...earned, passed];
  assert.deepEqual(masteryProgress(completed).levels.at(-1), { percent: 75, row: passed });
  assert.deepEqual(planRound([word], completed, '2026-05-06', true).round, [attempt(word, 4)]);
});

test('legacy extra practice counts once without bringing the next promotion forward or postponing it', () => {
  const [word, fresh] = course;
  const rows = [attempt(word, 1, true, '2026-03-26T09:00:00Z'), attempt(word, 2, true, '2026-03-27T09:00:00Z')];
  const day = '2026-03-30';
  const expected = { percent: 50, due: '2026-04-06' };
  assert.deepEqual(reviewState(rows), expected);
  assert.deepEqual(planRound([word, fresh], rows, day).round, [attempt(fresh, 1), attempt(word, 3)]);
  const early = planRound([word], rows, day);
  assert.equal(early.extraPractice, true);
  assert.equal(early.reviews, 0);
  assert.deepEqual(early.round, [attempt(word, 3)]);
  const paused = [...rows, ...early.round];
  assert.deepEqual(planRound([word], paused, day).round, early.round);
  assert.deepEqual(planRound([word], paused, day, true).round, []);
  assert.equal(planRound([word], paused, day).reviews, 0);
  assert.equal(planRound([word], paused, expected.due, true).reviews, 1);
  const correct = [...rows, attempt(word, 3, true, '2026-03-30T12:00:00Z')];
  assert.deepEqual(reviewState(correct), expected);
  assert.equal(planRound([word], correct, day).studiedToday, 1);
  assert.deepEqual(planRound([word], correct, day).round, []);
  assert.deepEqual(planRound([word], correct, expected.due, true).round, [attempt(word, 4)]);
  assert.deepEqual(reviewState([...correct, attempt(word, 4, true, '2026-04-06T09:00:00Z')]),
    { percent: 75, due: '2026-05-06' });
  const missed = [...rows, attempt(word, 3, false, '2026-03-30T12:00:00Z')];
  assert.deepEqual(reviewState(missed), { percent: 0, due: day });
  assert.deepEqual(planRound([word], missed, day, true).round, [attempt(word, 4)]);
  const short = { ...word, sentences: word.sentences.slice(0, 3) };
  assert.deepEqual(planRound([short], rows, day).round, []);
  assert.deepEqual(planRound([short], rows, expected.due).round, [attempt(word, 3)]);
});

test('five misses leave space in Play for new words and all remain eligible in Review', () => {
  const rows = course.slice(0, 5).map(w => attempt(w, 1, false, '2026-05-02T09:00:00Z'));
  assert.equal(planRound(course, rows, '2026-05-02').round.filter(r => r.revision === 1).length, 15);
  assert.equal(planRound(course, rows, '2026-05-02', true).round.filter(r => r.revision === 2).length, 5);
});

test('all 20 can be missed twice without using another sentence or advancing the counter', () => {
  const rows = [];
  const day = '2026-06-02';
  const queue = planRound(course, [], day).round;
  let session = newSession(queue, 0, false);
  for (let i = 0; i < 60; i++) {
    const card = session.queue[session.index];
    assert.deepEqual(card, queue[i % 20]);
    const correct = i >= 40;
    if (correct) rows.push({ ...card, result: true, rated_at: new Date(Date.UTC(2026, 5, 2, 8, i)).toISOString() });
    session = advance(session, correct);
    assert.equal(session.index, rows.length);
    assert.equal(session.turn, i + 1);
    assert.equal(session.size, 20);
    assert.equal(session.queue.length, 20);
    assert.equal(session.index === session.queue.length, i === 59);
  }
  assert.equal(new Set(rows.map(r => identity(r.sentence))).size, 20);
  assert.equal(planRound(course, rows, day).studiedToday, 20);
  assert.equal(planRound(course, rows, day, true).round.length, 0);
  assert.equal(planRound(course, rows, '2026-06-03', true).round.length, 20);
});

test('the last available sentence can loop until cleared, including after midnight', () => {
  const word = { ...course[0], sentences: course[0].sentences.slice(0, 1) };
  const pending = attempt(word, 1);
  let session = newSession([pending], 0, false);
  for (let i = 0; i < 100; i++) {
    session = advance(session, false);
    assert.equal(session.index, 0);
    assert.deepEqual(session.queue, [pending]);
  }
  const reopened = planRound([word], [pending], '2026-08-04');
  assert.deepEqual(reopened.round, [pending]);
  assert.equal(reopened.studiedToday, 0);
  assert.equal(advance(session, true).index, 1);
  assert.deepEqual(reviewState([attempt(word, 1, true, '2026-08-03T22:00:00Z')]), { percent: 25, due: '2026-08-05' });
});

test('old recorded attempts stay retired, and newly added contexts unblock an exhausted word', () => {
  const [word, other] = course;
  const rows = [];
  const seen = new Set();
  for (let i = 0; i < word.sentences.length; i++) {
    const plan = planRound([word], rows, '2026-12-01');
    assert.equal(plan.round.length, 1);
    const [next] = plan.round;
    assert.equal(next.revision, i + 1);
    assert.ok(!seen.has(identity(next.sentence)));
    seen.add(identity(next.sentence));
    rows.push({ ...next, result: false, rated_at: new Date(Date.UTC(2026, 11, 1, 8, i)).toISOString() });
  }
  const exhausted = planRound([word, other], rows, '2026-12-02');
  assert.equal(exhausted.depleted, 1);
  assert.equal(exhausted.reviews, 0);
  assert.deepEqual(exhausted.round, [attempt(other, 1)]);
  const more = { sentence: 'Vi behöver en blå ryggsäck till utflykten.', answer: 'behöver', english: 'We need a blue backpack for the outing.' };
  const expanded = { ...word, sentences: [...word.sentences, more] };
  const resumed = planRound([expanded], rows, '2026-12-03', true);
  assert.equal(resumed.depleted, 0);
  assert.equal(resumed.round[0].sentence, more.sentence);
  assert.equal(resumed.round[0].revision, rows.length + 1);
});
