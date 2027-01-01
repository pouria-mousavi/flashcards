import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCheck, CircleCheck, FlipHorizontal, Plus, RotateCcw, Volume2, X } from 'lucide-react';
import { masteryProgress, reviewState, splitSentence, type Review, type Word } from '../lib/cloze';
import { sentenceNote } from '../lib/sentenceNote';
import { playTTS, stopTTS } from '../lib/tts';
import { isWord, lookup, tokenize } from '../lib/wordLookup';
import SentenceTiles from './SentenceTiles';
import type { SentenceResult } from '../lib/sentenceCheck';

interface Props {
  word: Word;
  current: Review;
  today: string;
  past: Review[];
  busy: boolean;
  onRate: (rating: boolean | 'known') => void;
  checked?: SentenceResult;
  graded?: Review;
  saved: boolean;
  onCheck: (result: SentenceResult) => void;
  onContinue: () => void;
  wordStatus?: (surface: string) => 'learning' | 'known' | 'saved' | undefined;
  onLearn?: (surface: string) => Promise<void>;
}

interface LookupProps extends Pick<Props, 'busy' | 'onLearn' | 'wordStatus' | 'current'> {
  surface: string;
  onClose: () => void;
}

function WordDetails({ surface, current, busy, wordStatus, onLearn, onClose }: LookupProps) {
  const [save, setSave] = useState<'idle' | 'pending' | 'saved' | 'failed'>('idle');
  const close = useRef<HTMLButtonElement>(null);
  const entry = lookup(surface, current.sentence);
  const status = wordStatus?.(surface) ?? (surface.toLowerCase() === current.word ? 'learning' : undefined);
  const locked = busy || save === 'pending';
  const message = status === 'known' ? 'Marked known. Restore it in My words.'
    : save === 'saved' || status === 'saved' ? 'Saved for practice'
    : status === 'learning' ? 'Already in practice' : '';

  useEffect(() => { close.current?.focus(); }, []);

  async function learn() {
    if (!onLearn || locked || message || !entry.learnable) return;
    setSave('pending');
    try {
      await onLearn(surface);
      setSave('saved');
    } catch {
      setSave('failed');
    }
  }

  return <section className="sc-lookup" aria-labelledby="word-heading">
    <div className="sc-meaning">
      <div>
        <strong id="word-heading" lang="sv">{surface}</strong>
        <span>{entry.kind}</span>
      </div>
      <button type="button" className="sc-icon sc-pronounce" aria-label={`Hear ${surface} in Swedish`}
        onClick={() => void playTTS(surface, 'sv')}><Volume2 size={21}/></button>
      <button type="button" className="sc-icon" ref={close} disabled={locked} aria-label="Close word details"
        onClick={onClose}><X size={20}/></button>
    </div>
    <p>{entry.meaning}</p>
    {entry.forms && <p className="sc-forms" lang="sv">{entry.forms}</p>}
    {entry.note && <p className="sc-note">{entry.note}</p>}
    {message ? <p className="sc-word-status" role="status">{message}</p>
      : entry.learnable && onLearn && <button type="button" className="sc-button sc-outline sc-learn"
        disabled={locked} onClick={learn}><Plus size={18}/>{save === 'pending' ? 'Saving…' : 'Learn this word'}</button>}
    {save === 'failed' && !message && <p role="alert">Couldn’t save this word. Check your connection and try again.</p>}
  </section>;
}

export default function ClozeCard({ word, current, today, past, busy, onRate, wordStatus, onLearn,
  checked, graded, saved, onCheck, onContinue }: Props) {
  const [back, setBack] = useState(false);
  const [selection, setSelection] = useState<{ id: string; surface: string }>();
  const trigger = useRef<HTMLButtonElement>(null);
  const closeLookup = useCallback(() => {
    setSelection(undefined);
    trigger.current?.focus({ preventScroll: true });
  }, []);
  const [before, after] = splitSentence(current);
  const detail = back && word.personal ? lookup(current.answer, current.sentence) : undefined;
  const building = word.kind === 'sentence';
  const exercise = word.kind && word.sentences.find(s => s.sentence === current.sentence);
  // Older reservations keep their original translation. Use the current
  // prompt on both sides so a resumed exercise asks for the graded order.
  const english = building && exercise ? exercise.english : current.english;
  const note = word.kind ? exercise?.note : back && (detail?.note ?? sentenceNote(word, current));
  const gesture = useRef<{ x: number; y: number; id: number } | null>(null);
  const dragged = useRef(false);
  const prior = masteryProgress(past);
  const { due } = prior;
  const { percent } = graded ? reviewState([...past, graded]) : prior;
  const early = due > today;
  const revealed = useRef(false);
  const play = useCallback(() => {
    void playTTS(current.sentence, 'sv', current.answer);
  }, [current.sentence, current.answer]);
  const flip = useCallback(() => {
    // Keep playback inside the gesture. A touch may also dispatch a click.
    if (building || busy || revealed.current) return;
    revealed.current = true;
    setBack(true);
    play();
  }, [building, busy, play]);
  useEffect(() => () => stopTTS(), []);

  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if (busy || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
      if (selection) {
        if (event.key === 'Escape') closeLookup();
        return;
      }
      if (building) return;
      if (event.key === ' ' && !back && !(event.target instanceof HTMLElement && event.target.closest('button,summary'))) {
        event.preventDefault();
        flip();
      }
      if (back && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
        event.preventDefault();
        onRate(event.key === 'ArrowRight');
      }
    };
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, [back, busy, building, onRate, flip, selection, closeLookup]);

  function words(text: string, part: string) {
    return tokenize(text).map((surface, index) => {
      if (!isWord(surface)) return surface;
      const id = part + index;
      const selected = selection?.id === id;
      return <button key={id} type="button" className="sc-word" aria-pressed={selected} disabled={busy}
        onClick={event => {
          if (dragged.current && event.detail > 0) return;
          if (selected) return closeLookup();
          trigger.current = event.currentTarget;
          setSelection({ id, surface });
        }}>{surface}</button>;
    });
  }

  const meta = <div className="sc-meta">
    <span className="sc-label">{early ? 'Extra practice' : due ? 'Review' : word.kind ? 'New pattern' : 'New word'}</span>
    <span className="sc-mastery" aria-label={percent + '% mastered'}>
      {[25, 50, 75, 100].map(level => <i key={level} data-on={level <= percent} />)}
      {percent}%
    </span>
  </div>;

  if (building && !checked) {
    return <article className="sc-card sc-build">
      {meta}
      <SentenceTiles sentence={current.sentence} english={english} busy={busy}
        onCheck={result => {
          if (busy || revealed.current) return;
          revealed.current = true;
          play();
          onCheck(result);
        }}/>
    </article>;
  }

  const correct = checked?.match === 'exact';
  const differentOrder = checked?.match === 'different-order';
  return <article className={building ? 'sc-card sc-build' : 'sc-card'}>
    <div className={building ? 'sc-result' : 'sc-swipe'} onPointerDown={event => {
      if (building || busy || event.isPrimary === false || event.button > 0) return;
      dragged.current = false;
      if (selection) return;
      gesture.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
      // Capture on the word itself so a tap produces a native button click.
      // Its pointerup still bubbles here when a swipe starts over the text.
      const owner = (event.target as Element).closest('.sc-word') ?? event.currentTarget;
      owner.setPointerCapture?.(event.pointerId);
    }} onPointerCancel={() => { gesture.current = null; }}
    onPointerUp={event => {
      const start = gesture.current;
      gesture.current = null;
      if (!start || start.id !== event.pointerId || busy || selection) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      dragged.current = Math.hypot(dx, dy) >= 10;
      if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        if (back) onRate(dx > 0);
        else flip();
      } else if (!dragged.current) flip();
    }}>
      {meta}
      {checked && <div className="sc-tile-feedback" data-match={correct} data-order={differentOrder} role="status">
        <strong>{correct ? <><CircleCheck size={23}/>Correct!</>
          : <><RotateCcw size={21}/>{differentOrder ? 'Different word order' : 'Not quite'}</>}</strong>
        {!correct && <>
          <div>{differentOrder ? 'Your sentence works in Swedish' : 'Your order'}</div>
          <span lang="sv">{checked.attempt}</span>
          <div>{differentOrder ? 'Match the structure of the English prompt' : 'Try this order'}</div>
        </>}
      </div>}
      <div className="sc-face" data-back={back} aria-live="polite" onClick={back || building ? undefined : flip}>
        {back || building ? <div className="sc-pair">
          <span lang="sv" className="sc-sentence">{words(before, 'before')}<mark>{words(current.answer, 'answer')}</mark>{words(after, 'after')}</span>
          <span className="sc-translation">{english}</span>
        </div> : <button className="sc-pair" type="button" aria-describedby="flip-hint">
          <span lang="sv" className="sc-sentence">{before}<span className="sc-gap" role="img" aria-label="blank" />{after}</span>
          <span className="sc-translation">{current.english}</span>
          {exercise?.cue && <span className="sc-grammar-context">{exercise.cue}</span>}
        </button>}
      </div>
      {back || building ? (
        // Keep the swipe area from capturing taps and drags on replay.
        <div className="sc-listen">
          <button type="button" className="sc-icon sc-replay" aria-label="Replay the Swedish sentence"
            disabled={busy} onPointerDown={event => event.stopPropagation()} onClick={play}>
            <Volume2 size={22} />
          </button>
          <span className="sc-hint">Tap a word for its meaning</span>
        </div>
      ) : <span id="flip-hint" className="sc-hint"><FlipHorizontal size={17} />Tap or swipe to flip</span>}
    </div>
    {(back || building) && <div className="sc-extra">
      {selection ? <WordDetails key={selection.id} surface={selection.surface} current={current}
        busy={busy} wordStatus={wordStatus} onLearn={onLearn} onClose={closeLookup}/> : <>
        <div className="sc-meaning">
          {word.kind ? <div><strong>{word.gloss}</strong>
            <span>{exercise?.fsi ? 'FSI example' : 'Practice for ' + word.tip}</span></div>
            : <div><strong lang="sv">{current.word}</strong><span>{detail?.meaning ?? word.gloss}</span></div>}
          {!building && <button type="button" className="sc-known" disabled={busy} onClick={() => onRate('known')}
            title={word.kind ? 'Skip this pattern until you restore it in Grammar' : 'Skip this word until you restore it in My words'}><CheckCheck size={16}/>Known</button>}
        </div>
        {note && <p className="sc-note">{note}</p>}
      </>}
      {prior.levels.length > 0 && <details className="sc-past">
        <summary>Previous sentences ({prior.levels.length})</summary>
        {[...prior.levels].reverse().map(({ percent, row }) => <section key={row.revision}>
          <span className="sc-level-label">{percent}%</span>
          <p lang="sv">{row.sentence}</p><p lang="en">{row.english}</p>
        </section>)}
      </details>}
    </div>}
    <div className="sc-actions">
      {building ? <button type="button" className="sc-button" disabled={busy} onClick={onContinue}>
        {saved ? 'Continue' : busy ? 'Saving…' : 'Retry save'}<ArrowRight size={19}/>
      </button> : back ? <>
        <button className="sc-button sc-again" disabled={busy} onClick={() => onRate(false)}><ArrowLeft size={19}/>Again</button>
        <button className="sc-button" disabled={busy} onClick={() => onRate(true)}>I knew it<ArrowRight size={19}/></button>
      </> : <button className="sc-button" onClick={flip}><FlipHorizontal size={19}/>Flip card</button>}
    </div>
  </article>;
}
