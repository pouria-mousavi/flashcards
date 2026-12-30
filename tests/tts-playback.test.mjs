import test, { afterEach, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { playTTS, setTtsTier, stopTTS } from '../src/lib/tts.ts';

const clips = [];
const voices = [];
let cancelled;

beforeEach(() => {
  cancelled = 0;
  globalThis.Audio = class {
    constructor(url) {
      this.url = new URL(url);
      this.request = Promise.withResolvers();
      this.paused = false;
      clips.push(this);
    }
    play() { return this.request.promise; }
    pause() { this.paused = true; }
  };
  globalThis.SpeechSynthesisUtterance = class {
    constructor(text) { this.text = text; }
  };
  globalThis.window = {
    speechSynthesis: {
      cancel() { cancelled++; },
      getVoices() { return [{ lang: 'en-US' }, { lang: 'sv-SE' }]; },
      speak(utterance) { voices.push(utterance); },
    },
  };
});

afterEach(() => {
  stopTTS();
  setTtsTier('azure');
  clips.length = voices.length = 0;
  delete globalThis.window;
  delete globalThis.Audio;
  delete globalThis.SpeechSynthesisUtterance;
});

test('replay interrupts a loading clip without leaking its rejected play into speech synthesis', async () => {
  const first = playTTS('Vad behöver du?', 'sv', 'behöver');
  const replay = playTTS('Vad behöver du?', 'sv', 'behöver');
  await first;
  assert.equal(clips.length, 2);
  assert.equal(clips[0].paused, true);
  assert.equal(clips[1].paused, false);
  assert.equal(clips[1].url.searchParams.get('lang'), 'sv');
  assert.equal(clips[1].url.searchParams.get('q'), 'Vad behöver du?');
  assert.equal(clips[1].url.searchParams.get('emph'), 'behöver');
  clips[0].request.reject(new Error('interrupted'));
  await Promise.resolve();
  assert.equal(voices.length, 0);
  clips[1].onended();
  await replay;
});

test('leaving a card cancels pending audio and ignores a late network failure', async () => {
  const pending = playTTS('Vi åker.', 'sv');
  const lateError = clips[0].onerror;
  stopTTS();
  await pending;
  assert.equal(clips[0].paused, true);
  lateError();
  clips[0].request.reject(new Error('gone'));
  await Promise.resolve();
  assert.equal(voices.length, 0);
});

test('one Swedish device utterance covers both an audio error and a rejected play', async () => {
  let done = false;
  const playing = playTTS('Här är boken.', 'sv').then(() => { done = true; });
  clips[0].onerror();
  clips[0].request.reject(new Error('unavailable'));
  await Promise.resolve();
  assert.equal(voices.length, 1);
  assert.equal(voices[0].text, 'Här är boken.');
  assert.equal(voices[0].voice.lang, 'sv-SE');
  assert.equal(done, false);
  voices[0].onend();
  await playing;
});

test('switching from a fallback to another sentence settles speech even without an end event', async () => {
  const first = playTTS('Hej!', 'sv');
  clips[0].request.reject(new Error('offline'));
  await Promise.resolve();
  const second = playTTS('God morgon.', 'sv');
  await first;
  assert.equal(cancelled, 1);
  voices[0].onerror();
  stopTTS();
  assert.equal(clips[1].paused, true);
  await second;
});

test('device-only playback never uses cloud audio and settles on error or unsupported devices', async () => {
  setTtsTier('browser');
  const first = playTTS('First');
  const second = playTTS('Second');
  await first;
  assert.equal(cancelled, 1);
  assert.equal(voices[1].lang, 'en-US');
  voices[1].onerror();
  await second;
  delete window.speechSynthesis;
  await playTTS('Third');
  assert.equal(clips.length, 0);
});
