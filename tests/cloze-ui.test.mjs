import test, { after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';
import { createElement, act } from 'react';
import { createRoot } from 'react-dom/client';
import { course } from '../src/data/swedishCourse.ts';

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
    const saved = rows.find(row => row.word === attempt.word && row.revision === attempt.revision);
    if (saved) {
      assert.equal(saved.sentence, attempt.sentence);
      assert.equal(saved.result, null);
      return { ...saved };
    }
    assert.ok(!rows.some(row => row.word === attempt.word && row.sentence === attempt.sentence));
    rows.push({ ...attempt });
    return { ...attempt };
  },
  async rateWord(uid, attempt, result) {
    assert.equal(uid, role.userId);
    const row = rows.find(r => r.word === attempt.word && r.revision === attempt.revision);
    assert.equal(row.result, null);
    if (result !== 'known') assert.equal(typeof result, 'boolean');
    row.result = result !== false;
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
    mock(/[\\/]lib[\\/]wordStore\.ts$/, 'export class ChangedReview extends Error {} export const {readReviews,reserve,rateWord,restoreWord} = testStore;');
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
  const face = host.querySelector('.sc-face');
  assert.ok(face);
  assert.ok(face.querySelector('[aria-label="blank"]'));
  const [before, after] = row.sentence.split(row.answer);
  assert.ok(face.textContent.includes(before.trim()) && face.textContent.includes(after.trim()));
  assert.ok(host.textContent.includes(row.english));
  assert.ok(!face.querySelector('[lang="sv"]').textContent.toLowerCase().includes(row.answer.toLowerCase()));
  assert.equal(host.querySelector('mark, details, [role="timer"]'), null);
  assert.doesNotMatch(host.textContent, /Previous sentences/i);
  assert.equal(host.querySelector('input, textarea'), null);
  assert.equal(button('Again'), undefined);
  assert.equal(button('I knew it'), undefined);
  return face;
}

test('play 20, retry all misses without leaving, and repeat misses again with fresh, face-down cards', async () => {
  await mount();
  assert.equal(button('Review').disabled, true);
  await tap(button('Play'));
  for (let i = 0; i < 20; i++) {
    const row = rows[i];
    assert.equal(host.querySelector('.sc-playbar .sc-label').textContent, (i + 1) + ' / 20');
    assert.equal(row.result, null);
    const face = checkPrompt(row);
    if (i === 1) {
      await swipe(face, 5, 120);
      checkPrompt(row);
      await swipe(face, -130);
    } else {
      await tap(face);
    }
    assert.ok(host.textContent.includes(row.sentence));
    assert.equal(row.result, null, 'Revealing alone must not count as a grade');
    if (i === 1) await swipe(face, -130);
    else if (i === 19) await tap(button('Again'));
    else if (i === 2) await swipe(face, 130);
    else await tap(button('I knew it'));
    assert.equal(row.result, i !== 1 && i !== 19);
  }
  assert.equal(new Set(rows.map(r => r.word)).size, 20);
  assert.equal(host.querySelector('.sc-playbar .sc-label').textContent, '2 left');
  assert.equal(host.querySelector('.sc-finish'), null);
  const previous = rows[1];
  const retry = rows[20];
  assert.equal(retry.word, previous.word);
  assert.notEqual(retry.sentence, previous.sentence);
  assert.equal(retry.revision, 2);
  const front = checkPrompt(retry);
  assert.ok(!host.textContent.includes(previous.english));
  await tap(front);
  const summary = [...host.querySelectorAll('summary')].find(s => /previous sentences/i.test(s.textContent));
  assert.ok(summary);
  const details = summary.closest('details');
  assert.equal(details.open, false);
  await tap(summary);
  assert.equal(details.open, true);
  assert.ok(details.textContent.includes(previous.sentence));
  assert.ok(details.textContent.includes(previous.english));
  assert.ok(!details.textContent.includes(retry.sentence));
  await tap(button('Again'));
  assert.equal(rows.length, 22);
  assert.equal(retry.result, false);
  assert.equal(rows[21].word, rows[19].word);
  assert.notEqual(rows[21].sentence, rows[19].sentence);
  await tap(checkPrompt(rows[21]));
  await tap(button('I knew it'));
  assert.equal(host.querySelector('.sc-playbar .sc-label').textContent, '1 left');
  await unmount();
  await mount();
  await tap(button('Continue'));
  assert.equal(host.querySelector('.sc-playbar .sc-label').textContent, '1 left');
  const third = rows[22];
  assert.equal(third.word, previous.word);
  assert.ok(![previous.sentence, retry.sentence].includes(third.sentence));
  await tap(checkPrompt(third));
  assert.equal(host.querySelector('details').open, false);
  await tap(button('Again'));
  assert.equal(third.result, false);
  assert.equal(rows[23].word, third.word);
  await tap(checkPrompt(rows[23]));
  await tap(button('I knew it'));
  assert.equal(rows[23].result, true);
  assert.equal(new Set(rows.map(r => r.sentence)).size, rows.length);
  assert.match(host.textContent, /Daily goal reached/);
  assert.match(host.textContent, /20 \/ 20 words today/);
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

test('the screenshot example explains the actual phrase, and a one-card Review must clear its miss', async () => {
  const word = course.find(w => w.key === 'redan');
  const example = word.sentences.find(s => s.sentence === 'Är vi redan framme?');
  rows.push({ ...word.sentences.find(s => s !== example), word: word.key, revision: 1,
    rated_at: new Date().toISOString(), result: false });
  rows.push({ ...example, word: word.key, revision: 2, rated_at: null, result: null });
  await mount();
  await tap(button('Review'));
  await tap(button('Flip card'));
  assert.match(host.querySelector('.sc-note').textContent, /redan framme/i);
  assert.doesNotMatch(host.querySelector('.sc-note').textContent, /har redan ätit/i);
  assert.equal(host.querySelector('details').open, false);
  assert.equal(host.querySelector('.sc-sentence').textContent, 'Är vi redan framme?');
  await tap(button('Again'));
  assert.equal(host.querySelector('.sc-finish'), null);
  assert.equal(host.querySelector('.sc-playbar .sc-label').textContent, '1 left');
  assert.ok(host.querySelector('.sc-gap'));
  assert.equal(rows[2].word, 'redan');
  assert.notEqual(rows[2].sentence, example.sentence);
  await tap(button('Flip card'));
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
  assert.equal(host.querySelector('.sc-playbar .sc-label').textContent, '2 / 20');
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
  await tap(host.querySelector('[aria-label="Leave session"]'));
  await tap(host.querySelector('.sc-browse'));
  assert.equal(host.querySelectorAll('details').length, 1);
  assert.equal(host.querySelector('details').open, false);
  assert.ok(!host.textContent.includes(rows[1].sentence));
  await tap(host.querySelector('summary'));
  assert.ok(host.querySelector('details[open]').textContent.includes(rows[0].sentence));
  await tap(button('FSI Swedish'));
  assert.match(host.textContent, /1,822 sentences/);
  assert.equal(host.querySelectorAll('.sc-lib-pair').length, 25);
  await tap(button('Next'));
  assert.match(host.textContent, /26–50/);
  await tap(button('Back'));
  await tap(button('Continue'));
  checkPrompt(rows[1]);
});

test('flip by tap, swipe, button or Space plays Swedish once, and the speaker replays it', async () => {
  await mount();
  await tap(button('Play'));
  for (let i = 0; i < 4; i++) {
    const front = checkPrompt(rows[i]);
    const expected = [rows[i].sentence, 'sv', rows[i].answer];
    assert.equal(clips.length, 2 * i);
    if (!i) {
      await swipe(front, 0);
      await tap(front); // compatibility click after touch
    } else if (i === 1) await swipe(front, -100);
    else if (i === 2) await tap(button('Flip card'));
    else await act(async () => window.dispatchEvent(new window.KeyboardEvent('keydown', { key: ' ' })));
    assert.equal(clips.length, 2 * i + 1);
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
  assert.equal(clips.length, 8);
});

test('Known skips a target across reloads and the library can restore it without repeating the sentence', async () => {
  await mount();
  await tap(button('Play'));
  const first = rows[0];
  assert.equal(button('Known'), undefined);
  await tap(checkPrompt(first));
  await tap(button('Known'));
  assert.equal(first.skip_state, 'known');
  checkPrompt(rows[1]);
  await unmount();
  await mount();
  assert.match(host.textContent, /0 \/ 20 words today/);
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

test('the 20-word goal is a milestone, never a lock', async () => {
  await mount();
  await tap(button('Play'));
  for (let i = 0; i < 25; i++) {
    if (i === 20) {
      assert.match(host.textContent, /Daily goal reached/);
      await tap(button('Keep playing'));
    }
    assert.equal(host.querySelector('.sc-playbar .sc-label').textContent, (i % 20 + 1) + ' / 20');
    await tap(checkPrompt(rows[i]));
    await tap(button('I knew it'));
  }
  await tap(host.querySelector('[aria-label="Leave session"]'));
  assert.match(host.textContent, /25 \/ 20 words today/);
  assert.equal(button('Continue').disabled, false);
  assert.equal(host.querySelector('.sc-track div').style.width, '100%');
  assert.equal(host.querySelector('[role=timer]'), null);
});

test('a quiet day offers extra practice under Play without opening Review', async () => {
  for (const word of course) {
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
  await tap(button('Flip card'));
  await tap(button('I knew it'));
  await tap(host.querySelector('[aria-label="Leave session"]'));
  assert.equal(button('Review').disabled, true);
  assert.match(host.textContent, /1 \/ 20 words today/);
  await tap(button('Continue'));
  await tap(button('Flip card'));
  await tap(button('Again'));
  await tap(host.querySelector('[aria-label="Leave session"]'));
  assert.equal(button('Review').disabled, false);
  await tap(button('Review'));
  assert.equal(host.querySelector('.sc-meta .sc-label').textContent, 'Review');
  assert.equal(host.querySelector('.sc-mastery').textContent, '0%');
});
