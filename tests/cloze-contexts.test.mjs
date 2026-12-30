import assert from 'node:assert/strict';
import test from 'node:test';
import { course } from '../src/data/swedishCourse.ts';
import { secondGaps } from '../src/data/swedishSecondGaps.ts';
import { identity, splitSentence } from '../src/lib/cloze.ts';

const bySentence = Map.groupBy(course.flatMap(({ key, sentences }) =>
  sentences.map((row, position) => ({ ...row, key, position }))), row => identity(row.sentence));
const shared = [...bySentence.values()].filter(rows => rows.length > 1);

test('curated second gaps resolve to existing sentences and are available early', () => {
  for (const [key, examples] of Object.entries(secondGaps)) {
    assert.equal(new Set(examples.map(identity)).size, examples.length, key);
    for (const [index, example] of examples.entries()) {
      const rows = bySentence.get(identity(example));
      assert.equal(rows?.length, 2, example);
      const target = rows.find(row => row.key === key);
      assert.ok(target, key + ' in ' + example);
      assert.ok(target.position <= 2 + index * 3, example);
    }
  }
});

test('a shared context keeps its translation but asks about a different whole word', () => {
  assert.ok(shared.length >= 100);
  for (const rows of shared) {
    const [a, b] = rows;
    assert.equal(rows.length, 2, a.sentence);
    assert.notEqual(a.key, b.key, a.sentence);
    assert.equal(a.sentence, b.sentence);
    assert.equal(a.english, b.english);
    for (const row of rows) {
      const [before, after] = splitSentence(row);
      assert.equal(row.answer.toLowerCase(), row.key);
      assert.equal(before + row.answer + after, row.sentence);
      assert.doesNotMatch(before, /[\p{L}\p{N}]$/u);
      assert.doesNotMatch(after, /^[\p{L}\p{N}]/u);
      assert.ok(!(' ' + identity(before + ' ' + after) + ' ').includes(' ' + row.key + ' '), row.sentence);
    }
    assert.notEqual(splitSentence(a)[0].length, splitSentence(b)[0].length);
  }
});

test('the first rounds teach everyday combinations from both directions without indiscriminate blanks', () => {
  const pair = bySentence.get(identity('Jag glömmer ofta min kod.'));
  assert.ok(pair.every(row => row.position < 4));
  assert.deepEqual(pair.map(row => splitSentence(row).join('___')).sort(), [
    'Jag ___ ofta min kod.', 'Jag glömmer ___ min kod.',
  ]);
  const keysFor = sentence => bySentence.get(identity(sentence)).map(row => row.key).sort();
  assert.deepEqual(keysFor('Bussen stannar vid hållplatsen.'), ['hållplatsen', 'stannar']);
  assert.deepEqual(keysFor('Jag förstår inte frågan.'), ['frågan', 'förstår']);
  assert.deepEqual(keysFor('Jag hoppas att du kommer ihåg mötet.'), ['kommer ihåg', 'mötet']);
  assert.deepEqual(keysFor('I går flyttade grannen ut.'), ['grannen']);
  assert.deepEqual(keysFor('Hon letar efter väskan i hallen.'), ['letar', 'väskan']);
});
