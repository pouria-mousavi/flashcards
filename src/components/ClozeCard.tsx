import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCheck, FlipHorizontal, Volume2 } from 'lucide-react';
import { reviewState, splitSentence, type Review, type Word } from '../lib/cloze';
import { sentenceNote } from '../lib/sentenceNote';
import { playTTS, stopTTS } from '../lib/tts';

interface Props {
  word: Word;
  current: Review;
  today: string;
  past: Review[];
  busy: boolean;
  onRate: (rating: boolean | 'known') => void;
}

export default function ClozeCard({ word, current, today, past, busy, onRate }: Props) {
  const [back, setBack] = useState(false);
  const [before, after] = splitSentence(current);
  const note = back ? sentenceNote(word, current) : null;
  const gesture = useRef<{ x: number; y: number; id: number } | null>(null);
  const { percent, due } = reviewState(past);
  const early = due > today;
  const revealed = useRef(false);
  const play = useCallback(() => {
    void playTTS(current.sentence, 'sv', current.answer);
  }, [current.sentence, current.answer]);
  const flip = useCallback(() => {
    // Keep playback inside the gesture. A touch may also dispatch a click.
    if (busy || revealed.current) return;
    revealed.current = true;
    setBack(true);
    play();
  }, [busy, play]);
  useEffect(() => () => stopTTS(), []);

  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if (busy || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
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
  }, [back, busy, onRate, flip]);

  return <article className="sc-card">
    <div className="sc-swipe" onPointerDown={event => {
      if (busy || event.isPrimary === false || event.button > 0) return;
      gesture.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
      event.currentTarget.setPointerCapture?.(event.pointerId);
    }} onPointerCancel={() => { gesture.current = null; }}
    onPointerUp={event => {
      const start = gesture.current;
      gesture.current = null;
      if (!start || start.id !== event.pointerId || busy) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        if (back) onRate(dx > 0);
        else flip();
      } else if (Math.hypot(dx, dy) < 10) flip();
    }}>
      <div className="sc-meta">
        <span className="sc-label">{early ? 'Extra practice' : due ? 'Review' : 'New word'}</span>
        <span className="sc-mastery" aria-label={percent + '% mastered'}>
          {[25, 50, 75, 100].map(level => <i key={level} data-on={level <= percent} />)}
          {percent}%
        </span>
      </div>
      <button className="sc-face" type="button" aria-describedby={back ? undefined : 'flip-hint'} aria-disabled={back}
        onClick={flip}>
        <span className="sc-pair" key={String(back)} aria-live="polite">
          <span lang="sv" className="sc-sentence">{before}{back
            ? <mark>{current.answer}</mark>
            : <span className="sc-gap" role="img" aria-label="blank" />}{after}</span>
          <span className="sc-translation">{current.english}</span>
        </span>
      </button>
      {back ? (
        // Keep the swipe area from capturing taps and drags on replay.
        <button type="button" className="sc-icon sc-replay" aria-label="Replay the Swedish sentence"
          disabled={busy} onPointerDown={event => event.stopPropagation()} onClick={play}>
          <Volume2 size={22} />
        </button>
      ) : <span id="flip-hint" className="sc-hint"><FlipHorizontal size={17} />Tap or swipe to flip</span>}
    </div>
    {back && <div className="sc-extra">
      <div className="sc-meaning">
        <div><strong lang="sv">{current.word}</strong><span>{word.gloss}</span></div>
        <button type="button" className="sc-known" disabled={busy} onClick={() => onRate('known')}
          title="Skip this word until you restore it in My words"><CheckCheck size={16}/>Known</button>
      </div>
      {note && <p className="sc-note">{note}</p>}
      {past.length > 0 && <details className="sc-past">
        <summary>Previous sentences ({past.length})</summary>
        {[...past].reverse().map(item => <section key={item.revision}>
          <p lang="sv">{item.sentence}</p><p>{item.english}</p>
        </section>)}
      </details>}
    </div>}
    <div className="sc-actions">
      {back ? <>
        <button className="sc-button sc-again" disabled={busy} onClick={() => onRate(false)}><ArrowLeft size={19}/>Again</button>
        <button className="sc-button" disabled={busy} onClick={() => onRate(true)}>I knew it<ArrowRight size={19}/></button>
      </> : <button className="sc-button" onClick={flip}><FlipHorizontal size={19}/>Flip card</button>}
    </div>
  </article>;
}
