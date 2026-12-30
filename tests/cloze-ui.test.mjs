import test, { after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';
import { createElement, act } from 'react';
import { createRoot } from 'react-dom/client';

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
const storage = {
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
    assert.ok(!rows.some(row => row.sentence === attempt.sentence));
    rows.push({ ...attempt });
    return { ...attempt };
  },
  async rateWord(uid, attempt, result) {
    assert.equal(uid, role.userId);
    const row = rows.find(r => r.sentence === attempt.sentence);
    assert.equal(row.result, null);
    assert.equal(typeof result, 'boolean');
    row.result = result;
    row.rated_at = new Date().toISOString();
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
    mock(/[\\/]lib[\\/]wordStore\.ts$/, 'export class ChangedReview extends Error {} export const {readReviews,reserve,rateWord} = testStore;');
    mock(/[\\/]lib[\\/]studySync\.ts$/, 'export const syncStudyTime = async () => {};');
    mock(/[\\/]lib[\\/]tts\.ts$/, 'export const playTTS = () => {};');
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
afterEach(async () => { await unmount(); rows.length = 0; localStorage.clear(); });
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

test('play, swipe to reveal, miss one word, then review that word in a fresh sentence with history hidden', async () => {
  await mount();
  assert.equal(button('Review').disabled, true);
  await tap(button('Play'));
  for (let i = 0; i < 5; i++) {
    const row = rows[i];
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
    else if (i === 2) await swipe(face, 130);
    else await tap(button('I knew it'));
    assert.equal(row.result, i !== 1);
  }
  assert.equal(new Set(rows.map(r => r.word)).size, 5);
  await tap(button('Back home'));
  await tap(button('Review'));
  const previous = rows[1];
  const retry = rows[5];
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
  assert.equal(rows.length, 6);
  assert.equal(retry.result, false);
  await tap(button('Back home'));
  await tap(button('Review'));
  const third = rows[6];
  assert.equal(third.word, previous.word);
  assert.ok(![previous.sentence, retry.sentence].includes(third.sentence));
  await tap(checkPrompt(third));
  assert.equal(host.querySelector('details').open, false);
  await tap(button('I knew it'));
  assert.equal(third.result, true);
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

test('leaving on card two immediately offers Continue, and a cross-device rating closes the prompt', async () => {
  await mount();
  await tap(button('Play'));
  await tap(checkPrompt(rows[0]));
  await tap(button('I knew it'));
  await tap(host.querySelector('[aria-label="Leave round"]'));
  await tap(button('Continue'));
  assert.equal(rows.length, 2);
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
  await tap(host.querySelector('[aria-label="Leave round"]'));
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
