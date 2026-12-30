import test, { after, afterEach, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';
import { createElement, act } from 'react';

const appUrl = 'https://pouria-mousavi.github.io/flashcards/';
const dom = new JSDOM('<div id="root"></div>', { url: 'https://test.local/flashcards/' });
globalThis.window = dom.window;
globalThis.document = window.document;
globalThis.location = window.location;
globalThis.localStorage = window.localStorage;
globalThis.sessionStorage = window.sessionStorage;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
// React checks for browser input events when its client module loads.
const { createRoot } = await import('react-dom/client');
const host = document.getElementById('root');
const session = { user: { id: 'user-id', email: 'learner@example.com' } };
const calls = [];
let notify, root;
const record = method => async (...args) => {
  calls.push([method, ...args]);
  return { data: {}, error: null };
};
const backend = {
  auth: {
    onAuthStateChange(callback) {
      notify = callback;
      return { data: { subscription: { unsubscribe() { notify = undefined; } } } };
    },
    resetPasswordForEmail: record('reset'),
    signInWithPassword: record('signIn'),
    updateUser: record('update'),
    signOut: record('signOut'),
  },
  from(table) {
    assert.equal(table, 'approved_users');
    return {
      select() { return this; },
      eq() { return this; },
      async maybeSingle() { return { data: { is_admin: true }, error: null }; },
    };
  },
};

const bundle = await build({
  entryPoints: ['./src/CourseApp.tsx'],
  loader: { '.css': 'empty' },
  bundle: true, write: false, platform: 'node', format: 'cjs', packages: 'external', jsx: 'automatic',
  define: { 'import.meta.env': JSON.stringify({ BASE_URL: '/flashcards/' }) },
  plugins: [{ name: 'offline', setup(build) {
    const stub = (filter, contents) => build.onLoad({ filter }, () => ({ contents, loader: 'js' }));
    stub(/[\\/]lib[\\/]supabase\.ts$/, 'export const supabase = backend, isConfigured = true;');
    stub(/[\\/]lib[\\/]tts\.ts$/, 'export const setTtsTier = () => {};');
    stub(/[\\/]SwedishCourse\.tsx$/, 'export default () => "Swedish course";');
    stub(/[\\/]App\.tsx$/, 'export default () => "Previous app";');
  } }],
});
const module = { exports: {} };
new Function('require', 'module', 'exports', 'backend', bundle.outputFiles[0].text)(
  createRequire(import.meta.url), module, module.exports, backend,
);

beforeEach(async () => {
  root = createRoot(host);
  await act(async () => root.render(createElement(module.exports.default)));
});
afterEach(async () => {
  await act(async () => root.unmount());
  calls.length = 0;
  window.history.replaceState(null, '', '/flashcards/');
  localStorage.clear();
  sessionStorage.clear();
});
after(() => window.close());

async function emit(event, currentSession) {
  await act(async () => {
    notify(event, currentSession);
    // Let CourseApp run its deferred role lookup.
    await new Promise(resolve => window.setTimeout(resolve, 0));
  });
}
async function click(label) {
  const button = [...host.querySelectorAll('button')].find(b => b.textContent.trim() === label);
  assert.ok(button, 'Missing button ' + label);
  await act(async () => button.click());
}
async function fill(input, value) {
  assert.ok(input, 'Missing input');
  await act(async () => {
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(input, value);
    input.dispatchEvent(new window.Event('input', { bubbles: true }));
  });
}

test('only an explicit reset request sends email, with the deployed app as the return URL', async () => {
  await emit('INITIAL_SESSION', null);
  await click('Forgot password?');
  await fill(host.querySelector('input[type=email]'), session.user.email);
  assert.deepEqual(calls, []);
  await click('Send reset link');
  assert.deepEqual(calls, [['reset', session.user.email, { redirectTo: appUrl }]]);
  assert.match(host.querySelector('[role=status]').textContent, /check your inbox/i);
});

test('an expired link offers a fresh request without sending it automatically', async () => {
  window.history.replaceState(null, '', '#error=access_denied&error_code=otp_expired');
  await emit('INITIAL_SESSION', null);
  assert.match(host.querySelector('[role=alert]').textContent, /expired/i);
  assert.ok(host.querySelector('input[type=email]'));
  assert.deepEqual(calls, []);
});

test('username-only accounts cannot request email at a synthetic address', async () => {
  await emit('INITIAL_SESSION', null);
  await click('Forgot password?');
  await fill(host.querySelector('input[type=email]'), 'friend@SVENSKA.LOCAL');
  await click('Send reset link');
  assert.match(host.querySelector('[role=alert]').textContent, /username-only/i);
  assert.deepEqual(calls, []);
});

test('a recovery session stays in the password form until both passwords match', async () => {
  await emit('PASSWORD_RECOVERY', session);
  await emit('INITIAL_SESSION', session);
  const fields = host.querySelectorAll('input[type=password]');
  assert.equal(fields.length, 2);
  const password = 'Example-password-123!';
  await fill(fields[0], password);
  await fill(fields[1], password + 'typo');
  await click('Update password');
  assert.match(host.querySelector('[role=alert]').textContent, /match/i);
  assert.deepEqual(calls, []);
  await fill(fields[1], password);
  assert.deepEqual(calls, []);
  await click('Update password');
  assert.deepEqual(calls, [['update', { password }]]);
  assert.match(host.textContent, /Password updated/);
  await click('Continue to Swedish');
  assert.equal(host.textContent, 'Swedish course');
});

test('an existing email session opens the course without requesting a password change', async () => {
  await emit('INITIAL_SESSION', session);
  assert.equal(host.textContent, 'Swedish course');
  assert.deepEqual(calls, []);
});

test('ordinary username sign-in still works', async () => {
  await emit('INITIAL_SESSION', null);
  const password = 'Test-only-123!';
  await fill(host.querySelector('input[autocomplete=username]'), 'Friend');
  await fill(host.querySelector('input[type=password]'), password);
  await click('Log in');
  const email = 'friend@svenska.local';
  await emit('SIGNED_IN', { user: { id: 'friend-id', email } });
  assert.equal(host.textContent, 'Swedish course');
  assert.deepEqual(calls, [['signIn', { email, password }]]);
});
