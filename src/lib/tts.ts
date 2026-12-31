// Locale-aware text-to-speech.
//
// Plays audio through the Supabase `tts` edge function, which uses Azure neural
// voices (native Swedish prosody) and falls back to Google Translate TTS if
// Azure errors. The `lang` query param selects the voice locale. Falls back to
// the browser's SpeechSynthesis if the proxy itself is unreachable.

const TTS_ENDPOINT = 'https://dgqkwzuykhmcxvajumne.supabase.co/functions/v1/tts';

// Bump this to bust stale cached clips (the endpoint caches audio for 24h, so
// clips fetched before a voice change keep replaying the old engine until this
// changes the request URL). Spoken variants also change the audio URL.
const TTS_VERSION = 'v3';

export type TtsLang = 'en' | 'sv';

const BROWSER_LOCALE: Record<TtsLang, string> = {
  en: 'en-US',
  sv: 'sv-SE',
};

// Use common spoken forms only in the audio request. Swedish letters are
// word characters too, so avoid changing parts of compounds and inflections.
export function spokenSwedish(text: string): string {
  return text.replace(/(?<![\p{L}\p{M}\p{N}_])(?:i\s*morgon|någon|något)(?![\p{L}\p{M}\p{N}_])/giu, match => {
    const word = match.toLowerCase();
    const spoken = word === 'någon' ? 'nån' : word === 'något' ? 'nåt' : 'i morron';
    if (match === match.toUpperCase()) return spoken.toUpperCase();
    return match[0] === word[0] ? spoken : spoken[0].toUpperCase() + spoken.slice(1);
  });
}

// One owner across both the audio element and local speech synthesis.
let stopCurrent: (() => void) | undefined;

export function stopTTS(): void {
  stopCurrent?.();
}

// Voice tier. The author ('azure') gets the neural cloud voice through the
// edge function; shared friends ('browser') use the device's built-in voice —
// zero server cost and no drain on the author's Azure quota. App sets this
// from the signed-in user's role.
let ttsTier: 'azure' | 'browser' = 'azure';
export function setTtsTier(tier: 'azure' | 'browser'): void {
  ttsTier = tier;
}

// `emphasis` (optional) is a verbatim substring of `text` that should carry the
// sentence stress (betoning). The edge function wraps it in SSML <prosody> so the
// neural voice puts the focus on that word, the way a native speaker would.
// Returns a promise that settles when the clip finishes (or is interrupted by
// the next play, or fails). Every existing caller ignores it and is unaffected;
// ChapterReview's "Play all" awaits it to chain a chapter's sentences in order.
export function playTTS(text?: string | null, lang: TtsLang = 'en', emphasis?: string | null): Promise<void> {
  if (!text) return Promise.resolve();
  stopTTS();
  const spoken = lang === 'sv' ? spokenSwedish(text) : text;
  const stress = lang === 'sv' && emphasis ? spokenSwedish(emphasis) : emphasis;

  return new Promise<void>(resolve => {
    let audio: HTMLAudioElement | undefined;
    let speaking = false;

    const releaseAudio = () => {
      if (!audio) return;
      audio.onended = audio.onpause = audio.onerror = null;
      audio.pause();
      audio = undefined;
    };
    const finish = () => {
      if (stopCurrent !== stop) return;
      stopCurrent = undefined;
      resolve();
    };
    const stop = () => {
      // Some browsers omit pause/end on cancellation. Settle the caller now,
      // before pause() rejects any pending play() promise.
      finish();
      releaseAudio();
      if (speaking) window.speechSynthesis.cancel();
    };
    stopCurrent = stop;

    const speakBrowser = () => {
      // A failed clip can emit both an error event and a rejected promise,
      // even after a new card has taken over.
      if (stopCurrent !== stop || speaking) return;
      releaseAudio();
      try {
        if (!window.speechSynthesis) return finish();
        const utterance = new SpeechSynthesisUtterance(spoken);
        utterance.lang = BROWSER_LOCALE[lang];
        const voice = window.speechSynthesis.getVoices().find(v => v.lang.toLowerCase().startsWith(lang));
        if (voice) utterance.voice = voice;
        utterance.rate = 0.92;
        utterance.onend = utterance.onerror = finish;
        speaking = true;
        window.speechSynthesis.speak(utterance);
      } catch {
        finish();
      }
    };

    if (ttsTier === 'browser') return speakBrowser();
    try {
      let url = `${TTS_ENDPOINT}?lang=${lang}&v=${TTS_VERSION}&q=${encodeURIComponent(spoken)}`;
      if (stress && spoken.includes(stress)) url += `&emph=${encodeURIComponent(stress)}`;
      audio = new Audio(url);
      audio.onended = audio.onpause = finish;
      audio.onerror = speakBrowser;
      void audio.play().catch(speakBrowser);
    } catch {
      speakBrowser();
    }
  });
}
