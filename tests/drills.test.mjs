import test from 'node:test';
import assert from 'node:assert/strict';
import { blankKey, identity, planRound, reviewState, splitSentence } from '../src/lib/cloze.ts';
import { drills, mixedCourse } from '../src/lib/drills.ts';
import { tokenize, isWord, lookup } from '../src/lib/wordLookup.ts';
import { firstPractice } from '../src/lib/personalCourse.ts';
import { grammarPractice } from '../src/data/grammarPractice.ts';
import { sentencePractice } from '../src/data/sentencePractice.ts';
import { fsiDrills } from '../src/data/fsiDrills.ts';
import { fsi } from '../src/data/swedishFsi.ts';
import { sentenceOrders } from '../src/data/sentenceOrders.ts';
import { checkSentence, sentenceWords } from '../src/lib/sentenceCheck.ts';

const today = '2026-12-01';
const words = [...mixedCourse([]).values()];
const clear = (row, day = today) => ({ ...row, result: true, rated_at: day + 'T12:00:00Z' });
const counts = round => ['vocabulary', 'grammar', 'sentence']
  .map(kind => round.filter(r => (drills.get(r.word)?.kind ?? 'vocabulary') === kind).length);

test('only the model order earns credit, with separate feedback for other reviewed translations', () => {
  const builders = [...drills.values()].filter(w => w.kind === 'sentence').flatMap(w => w.sentences);
  const lower = sentence => sentenceWords(sentence).map(w => w.toLowerCase());
  for (const { sentence } of builders) {
    const tiles = lower(sentence);
    assert.ok(tiles.length >= 2);
    assert.equal(checkSentence(sentence, tiles).match, 'exact');
    assert.equal(checkSentence(sentence, tiles.slice(1)).match, 'miss');
    assert.equal(checkSentence(sentence, tiles.concat(tiles[0])).match, 'miss');
  }
  for (const [model, alternatives] of Object.entries(sentenceOrders)) {
    const task = builders.find(row => row.sentence === model);
    assert.ok(task, model);
    const orders = new Set([lower(model).join(' ')]);
    for (const variant of alternatives) {
      assert.deepEqual(lower(variant).sort(), lower(model).sort());
      assert.deepEqual(checkSentence(model, sentenceWords(variant)), { match: 'different-order', attempt: variant });
      const order = lower(variant).join(' ');
      assert.ok(!orders.has(order), variant);
      orders.add(order);
    }
  }
  assert.equal(checkSentence('Han är här.', ['han', 'ar', 'här']).match, 'miss');
});

test('a different opening or phrase order is distinct from broken syntax or reversed meaning', () => {
  for (const [model, valid, invalid] of [
    ['Soffan står i vardagsrummet.', 'I vardagsrummet står soffan.', 'I vardagsrummet soffan står.'],
    ['Igår bakade jag hemma.', 'Jag bakade hemma igår.', 'Igår jag bakade hemma.'],
    ['Vi ses vid bussen klockan åtta.', 'Vi ses klockan åtta vid bussen.', 'Vi vid bussen ses klockan åtta.'],
    ['Jag ser dig.', 'Dig ser jag.', 'Jag dig ser.'],
    ['Jag vet att du inte är hemma.', 'Att du inte är hemma vet jag.', 'Jag vet att du är inte hemma.'],
    ['Jag tvättade mig innan jag klädde mig.', 'Innan jag klädde mig tvättade jag mig.',
      'Jag klädde mig innan jag tvättade mig.'],
  ]) {
    assert.equal(checkSentence(model, sentenceWords(model)).match, 'exact');
    assert.equal(checkSentence(model, sentenceWords(valid)).match, 'different-order', valid);
    assert.equal(checkSentence(model, sentenceWords(invalid)).match, 'miss', invalid);
  }
  assert.equal(checkSentence('Bor du här?', ['du', 'bor', 'här']).match, 'miss');
});

test('English signals the target opening even when two exercises use the same tiles', () => {
  const examples = [...drills.values()].filter(w => w.kind === 'sentence').flatMap(w => w.sentences);
  const prompt = sentence => examples.find(s => s.sentence === sentence).english;
  const todayFirst = 'Idag jobbar jag hemma.';
  const subjectFirst = 'Jag jobbar hemma idag.';
  assert.equal(prompt(todayFirst), 'Today I’m working at home.');
  assert.equal(prompt(subjectFirst), 'I’m working at home today.');
  for (const [target, other] of [[todayFirst, subjectFirst], [subjectFirst, todayFirst]]) {
    assert.equal(checkSentence(target, sentenceWords(target)).match, 'exact');
    assert.equal(checkSentence(target, sentenceWords(other)).match, 'different-order');
  }
  for (const [key, openings] of Object.entries({
    'place-first': /^(In |Here|Over there|On |At |By |Under )/,
    'time-first': /^(Today|Now|Then|Tomorrow|Tonight|On |After |At |Every |In the morning)/,
    'past-time': /^(When |Yesterday|This morning|Last )/,
    'adverb-inversion': /^(Every |Today|Now|In |On |Tonight|After |Tomorrow)/,
  })) {
    for (const { english } of drills.get('sentence:' + key).sentences) assert.match(english, openings, english);
  }
});

test('all examples have one exact focus, explanations and lookup, with no cues on builders', () => {
  const unique = new Set();
  assert.equal(drills.size, grammarPractice.length + sentencePractice.length);
  for (const [key, word] of drills) {
    assert.match(key, /^(grammar|sentence):[a-z0-9-]{1,60}$/);
    assert.ok(word.sentences.length >= 12);
    assert.ok(word.sentences[0].fsi, key);
    for (const row of word.sentences) {
      const [a, b] = splitSentence(row);
      assert.equal(a + row.answer + b, row.sentence);
      assert.ok(row.note && row.english && !row.sentence.match(/[[\]]/));
      assert.ok(!unique.has(identity(row.sentence)), row.sentence);
      unique.add(identity(row.sentence));
      if (word.kind === 'sentence') assert.equal(row.cue, undefined, row.sentence);
      else assert.ok(!tokenize(a + ' ' + b).some(w => w.toLowerCase() === row.answer.toLowerCase()), row.sentence);
      for (const w of tokenize(row.sentence).filter(isWord)) assert.ok(lookup(w).learnable, w);
    }
  }
  for (const [key, examples] of Object.entries(fsiDrills)) {
    const direct = drills.get(key).sentences.filter(row => row.fsi);
    assert.deepEqual(direct.map(r => [r.sentence, r.english, r.answer]),
      examples.map(([i, answer]) => [fsi[i][0], fsi[i][1], answer]));
  }
});

test('one Play weaves A2 FSI grammar, time prepositions and building through vocabulary, including on a review day', () => {
  const { round } = planRound(words, [], today);
  assert.deepEqual(counts(round), [10, 5, 5]);
  assert.equal(new Set(round.map(r => identity(r.sentence))).size, 20);
  assert.ok(round.some(r => r.word === 'grammar:time-expressions' && r.answer === 'om'));
  for (const [i, row] of round.entries()) {
    const word = drills.get(row.word);
    assert.equal(word?.kind, [undefined, undefined, 'grammar', 'sentence'][i % 4]);
    if (word) {
      const list = word.kind === 'grammar' ? grammarPractice : sentencePractice;
      assert.equal(list.find(x => x.id === word.key.split(':')[1]).level, 2);
    }
  }
  const old = round.map(r => clear(r));
  const next = planRound(words, old, '2026-12-02');
  assert.deepEqual(counts(next.round), [10, 5, 5]);
  assert.equal(next.reviews, 20);
  for (const r of next.round) {
    assert.equal(r.revision, 2);
    assert.notEqual(r.sentence, old.find(x => x.word === r.word).sentence);
  }
  assert.deepEqual(planRound(words, old, today, true).round, []);
  assert.deepEqual(counts(planRound(words, old, today).round), [10, 5, 5]);
});

test('unfinished vocabulary is kept in the mix, skipped categories give up their slots, Review stays due only', () => {
  const vocab = words.filter(w => !w.kind);
  const pending = planRound(vocab, [], today).round.slice(0, 8);
  const mixed = planRound(words, pending, today).round;
  assert.deepEqual(counts(mixed), [10, 5, 5]);
  assert.deepEqual(mixed.filter(r => pending.includes(r)), pending);
  const known = [...drills.values()].map(w => ({ ...clear(w.sentences[0]), revision: 1, word: w.key, skip_state: 'known' }));
  assert.deepEqual(counts(planRound(words, known, today).round), [20, 0, 0]);
  const due = mixed.find(r => r.word.startsWith('sentence:'));
  assert.deepEqual(planRound(words, [...pending, clear(due)], '2026-12-15', true).round.map(r => r.word), [due.word]);
});

test('grammar and sentence patterns have four independent steps and protect the 180-day example', () => {
  for (const word of drills.values()) {
    const history = [];
    let day = today;
    for (let i = 1; i <= 5; i++) {
      const prompt = planRound([word], history, day).round[0];
      assert.equal(prompt.revision, i);
      assert.ok(history.every(r => r.sentence !== prompt.sentence));
      assert.deepEqual(planRound([word], [...history, prompt], day).round, [prompt]);
      history.push(clear(prompt, day));
      const state = reviewState(history);
      assert.equal(state.percent, Math.min(100, i * 25));
      day = state.due;
    }
  }
});

test('a shared grammar and vocabulary gap is never repeated under a different key', () => {
  const drill = drills.get('grammar:position-verbs');
  const example = drill.sentences[0];
  const vocab = { key: example.answer, sentences: [example, { sentence: 'Boken ligger här.', answer: 'ligger', english: 'The book is here.' }] };
  const answered = clear({ ...example, word: drill.key, revision: 1 });
  const tomorrow = '2026-12-02';
  const next = planRound([vocab], [answered], tomorrow).round[0];
  assert.notEqual(blankKey(next), blankKey(answered));
  const reverse = planRound([drill], [{ ...answered, word: example.answer }], tomorrow).round[0];
  assert.notEqual(blankKey(reverse), blankKey(answered));
  assert.notEqual(blankKey(firstPractice(example.answer, [answered], [])), blankKey(answered));
});

test('a month with missed days keeps one mixed goal and only repeats blanks within the same step', () => {
  const rows = [];
  const retired = new Set();
  let practisedThenDue = 0;
  for (let day = 1; day <= 31; day++) {
    if ([7, 8, 11, 22].includes(day)) continue;
    const date = '2026-12-' + String(day).padStart(2, '0');
    const { round, studiedToday } = planRound(words, rows, date);
    assert.equal(studiedToday, 0);
    assert.deepEqual(counts(round), [10, 5, 5], date);
    for (const r of round) {
      const history = rows.filter(row => row.word === r.word);
      const last = history.at(-1);
      const early = reviewState(history).due > date;
      if (last?.result === null) {
        assert.deepEqual(r, last);
        if (!early) practisedThenDue++;
      } else {
        assert.ok(!retired.has(blankKey(r)), r.sentence);
        retired.add(blankKey(r));
      }
      const saved = early ? { ...r, practised_on: date } : clear(r, date);
      if (last?.result === null) rows[rows.indexOf(last)] = saved;
      else rows.push(saved);
    }
    assert.equal(planRound(words, rows, date).studiedToday, 20, date);
  }
  assert.ok(practisedThenDue > 0, 'At least one early prompt must reach its scheduled review');
});
