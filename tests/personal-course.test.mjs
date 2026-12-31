import test from 'node:test';
import assert from 'node:assert/strict';
import { course } from '../src/data/swedishCourse.ts';
import { identity, planRound, reviewState, splitSentence } from '../src/lib/cloze.ts';
import { firstPractice, personalCourse, targetFor } from '../src/lib/personalCourse.ts';
import { tokenize, isWord, lookup } from '../src/lib/wordLookup.ts';
import { contexts0 } from '../src/data/contexts0.ts';
import { contexts1 } from '../src/data/contexts1.ts';
import { contexts2 } from '../src/data/contexts2.ts';
import { extraExamples } from '../src/data/extraExamples.ts';

const source = 'Jag hälsar på grannen i trappan.';
const original = { ...course.find(w => w.key === 'grannen').sentences.find(s => s.sentence === source),
  word: 'grannen', result: null, revision: 1, rated_at: null };

test('every word in the entire reachable corpus has a lookup and at least five distinct single-blank examples', () => {
  const corpus = new Set(course.flatMap(w => w.sentences.map(r => r.sentence)));
  for (const [sv, en] of [...contexts0, ...contexts1, ...contexts2, ...Object.values(extraExamples).flat()]) {
    assert.ok(sv && en && !corpus.has(sv), sv);
    corpus.add(sv);
  }
  const keys = new Set();
  for (const sentence of corpus) {
    const tokens = tokenize(sentence);
    assert.equal(tokens.join(''), sentence);
    for (const token of tokens.filter(isWord)) keys.add(token.toLowerCase());
  }
  assert.ok(keys.size >= 1762);
  for (const key of keys) {
    const entry = lookup(key);
    assert.ok(entry.learnable && entry.meaning && entry.kind && typeof entry.forms === 'string', key);
    const word = targetFor(key);
    const seen = new Set();
    for (const row of word.sentences) {
      assert.equal(row.answer.toLowerCase(), key);
      const [before, after] = splitSentence(row);
      assert.equal(before + row.answer + after, row.sentence);
      assert.equal(tokenize(before + ' ' + after).map(t => t.toLowerCase()).includes(key), false);
      assert.ok(row.english && !seen.has(identity(row.sentence)), row.sentence);
      seen.add(identity(row.sentence));
    }
    assert.ok(seen.size >= 5, key);
  }
});

test('meanings match the staircase, the visit, and the wait for the bus', () => {
  assert.equal(lookup('hälsar', source).meaning, 'say hello, greet');
  assert.match(lookup('hälsar', source).forms, /^hälsa · hälsar · hälsade · hälsat$/);
  assert.match(lookup('på', source).meaning, /say hello/);
  assert.equal(lookup('hälsar', 'Jag hälsar på min syster i Malmö.').meaning, 'visit');
  assert.equal(lookup('trappan', source).meaning, 'the stairs');
  assert.match(lookup('trappan', source).note, /on the stairs/);
  assert.match(lookup('på', 'Jag väntar på bussen.').meaning, /wait for/);
  assert.doesNotMatch(lookup('på', 'Jag sitter på bussen.').meaning, /wait/);
  assert.equal(lookup('fråga', 'Vi kan ju fråga Ingrid.').meaning, 'ask');
  assert.equal(lookup('hyra', 'En bostad med låg hyra.').kind, 'Noun');
  assert.deepEqual(tokenize('En e-bok, tv:n!').filter(isWord), ['En', 'e-bok', 'tv:n']);
  assert.equal(lookup('constructor').learnable, false);
});

test('A2 ordering allows one unfamiliar neighbour, adapts to Known and retains existing reservations', () => {
  const ranked = personalCourse([]);
  assert.equal(ranked.size, course.length);
  assert.equal(ranked.get('grannen').sentences[0].sentence, 'Har du pratat med grannen idag?');
  assert.ok(ranked.get('grannen').sentences.some(s => s.sentence === source));
  assert.equal(course.find(w => w.key === 'grannen').sentences[0].sentence, source);
  assert.deepEqual(planRound([...ranked.values()], [original], '2026-07-01').round[0], original);
  const known = ['hälsar', 'trappan'].map(word => ({
    ...original, word, answer: word, rated_at: '2026-06-30T12:00:00Z', result: true, skip_state: 'known',
  }));
  const index = words => words.get('grannen').sentences.findIndex(s => s.sentence === source);
  assert.ok(index(personalCourse(known)) < index(ranked));
  assert.equal(personalCourse([]).has('trappan'), false);
});

test('saving two neighbours leaves the original alone and gives each a separate due date', () => {
  const greeting = firstPractice('hälsar', [original], [original]);
  const stairs = firstPractice('trappan', [original, greeting], [original]);
  const rows = [original, greeting, stairs];
  assert.equal(new Set(rows.map(r => r.sentence)).size, 3);
  assert.throws(() => firstPractice('TRAPPAN', rows, []));
  assert.throws(() => firstPractice('grannen', [], [original]));
  assert.equal(rows.every(r => r.result === null), true);
  const words = [...personalCourse(rows).values()];
  assert.equal(words.length, course.length + 2);
  const plan = planRound(words, rows, '2026-07-01');
  assert.equal(plan.round.length, 20);
  assert.equal(plan.studiedToday, 0);
  assert.deepEqual(plan.round.slice(0, 3), rows);
  assert.deepEqual(planRound(words, rows, '2026-07-01', true).round, []);
  greeting.result = true;
  greeting.rated_at = '2026-07-01T10:00:00Z';
  const review = planRound(words, rows, '2026-07-02', true).round;
  assert.deepEqual(review.map(r => r.word), ['hälsar']);
  assert.notEqual(review[0].sentence, greeting.sentence);
  assert.equal(reviewState([stairs]).percent, 0);
  assert.equal(reviewState([original]).percent, 0);
});

test('extra practice cannot consume the four steps or first 180-day check for a rare target', () => {
  const key = [...new Set(contexts0.flatMap(([s]) => tokenize(s).filter(isWord).map(t => t.toLowerCase())))]
    .find(key => targetFor(key).sentences.length === 5);
  assert.ok(key);
  const rows = [firstPractice(key, [], [])];
  const seen = new Set();
  let day = '2026-07-01';
  for (let i = 1; i <= 5; i++) {
    const words = [personalCourse(rows).get(key)];
    const prompt = planRound(words, rows, day).round[0];
    assert.equal(prompt.revision, i);
    assert.ok(!seen.has(identity(prompt.sentence)));
    seen.add(identity(prompt.sentence));
    rows[i - 1] = { ...prompt, result: true, rated_at: day + 'T10:00:00Z' };
    const state = reviewState(rows);
    assert.equal(state.percent, Math.min(100, i * 25));
    const tomorrow = new Date(Date.parse(day) + 86400000).toISOString().slice(0, 10);
    if (tomorrow < state.due) assert.deepEqual(planRound(words, rows, tomorrow).round, []);
    day = state.due;
  }
});
