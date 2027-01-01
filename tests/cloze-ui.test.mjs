import test, { after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';
import { createElement, act } from 'react';
import { createRoot } from 'react-dom/client';
import { course } from '../src/data/swedishCourse.ts';
import { splitSentence } from '../src/lib/cloze.ts';
import { studyDay } from '../src/lib/studyTime.ts';
import { drills } from '../src/lib/drills.ts';
import { sentenceWords } from '../src/lib/sentenceCheck.ts';

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
  url: 'https://test.local/', pretendToBeVisual: true,
});
globalThis.window = dom.window;
globalThis.document = window.document;
globalThis.localStorage = window.localStorage;
globalThis.HTMLElement = window.HTMLElement;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
document.hasFocus = () => true;
const host = document.getElementById('root');
const role = { userId: 'uid', isAdmin: true, email: 'test' };
const rows = [];
const clips = [];
const storage = {
  playTTS(...args) { clips.push(args); },
  stopTTS() {},
  async readReviews(uid) {
    assert.equal(uid, role.userId);
    return structuredClone(rows);
  },
  async reserve(uid, attempt) {
    assert.equal(uid, role.userId);
    if (storage.failNextSave) throw new Error('test failure');
    assert.ok(!rows.some(row => row.word === attempt.word && row.revision === attempt.revision),
      'An already open prompt must not be reserved again');
    assert.ok(!rows.some(row => row.word === attempt.word && row.sentence === attempt.sentence));
    rows.push({ ...attempt });
    return { ...attempt };
  },
  async practiseWord(uid, attempt) {
    assert.equal(uid, role.userId);
    const row = rows.find(r => r.word === attempt.word && r.revision === attempt.revision);
    assert.equal(row.result, null);
    assert.equal(row.sentence, attempt.sentence);
    row.practised_on = studyDay(Date.now());
    return { ...row };
  },
  async rateWord(uid, attempt, result) {
    assert.equal(uid, role.userId);
    if (storage.failNextRating) throw new Error('test failure');
    const row = rows.find(r => r.word === attempt.word && r.revision === attempt.revision);
    assert.equal(row.result, null);
    assert.ok(result === true || result === 'known', 'Again must leave the reserved card open');
    row.result = true;
    row.skip_state = result === 'known' ? 'known' : null;
    row.rated_at = new Date().toISOString();
    return { ...row };
  },
  async restoreWord(uid, attempt) {
    assert.equal(uid, role.userId);
    const row = rows.find(r => r.word === attempt.word && r.revision === attempt.revision);
    assert.equal(row.skip_state, 'known');
    row.skip_state = 'restored';
    return { ...row };
  },
};

// Use the real course, scheduler, and controls, replacing only the external services.
const bundle = await build({
  entryPoints: ['./src/components/SwedishCourse.tsx'],
  loader: { '.css': 'empty' },
  bundle: true, write: false, platform: 'node', format: 'cjs', packages: 'external', jsx: 'automatic',
  plugins: [{ name: 'offline', setup(build) {
    const mock = (filter, contents) => build.onLoad({ filter }, () => ({ contents, loader: 'js' }));
    mock(/[\\/]lib[\\/]wordStore\.ts$/, 'export class ChangedReview extends Error {} export const {readReviews,reserve,practiseWord,rateWord,restoreWord} = testStore;');
    mock(/[\\/]lib[\\/]studySync\.ts$/, 'export const syncStudyTime = async () => {};');
    mock(/[\\/]lib[\\/]tts\.ts$/, 'export const {playTTS, stopTTS} = testStore;');
    mock(/[\\/]components[\\/]AccountPanel\.tsx$/, 'export default function AccountPanel() {return null;}');
    mock(/[\\/]lib[\\/]supabase\.ts$/, 'export const supabase = {};');
  } }],
});
const module = { exports: {} };
new Function('require', 'module', 'exports', 'testStore', bundle.outputFiles[0].text)(
  createRequire(import.meta.url), module, module.exports, storage,
);
const Course = module.exports.default;
let root;
async function mount() {
  root = createRoot(host);
  await act(async () => root.render(createElement(Course, { role })));
  await act(async () => { await new Promise(resolve => window.setTimeout(resolve, 0)); });
}
async function unmount() {
  if (root) await act(async () => root.unmount());
  root = undefined;
}
afterEach(async () => { await unmount(); rows.length = 0; clips.length = 0; localStorage.clear(); });
after(() => dom.window.close());

function button(name) {
  return [...host.querySelectorAll('button')].find(b => b.textContent.trim() === name);
}
async function tap(element) {
  assert.ok(element, 'Expected a visible control');
  assert.ok(!element.disabled, 'Expected an enabled control');
  await act(async () => element.click());
}
async function swipe(face, dx, dy = 0) {
  await act(async () => {
    for (const [type, x, y] of [['pointerdown', 180, 90], ['pointermove', 180 + dx, 90 + dy], ['pointerup', 180 + dx, 90 + dy]]) {
      const event = new window.MouseEvent(type, { bubbles: true, clientX: x, clientY: y, cancelable: true });
      Object.assign(event, { pointerId: 1, pointerType: 'touch', isPrimary: true });
      face.dispatchEvent(event);
    }
  });
}
function checkPrompt(row) {
  const face = host.querySelector('.sc-face, .sc-builder');
  assert.ok(face);
  if (row.word.startsWith('sentence:')) {
    assert.equal(face.querySelector('.sc-builder-prompt').textContent, row.english);
    assert.equal(face.querySelector('.sc-builder-cue, .sc-grammar-context, .sc-note'), null);
    assert.ok(button('Check')?.disabled);
    assert.equal(button('Show words'), undefined);
    assert.equal(button('Flip card'), undefined);
    assert.equal(face.querySelectorAll('.sc-tile-bank button').length, sentenceWords(row.sentence).length);
    assert.equal(host.querySelector('.sc-swipe, .sc-face, .sc-gap, .sc-sentence'), null);
    assert.ok(!face.textContent.includes(row.sentence));
  } else {
    assert.ok(face.querySelector('[aria-label="blank"]'));
    assert.equal(face.querySelector('[lang="sv"]').textContent, splitSentence(row).join(''));
  }
  assert.ok(host.textContent.includes(row.english));
  assert.equal(host.querySelector('mark, details, [role="timer"]'), null);
  assert.doesNotMatch(host.textContent, /Previous sentences/i);
  assert.equal(host.querySelector('input, textarea'), null);
  assert.equal(button('Again'), undefined);
  assert.equal(button('I knew it'), undefined);
  return face;
}

function checkCount(completed, total = 20) {
  assert.equal(host.querySelector('.sc-playbar .sc-label')?.textContent, completed + ' / ' + total);
}

async function arrange(words) {
  for (const word of words) {
    const bank = [...host.querySelectorAll('.sc-tile-bank button:enabled')];
    await tap(bank.find(b => b.textContent.toLowerCase() === word.toLowerCase()));
  }
}

async function submitTiles(row, correct = true) {
  const words = sentenceWords(row.sentence);
  await arrange(correct ? words : words.reverse());
  await tap(button('Check'));
  assert.equal(host.querySelector('.sc-tile-feedback').dataset.match, String(correct));
}

async function clearPrompt(row) {
  if (row.word.startsWith('sentence:')) {
    await submitTiles(row);
    await tap(button('Continue'));
  } else {
    await tap(button('Flip card'));
    await tap(button('I knew it'));
  }
}

test('look up two neighbours and save each without grading the original or extending the session', async () => {
  const word = course.find(w => w.key === 'grannen');
  const sentence = 'Jag hälsar på grannen i trappan.';
  rows.push({ ...word.sentences.find(s => s.sentence === sentence), word: word.key, revision: 1, result: null, rated_at: null });
  await mount();
  await tap(button('Continue'));
  assert.equal(host.querySelector('.sc-word'), null);
  await tap(checkPrompt(rows[0]));
  assert.equal(host.querySelector('.sc-sentence').textContent, sentence);
  await tap(button('grannen'));
  assert.ok(host.textContent.includes('Already in practice'));
  assert.equal(button('Learn this word'), undefined);
  await tap(button('hälsar'));
  assert.match(host.querySelector('.sc-lookup').textContent, /say hello/);
  assert.match(host.querySelector('.sc-forms').textContent, /hälsa · hälsar · hälsade/);
  await tap(host.querySelector('.sc-pronounce'));
  assert.deepEqual(clips.at(-1), ['hälsar', 'sv']);
  await swipe(host.querySelector('.sc-face'), -100);
  await act(async () => window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight' })));
  assert.equal(rows.length, 1);
  assert.equal(rows[0].result, null);
  await tap(button('Learn this word'));
  assert.equal(host.querySelector('.sc-word-status').textContent, 'Saved for practice');
  await tap(button('trappan'));
  assert.match(host.querySelector('.sc-lookup').textContent, /the stairs/);
  assert.match(host.querySelector('.sc-note').textContent, /on the stairs/);
  await tap(button('Learn this word'));
  assert.deepEqual(rows.map(row => row.word), ['grannen', 'hälsar', 'trappan']);
  assert.equal(rows.every(row => row.result === null), true);
  assert.equal(new Set(rows.map(row => row.sentence)).size, 3);
  await tap(button('hälsar'));
  assert.equal(button('Learn this word'), undefined);
  await act(async () => window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape' })));
  assert.equal(host.querySelector('.sc-lookup'), null);
  assert.equal(document.activeElement, button('hälsar'));
  checkCount(0);
  await swipe(button('trappan'), -120);
  checkCount(0);
  await unmount();
  await mount();
  await tap(button('Continue'));
  checkCount(0);
  for (let i = 0; i < 20; i++) {
    if (button('Check')) {
      await clearPrompt(rows.at(-1));
      continue;
    }
    await tap(button('Flip card'));
    if (i === 19) assert.equal(host.querySelector('.sc-sentence').textContent, sentence);
    await tap(button('I knew it'));
  }
  assert.match(host.textContent, /20 \/ 20 cards today/);
  assert.equal(rows[1].result, null);
  assert.equal(rows[2].result, null);
  await tap(button('Keep playing'));
  const saved = rows[1];
  await tap(checkPrompt(saved));
  assert.equal(host.querySelector('mark').textContent, saved.answer);
  await tap(button('Again'));
  checkCount(0);
  await tap(checkPrompt(rows[2]));
  await tap(button('I knew it'));
  await tap(host.querySelector('[aria-label="Leave session"]'));
  await tap(host.querySelector('.sc-browse'));
  const entry = [...host.querySelectorAll('summary')].find(el => el.textContent.includes('trappan'));
  assert.match(entry.textContent, /the stairs/);
  assert.match(entry.textContent, /25%/);
});

test('a failed word save can be retried on the revealed card with no grade or duplicate', async () => {
  await mount();
  await tap(button('Play'));
  await tap(button('Flip card'));
  const token = [...host.querySelectorAll('.sc-word')].find(el => !el.closest('mark'));
  await tap(token);
  try {
    storage.failNextSave = true;
    await tap(button('Learn this word'));
    assert.match(host.querySelector('.sc-lookup [role=alert]').textContent, /try again/);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].result, null);
  } finally { storage.failNextSave = false; }
  await tap(button('Learn this word'));
  assert.equal(rows.length, 2);
  assert.equal(rows[1].word, token.textContent.toLowerCase());
  assert.equal(host.querySelector('.sc-lookup [role=alert]'), null);
  checkCount(0);
});

test('a failed sentence holds 11 / 20, rotates the same exercise to the back and survives a reload', async () => {
  await mount();
  assert.equal(button('Review').disabled, true);
  await tap(button('Play'));
  let firstMiss;
  let firstNote;
  for (let i = 0; i < 20; i++) {
    const row = rows[i];
    checkCount(i > 11 ? i - 1 : i);
    assert.equal(row.result, null);
    const face = checkPrompt(row);
    if (row.word.startsWith('sentence:')) {
      await swipe(face, 130);
      await swipe(face, -130);
      checkPrompt(row);
      await submitTiles(row, i !== 11 && i !== 19);
      if (i === 11) {
        firstMiss = { ...row };
        firstNote = host.querySelector('.sc-note').textContent;
        checkCount(11);
      }
      await tap(button('Continue'));
      if (i === 11) {
        checkCount(11);
        checkPrompt(rows[12]);
        assert.notEqual(rows[12].word, firstMiss.word);
      }
    } else {
      await tap(face);
      assert.ok(host.textContent.includes(row.sentence));
      assert.equal(row.result, null, 'Revealing alone must not count as a grade');
      if (i === 2) await swipe(face, 130);
      else await tap(button('I knew it'));
    }
    assert.equal(row.result, i === 11 || i === 19 ? null : true);
  }
  assert.equal(rows.length, 20);
  assert.equal(new Set(rows.map(r => r.word)).size, 20);
  checkCount(18);
  assert.equal(host.querySelector('.sc-finish'), null);
  checkPrompt(firstMiss);
  await submitTiles(firstMiss, false);
  assert.equal(host.querySelector('.sc-note').textContent, firstNote);
  assert.equal(host.querySelector('details'), null, 'unfinished attempts must not appear in history');
  assert.deepEqual(clips.at(-1), [firstMiss.sentence, 'sv', firstMiss.answer]);
  await tap(button('Continue'));
  checkCount(18);
  assert.deepEqual(rows[11], firstMiss);
  checkPrompt(rows[19]);
  await clearPrompt(rows[19]);
  checkCount(19);
  await unmount();
  await mount();
  assert.match(host.textContent, /19 \/ 20 cards today/);
  await tap(button('Continue'));
  checkCount(19);
  for (let i = 0; i < 2; i++) {
    checkPrompt(firstMiss);
    await submitTiles(firstMiss, false);
    assert.equal(host.querySelector('.sc-sentence').textContent, firstMiss.sentence);
    assert.equal(host.querySelector('.sc-note').textContent, firstNote);
    await tap(button('Continue'));
    checkCount(19);
    assert.deepEqual(rows[11], firstMiss);
    assert.equal(rows.length, 20);
  }
  checkPrompt(firstMiss);
  await submitTiles(firstMiss);
  checkCount(20);
  await tap(button('Continue'));
  assert.equal(rows.length, 20);
  assert.ok(rows.every(r => r.result === true));
  assert.equal(new Set(rows.map(r => r.sentence)).size, rows.length);
  assert.match(host.textContent, /Daily goal reached/);
  assert.match(host.textContent, /20 \/ 20 cards today/);
  await tap(button('Back home'));
  assert.equal(button('Review').disabled, true);
});

test('reopening a pending prompt preserves the attempt and consumes no extra sentence', async () => {
  await mount();
  await tap(button('Play'));
  const first = rows[0];
  await tap(checkPrompt(first));
  await unmount();
  await mount();
  await tap(button('Continue'));
  assert.equal(rows.length, 1);
  await tap(checkPrompt(first));
  await tap(button('I knew it'));
  assert.equal(first.result, true);
  assert.notEqual(rows[1].word, first.word);
});

test('a session from the previous release counts only cleared slots and keeps its open card', async () => {
  const [correct, missed, pending] = course;
  const at = new Date().toISOString();
  rows.push(
    { ...correct.sentences[0], word: correct.key, revision: 1, rated_at: at, result: true },
    { ...missed.sentences[0], word: missed.key, revision: 1, rated_at: at, result: false },
    { ...pending.sentences[0], word: pending.key, revision: 1, rated_at: null, result: null },
  );
  const oldHistory = structuredClone(rows.slice(0, 2));
  const queue = rows.map(({ word, revision, sentence }) => ({ word, revision, sentence }));
  queue.push({ word: missed.key, revision: 2, sentence: missed.sentences[1].sentence });
  localStorage.setItem('svenska:session:v1:uid:play', JSON.stringify({
    queue, index: 2, size: 3, startCount: 0, reviewOnly: false, skipped: 0, exhausted: false,
  }));
  await mount();
  await tap(button('Continue'));
  checkCount(1, 3);
  await tap(checkPrompt(rows[2]));
  await tap(button('I knew it'));
  checkCount(2, 3);
  assert.equal(rows[3].word, missed.key);
  assert.equal(rows[3].revision, 2);
  await tap(checkPrompt(rows[3]));
  await tap(button('Again'));
  checkCount(2, 3);
  assert.equal(rows.length, 4);
  await tap(checkPrompt(rows[3]));
  await tap(button('I knew it'));
  assert.match(host.textContent, /Session complete/);
  assert.deepEqual(rows.slice(0, 2), oldHistory);
});

test('a later-stage miss keeps the same sentence and mastery until that step is cleared', async () => {
  const word = course[0];
  // Place the first three successful steps far enough apart to make the next
  // review due. Only the test store is backdated, never the system clock.
  const past = days => new Date(Date.now() - days * 86400000).toISOString();
  rows.push({ ...word.sentences[0], word: word.key, revision: 1, rated_at: past(90), result: true });
  for (const [level, daysAgo] of [[25, 88], [50, 75], [75, 0]]) {
    await mount();
    assert.equal(button('Review').disabled, false);
    await tap(button('Review'));
    const active = { ...rows.at(-1) };
    assert.equal(active.word, word.key);
    assert.equal(active.revision, level / 25 + 1);
    assert.equal(new Set(rows.map(r => r.sentence)).size, rows.length);
    for (const grade of ['Again', 'I knew it']) {
      checkCount(0, 1);
      assert.deepEqual(rows.at(-1), active);
      assert.equal(host.querySelector('.sc-mastery').textContent, level + '%');
      await tap(checkPrompt(active));
      assert.equal(host.querySelector('.sc-sentence').textContent, active.sentence);
      assert.equal(host.querySelector('details').open, false);
      assert.equal(host.querySelectorAll('details section').length, level / 25);
      await tap(button(grade));
    }
    assert.equal(rows.at(-1).result, true);
    assert.match(host.textContent, /Session complete/);
    await unmount();
    if (daysAgo) rows.at(-1).rated_at = past(daysAgo);
  }
  assert.equal(rows.length, 4);
  await mount();
  assert.equal(button('Review').disabled, true);
  await tap(host.querySelector('.sc-browse'));
  assert.equal(host.querySelector('.sc-lib-level').textContent, '100%');
  assert.equal(host.querySelectorAll('.sc-lib-pair').length, 4);
});

test('redan at 25% shows one earned example and at 50% shows two, with the old miss only in the library', async () => {
  const word = course.find(w => w.key === 'redan');
  const example = text => word.sentences.find(s => s.sentence === text);
  const past = days => new Date(Date.now() - days * 86400000).toISOString();
  rows.push(
    { ...example('Är vi redan framme?'), word: word.key, revision: 1, rated_at: past(15), result: false },
    { ...example('Jag har redan ätit frukost.'), word: word.key, revision: 2, rated_at: past(15), result: true },
    { ...example('Hon kan redan läsa på svenska.'), word: word.key, revision: 3, rated_at: null, result: null },
  );
  const original = structuredClone(rows);
  await mount();
  await tap(button('Review'));
  for (const grade of ['Again', 'I knew it']) {
    checkCount(0, 1);
    await tap(checkPrompt(original[2]));
    assert.equal(host.querySelector('.sc-mastery').textContent, '25%');
    const details = host.querySelector('.sc-past');
    assert.equal(details.open, false);
    assert.equal(details.querySelector('summary').textContent, 'Previous sentences (1)');
    await tap(details.querySelector('summary'));
    assert.equal(details.open, true);
    assert.equal(details.querySelector('.sc-level-label').textContent, '25%');
    assert.equal(details.querySelector('[lang="sv"]').textContent, rows[1].sentence);
    assert.ok(!details.textContent.includes(rows[0].sentence));
    assert.ok(!details.textContent.includes(rows[2].sentence));
    assert.deepEqual(rows, original);
    await tap(button(grade));
  }
  await tap(button('Back home'));
  await tap(host.querySelector('.sc-browse'));
  await tap(host.querySelector('.sc-lib-entry > summary'));
  assert.equal(host.querySelector('.sc-lib-level').textContent, '50%');
  assert.deepEqual([...host.querySelectorAll('.sc-lib-history > .sc-lib-pair .sc-level-label')]
    .map(label => label.textContent), ['50%', '25%']);
  const other = host.querySelector('.sc-other');
  assert.equal(other.open, false);
  await tap(other.querySelector('summary'));
  assert.equal(other.querySelector('[lang="sv"]').textContent, rows[0].sentence);
  await unmount();
  rows[2].rated_at = past(12);
  await mount();
  await tap(button('Review'));
  await tap(button('Flip card'));
  assert.equal(host.querySelector('.sc-mastery').textContent, '50%');
  assert.equal(host.querySelector('.sc-past summary').textContent, 'Previous sentences (2)');
  assert.deepEqual([...host.querySelectorAll('.sc-past [lang="sv"]')].map(p => p.textContent),
    [rows[2].sentence, rows[1].sentence]);
});

test('the screenshot example explains the actual phrase, and a one-card Review must clear its miss', async () => {
  const word = course.find(w => w.key === 'redan');
  const example = word.sentences.find(s => s.sentence === 'Är vi redan framme?');
  rows.push({ ...word.sentences.find(s => s !== example), word: word.key, revision: 1,
    rated_at: new Date().toISOString(), result: false });
  rows.push({ ...example, word: word.key, revision: 2, rated_at: null, result: null });
  await mount();
  await tap(button('Review'));
  checkCount(0, 1);
  await tap(button('Flip card'));
  assert.match(host.querySelector('.sc-note').textContent, /redan framme/i);
  assert.doesNotMatch(host.querySelector('.sc-note').textContent, /har redan ätit/i);
  assert.equal(host.querySelector('.sc-mastery').textContent, '0%');
  assert.equal(host.querySelector('.sc-past'), null);
  assert.equal(host.querySelector('.sc-sentence').textContent, 'Är vi redan framme?');
  await tap(button('Again'));
  assert.equal(host.querySelector('.sc-finish'), null);
  checkCount(0, 1);
  checkPrompt(rows[1]);
  assert.equal(rows.length, 2);
  assert.equal(rows[1].result, null);
  await tap(button('Flip card'));
  assert.equal(host.querySelector('.sc-past'), null);
  assert.equal(host.querySelector('.sc-sentence').textContent, example.sentence);
  assert.match(host.querySelector('.sc-note').textContent, /redan framme/i);
  await tap(button('Known'));
  assert.match(host.textContent, /Session complete/);
  await tap(button('Back home'));
  assert.equal(button('Review').disabled, true);
  assert.match(host.textContent, /1 known/);
});

test('leaving on card two immediately offers Continue, and a cross-device rating closes the prompt', async () => {
  await mount();
  await tap(button('Play'));
  await tap(checkPrompt(rows[0]));
  await tap(button('I knew it'));
  await tap(host.querySelector('[aria-label="Leave session"]'));
  await tap(button('Continue'));
  assert.equal(rows.length, 2);
  checkCount(1);
  checkPrompt(rows[1]);
  rows[1].result = true;
  rows[1].rated_at = new Date().toISOString();
  await act(async () => document.dispatchEvent(new window.Event('visibilitychange')));
  assert.equal(host.querySelector('.sc-face'), null);
  assert.match(host.textContent, /already reviewed/);
  await tap(button('Back home'));
  await tap(button('Play'));
  assert.equal(rows.length, 3);
  checkPrompt(rows[2]);
});

test('the library hides ungraded words and reveals history only on request', async () => {
  await mount();
  await tap(button('Play'));
  await tap(checkPrompt(rows[0]));
  await tap(button('Again'));
  checkCount(0);
  await tap(checkPrompt(rows[1]));
  await tap(button('I knew it'));
  await tap(host.querySelector('[aria-label="Leave session"]'));
  assert.match(host.textContent, /1 \/ 20 cards today/);
  await tap(host.querySelector('.sc-browse'));
  assert.equal(host.querySelectorAll('details').length, 1);
  assert.equal(host.querySelector('details').open, false);
  assert.ok(!host.textContent.includes(rows[0].sentence));
  assert.ok(!host.textContent.includes(rows[2].sentence));
  await tap(host.querySelector('summary'));
  assert.ok(host.querySelector('details[open]').textContent.includes(rows[1].sentence));
  await tap(button('FSI Swedish'));
  assert.match(host.textContent, /1,822 sentences/);
  assert.equal(host.querySelectorAll('.sc-lib-pair').length, 25);
  await tap(button('Next'));
  assert.match(host.textContent, /26–50/);
  await tap(button('Back'));
  await tap(button('Continue'));
  checkCount(1);
  checkPrompt(rows[2]);
});

test('flip by tap, swipe, button or Space plays Swedish once, and the speaker replays it', async () => {
  await mount();
  await tap(button('Play'));
  for (let i = 0; i < 5; i++) {
    const front = checkPrompt(rows[i]);
    const expected = [rows[i].sentence, 'sv', rows[i].answer];
    const before = clips.length;
    if (rows[i].word.startsWith('sentence:')) {
      await clearPrompt(rows[i]);
      assert.deepEqual(clips.at(-1), expected);
      continue;
    }
    if (!i) {
      await swipe(front, 0);
      await tap(front); // compatibility click after touch
    } else if (i === 1) await swipe(front, -100);
    else if (i === 2) await tap(button('Flip card'));
    else await act(async () => window.dispatchEvent(new window.KeyboardEvent('keydown', { key: ' ' })));
    assert.equal(clips.length, before + 1);
    assert.deepEqual(clips.at(-1), expected);
    const speaker = host.querySelector('.sc-swipe [aria-label="Replay the Swedish sentence"]');
    assert.ok(speaker && !speaker.closest('.sc-face'));
    assert.equal(host.querySelector('.sc-meaning [aria-label="Replay the Swedish sentence"]'), null);
    await swipe(speaker.querySelector('svg'), -120);
    assert.equal(rows[i].result, null);
    await tap(speaker);
    assert.deepEqual(clips.at(-1), expected);
    await tap(button('I knew it'));
  }
  assert.equal(clips.length, 9);
});

test('Known skips a target across reloads and the library can restore it without repeating the sentence', async () => {
  await mount();
  await tap(button('Play'));
  const first = rows[0];
  assert.equal(button('Known'), undefined);
  await tap(checkPrompt(first));
  await tap(button('Known'));
  assert.equal(first.skip_state, 'known');
  checkCount(1);
  checkPrompt(rows[1]);
  await unmount();
  await mount();
  assert.match(host.textContent, /0 \/ 20 cards today/);
  assert.equal(button('Review').disabled, true);
  await tap(host.querySelector('.sc-browse'));
  await tap(host.querySelector('summary'));
  assert.equal(host.querySelector('.sc-lib-level').textContent, 'Known');
  await tap(button('Restore to practice'));
  await tap(button('Back'));
  await tap(button('Review'));
  assert.equal(rows[2].word, first.word);
  assert.notEqual(rows[2].sentence, first.sentence);
  checkPrompt(rows[2]);
});

test('the 20-card goal is a milestone, never a lock', async () => {
  await mount();
  await tap(button('Play'));
  for (let i = 0; i < 25; i++) {
    if (i === 20) {
      assert.match(host.textContent, /Daily goal reached/);
      await tap(button('Keep playing'));
    }
    checkCount(i % 20);
    checkPrompt(rows[i]);
    await clearPrompt(rows[i]);
  }
  await tap(host.querySelector('[aria-label="Leave session"]'));
  assert.match(host.textContent, /25 \/ 20 cards today/);
  assert.equal(button('Continue').disabled, false);
  assert.equal(host.querySelector('.sc-track div').style.width, '100%');
  assert.equal(host.querySelector('[role=timer]'), null);
});

test('a quiet day offers extra practice under Play without opening Review', async () => {
  for (const word of [...course, ...drills.values()]) {
    for (let i = 0; i < 2; i++) {
      rows.push({ ...word.sentences[i], word: word.key, revision: i + 1, result: true,
        rated_at: new Date(Date.now() - (5 - i * 2) * 86400000).toISOString() });
    }
  }
  await mount();
  assert.equal(button('Review').disabled, true);
  assert.match(host.textContent, /Extra practice/);
  await tap(button('Play'));
  assert.equal(host.querySelector('.sc-meta .sc-label').textContent, 'Extra practice');
  assert.equal(host.querySelector('.sc-mastery').textContent, '50%');
  const extra = rows.at(-1);
  await tap(button('Flip card'));
  await tap(button('I knew it'));
  assert.equal(extra.result, null);
  assert.equal(extra.practised_on, studyDay(Date.now()));
  await unmount();
  await mount();
  assert.equal(button('Review').disabled, true);
  assert.match(host.textContent, /1 \/ 20 cards today/);
  await tap(button('Continue'));
  checkCount(1);
  const missed = { ...rows.at(-1) };
  await tap(button('Flip card'));
  await tap(button('Again'));
  checkCount(1);
  await tap(host.querySelector('[aria-label="Leave session"]'));
  assert.equal(button('Review').disabled, true);
  assert.match(host.textContent, /1 \/ 20 cards today/);
  await tap(button('Continue'));
  for (let i = 1; i < 19; i++) {
    checkCount(i);
    await clearPrompt(rows.at(-1));
  }
  checkCount(19);
  assert.equal(host.querySelector('.sc-meta .sc-label').textContent, 'Extra practice');
  assert.equal(host.querySelector('.sc-mastery').textContent, '50%');
  await tap(button('Flip card'));
  assert.equal(host.querySelector('.sc-sentence').textContent, missed.sentence);
  await tap(button('I knew it'));
  await tap(button('Back home'));
  assert.equal(button('Review').disabled, true);
  assert.match(host.textContent, /20 \/ 20 cards today/);
  assert.equal(button('Continue'), undefined);
  assert.equal(rows.filter(row => row.practised_on && row.result === null).length, 20);
  await unmount();
  // Simulate arriving at the scheduled review in the isolated store.
  for (const row of rows.filter(r => r.word === extra.word)) {
    if (row.result) row.rated_at = new Date(Date.now() - (20 - row.revision * 2) * 86400000).toISOString();
    else row.practised_on = studyDay(Date.now() - 3 * 86400000);
  }
  await mount();
  await tap(button('Review'));
  checkCount(0, 1);
  await tap(checkPrompt(extra));
  assert.equal(host.querySelector('.sc-sentence').textContent, extra.sentence);
  assert.equal(host.querySelector('.sc-past summary').textContent, 'Previous sentences (2)');
  await tap(button('I knew it'));
  assert.equal(extra.result, true);
  assert.equal(rows.filter(r => r.word === extra.word).length, 3);
});

function openDrill(word, index = 0) {
  const { sentence, english, answer } = drills.get(word).sentences[index];
  const row = { sentence, english, answer, word, revision: 1, rated_at: null, result: null };
  rows.push(row);
  return row;
}

test('tiles handle repeated words, undo, immediate grading, audio and lookup without a flashcard', async () => {
  const row = openDrill('sentence:before-phrases');
  await mount();
  await tap(button('Continue'));
  checkPrompt(row);
  await swipe(host.querySelector('.sc-builder'), 0);
  await tap(host.querySelector('.sc-builder-prompt'));
  await act(async () => window.dispatchEvent(new window.KeyboardEvent('keydown', { key: ' ' })));
  checkPrompt(row);
  const bank = () => [...host.querySelectorAll('.sc-tile-bank button:enabled')];
  const words = row.sentence.toLowerCase().replace('.', '').split(' ');
  assert.notDeepEqual(bank().map(b => b.textContent), words);
  assert.equal(bank().filter(b => b.textContent === 'det').length, 2);
  await swipe(bank()[0], -100);
  await tap(bank()[0]);
  assert.ok(button('Check').disabled);
  await tap(host.querySelector('.sc-tile-answer button'));
  assert.equal(bank().length, words.length);
  for (const word of words) await tap(bank().find(b => b.textContent === word));
  assert.equal(bank().length, 0);
  assert.equal(clips.length, 0);
  checkCount(0);
  await tap(button('Check'));
  assert.equal(host.querySelector('.sc-tile-feedback').dataset.match, 'true');
  assert.equal(host.querySelector('.sc-note').textContent, drills.get(row.word).sentences[0].note);
  assert.equal(row.result, true);
  assert.equal(host.querySelector('.sc-mastery').textContent, '25%');
  checkCount(1);
  assert.equal(rows.length, 1, 'No new reservation until Continue');
  for (const name of ['Check', 'Again', 'I knew it', 'Known', 'Flip card']) assert.equal(button(name), undefined);
  assert.equal(host.querySelector('.sc-actions').children.length, 1);
  await swipe(host.querySelector('.sc-face'), -140);
  await act(async () => window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight' })));
  assert.equal(rows.length, 1);
  assert.deepEqual(clips, [[row.sentence, 'sv', row.answer]]);
  await tap(host.querySelector('.sc-replay'));
  assert.equal(clips.length, 2);
  await tap(host.querySelector('.sc-word'));
  assert.ok(host.querySelector('.sc-lookup'));
  await tap(button('Continue'));
  assert.equal(row.result, true);
  checkCount(1);
});

test('the sofa prompt requeues a room-first answer without grading it and clears on a sofa-first retry', async () => {
  const row = openDrill('sentence:place-or-move');
  assert.equal(row.sentence, 'Soffan står i vardagsrummet.');
  // A single due prompt lets the retry come straight back after Continue.
  row.revision = 2;
  const earlier = drills.get(row.word).sentences[1];
  rows.unshift({ ...earlier, word: row.word, revision: 1, result: true,
    rated_at: new Date(Date.now() - 3 * 86400000).toISOString() });
  await mount();
  await tap(button('Review'));
  checkPrompt(row);
  await unmount();
  await mount();
  await tap(button('Continue'));
  const face = checkPrompt(row);
  assert.equal(face.querySelector('.sc-builder-prompt').textContent, 'The sofa is in the living room.');
  assert.doesNotMatch(host.textContent, /begin with|start with|describe its position/i);
  assert.equal(clips.length, 0);
  await arrange(['i', 'vardagsrummet', 'står', 'soffan']);
  assert.doesNotMatch(host.textContent, /begin with|start with|describe its position/i);
  await tap(button('Check'));
  assert.equal(host.querySelector('.sc-tile-feedback').dataset.match, 'false');
  assert.match(host.querySelector('.sc-tile-feedback').textContent, /Your sentence works in Swedish/);
  assert.doesNotMatch(host.querySelector('.sc-tile-feedback').textContent, /Not quite|Correct!/);
  assert.equal(host.querySelector('.sc-tile-feedback [lang="sv"]').textContent, 'I vardagsrummet står soffan.');
  assert.equal(host.querySelector('.sc-sentence').textContent, row.sentence);
  assert.match(host.querySelector('.sc-note').textContent, /English starts with the sofa/);
  assert.equal(host.querySelector('.sc-mastery').textContent, '25%');
  assert.equal(row.result, null);
  checkCount(0, 1);
  await tap(button('Continue'));
  checkPrompt(row);
  await submitTiles(row);
  assert.equal(row.result, true);
  assert.equal(host.querySelector('.sc-mastery').textContent, '50%');
  checkCount(1, 1);
  assert.equal(rows.length, 2);
});

test('an older open exercise uses the current place-first prompt without modifying the saved example', async () => {
  const row = openDrill('sentence:place-first', 4);
  assert.equal(row.sentence, 'På bordet ligger boken.');
  row.english = 'The book is on the table.';
  const original = { ...row };
  await mount();
  await tap(button('Continue'));
  assert.equal(host.querySelector('.sc-builder-prompt').textContent, 'On the table lies the book.');
  await arrange(['boken', 'ligger', 'på', 'bordet']);
  await tap(button('Check'));
  assert.equal(host.querySelector('.sc-translation').textContent, 'On the table lies the book.');
  assert.equal(host.querySelector('.sc-tile-feedback').dataset.match, 'false');
  assert.deepEqual(row, original);
  checkCount(0);
  const session = JSON.parse(localStorage.getItem('svenska:session:v1:uid:play'));
  assert.equal(session.queue.at(-1).sentence, row.sentence);
});

test('incorrect verb placement automatically requeues, even if leaving on feedback', async () => {
  const row = openDrill('sentence:past-time', 1);
  await mount();
  await tap(button('Continue'));
  await arrange(['igår', 'jag', 'bakade', 'hemma']);
  await tap(button('Check'));
  assert.match(host.querySelector('.sc-tile-feedback').textContent, /Your order/);
  assert.match(host.querySelector('.sc-tile-feedback').textContent, /Not quite/);
  assert.equal(host.querySelector('.sc-sentence').textContent, row.sentence);
  assert.equal(button('Again'), undefined);
  assert.equal(button('I knew it'), undefined);
  assert.equal(row.result, null);
  checkCount(0);
  const session = JSON.parse(localStorage.getItem('svenska:session:v1:uid:play'));
  assert.equal(session.queue.at(-1).sentence, row.sentence);
  await unmount();
  await mount();
  await tap(button('Continue'));
  checkCount(0);
  assert.equal(rows[1].word, session.queue[0].word);
});

test('a matching answer is saved once at Check and survives closing before Continue', async () => {
  const row = openDrill('sentence:relative-som');
  await mount();
  await tap(button('Continue'));
  await submitTiles(row);
  assert.match(host.querySelector('.sc-tile-feedback').textContent, /Correct!/);
  assert.equal(row.result, true);
  checkCount(1);
  await unmount();
  await mount();
  assert.match(host.textContent, /1 \/ 20 cards today/);
  await tap(button('Continue'));
  assert.equal(rows.length, 2);
  assert.notEqual(rows[1].word, row.word);
  checkCount(1);
});

test('failed save keeps the checked tiles pending, Retry save cannot change the grade or replay audio', async () => {
  const row = openDrill('sentence:relative-som');
  await mount();
  await tap(button('Continue'));
  storage.failNextRating = true;
  try { await submitTiles(row); } finally { storage.failNextRating = false; }
  checkCount(0);
  assert.equal(row.result, null);
  assert.ok(host.querySelector('.sc-alert'));
  assert.equal(button('Continue'), undefined);
  await tap(button('Retry save'));
  assert.equal(row.result, true);
  assert.equal(clips.length, 1);
  assert.equal(host.querySelector('.sc-alert'), null);
  checkCount(1);
  await tap(button('Continue'));
  checkCount(1);
  assert.equal(rows.length, 2);
});

test('a grammar cue resolves ownership and Known can be restored separately from words', async () => {
  const row = openDrill('grammar:ownership');
  await mount();
  await tap(button('Continue'));
  const front = checkPrompt(row);
  assert.match(front.textContent, /belongs to Erik/);
  await tap(front);
  assert.equal(host.querySelector('mark').textContent, 'sin');
  assert.match(host.querySelector('.sc-note').textContent, /en fåtölj/);
  await tap(button('Known'));
  checkCount(1);
  await tap(host.querySelector('[aria-label="Leave session"]'));
  await tap(host.querySelector('.sc-browse'));
  assert.equal(host.querySelector('.sc-lib-level'), null);
  await tap(button('Grammar'));
  assert.doesNotMatch(host.textContent, /grammar:ownership/);
  assert.equal(host.querySelectorAll('.sc-guide .sc-lib-entry').length, 20);
  assert.equal(host.querySelector('.sc-lib-level').textContent, 'Known');
  const entry = host.querySelector('.sc-lib-entry');
  assert.equal(entry.open, false);
  await tap(entry.querySelector('summary'));
  assert.equal(entry.querySelector('[lang="sv"]').textContent, row.sentence);
  await tap(button('Restore to practice'));
  assert.equal(row.skip_state, 'restored');
  assert.equal(host.querySelector('.sc-lib-level').textContent, '0%');
  assert.equal(host.querySelector('.sc-restore'), null);
});

test('grammar guide lessons stay collapsed until requested and reach specific FSI pages', async () => {
  await mount();
  await tap(host.querySelector('.sc-browse'));
  await tap(button('Grammar'));
  assert.equal(host.querySelector('.sc-guide-body'), null);
  for (const summary of host.querySelectorAll('.sc-guide .sc-lib-entry > summary')) {
    await act(async () => {
      summary.click();
      await new Promise(resolve => window.setTimeout(resolve, 0));
    });
  }
  assert.equal(host.querySelectorAll('.sc-guide-body').length, 20);
  assert.ok(host.querySelectorAll('.sc-guide-scroll table').length > 10);
  const links = [...host.querySelectorAll('.sc-guide a')].map(a => a.href);
  for (const page of [77, 137, 139, 194, 416]) assert.ok(links.some(link => link.endsWith('.pdf#page=' + page)));
});
