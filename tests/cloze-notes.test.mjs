import test from 'node:test';
import assert from 'node:assert/strict';
import { course } from '../src/data/swedishCourse.ts';
import { identity } from '../src/lib/cloze.ts';
import { sentenceNote } from '../src/lib/sentenceNote.ts';

function note(key, text) {
  const word = course.find(w => w.key === key);
  const card = word.sentences.find(s => s.sentence === text);
  assert.ok(card, text);
  return sentenceNote(word, card);
}

test('redan explains the arrival question and the meal sentence separately', () => {
  const arrival = note('redan', 'Är vi redan framme?');
  assert.match(arrival, /redan framme/i);
  assert.match(arrival, /already there/i);
  assert.doesNotMatch(arrival, /har|ätit|eat/i);
  assert.match(note('redan', 'Jag har redan ätit frukost.'), /har redan ätit/i);
  assert.doesNotMatch(note('redan', 'Jag har redan en cykel.'), /action|ätit|verb/i);
});

test('shared sentences explain the particular blank and distinguish different meanings', () => {
  const bus = 'Jag väntar på bussen.';
  assert.match(note('väntar', bus), /wait for/);
  assert.match(note('bussen', bus), /for the bus/);
  assert.doesNotMatch(note('bussen', bus), /on the bus/);
  assert.match(note('precis', 'Vi hann precis med tåget.'), /just in time/);
  assert.match(note('tåget', 'Jag hann inte med tåget till Västerås.'), /missed the train/);
  assert.match(note('biljetten', 'Hur länge gäller biljetten?'), /how long/);
  assert.match(note('maten', 'Barnen längtar efter maten vi åt på semestern.'), /long for the food/);
  assert.match(note('middag', 'Han hann inte hem till middag.'), /home in time for dinner/);
  assert.match(note('våningen', 'När skulle ni vilja flytta in i våningen?'), /apartment/);
  assert.match(note('tycker', 'Vad tycker du om låten?'), /opinion/);
  assert.match(note('tycker', 'Tycker du om kaffet?'), /like/);
  assert.match(note('stannar', 'Bussen stannar vid hållplatsen.'), /stops at/);
  assert.match(note('stannar', 'Vi stannar två nätter i Umeå.'), /spending time/);
});

test('every course note quotes this card, stays short and ignores the old word-wide tip', () => {
  for (const word of course) {
    const seen = new Set();
    for (const row of word.sentences) {
      const text = sentenceNote({ ...word, tip: 'DO NOT USE' }, row);
      assert.ok(text && text.length <= 110, row.sentence);
      assert.doesNotMatch(text, /DO NOT USE|undefined|___/);
      const source = ' ' + identity(row.sentence) + ' ';
      const fragments = [...text.matchAll(/“([^”]+)”/g)];
      assert.ok(fragments.some(([, quote]) => source.includes(' ' + identity(quote) + ' ')), row.sentence);
      seen.add(text);
    }
    assert.ok(seen.size > 1, word.key);
  }
});

test('a missing target or unrelated prompt has no note', () => {
  const word = course.find(w => w.key === 'redan');
  assert.equal(sentenceNote(word, { sentence: 'Är vi framme?', answer: 'redan' }), null);
  assert.equal(sentenceNote(word, { sentence: 'Är vi redan framme?', answer: 'framme' }), null);
});
