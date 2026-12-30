import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, FlipHorizontal, Volume2 } from 'lucide-react';
import { reviewState, splitSentence, type Review, type Word } from '../lib/cloze';
import { playTTS } from '../lib/tts';

interface Props {
  word: Word;
  current: Review;
  past: Review[];
  busy: boolean;
  onRate: (known: boolean) => void;
}

export default function ClozeCard({ word, current, past, busy, onRate }: Props) {
  const [back, setBack] = useState(false);
  const [before, after] = splitSentence(current);
  const gesture = useRef<{ x: number; y: number; id: number } | null>(null);
  const { percent } = reviewState(past);
  const flip = () => { if (!back && !busy) setBack(true); };

  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if (busy || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === ' ' && !back && !(event.target instanceof HTMLElement && event.target.closest('button,summary'))) {
        event.preventDefault();
        setBack(true);
      }
      if (back && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
        event.preventDefault();
        onRate(event.key === 'ArrowRight');
      }
    };
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, [back, busy, onRate]);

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
        <span className="sc-label">{past.length ? 'Review' : 'New word'}</span>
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
      {!back && <span id="flip-hint" className="sc-hint"><FlipHorizontal size={17} />Tap or swipe to flip</span>}
    </div>
    {back && <div className="sc-extra">
      <div className="sc-meaning">
        <div><strong lang="sv">{current.word}</strong><span>{word.gloss}</span></div>
        <button type="button" className="sc-icon" aria-label="Listen to the Swedish sentence"
          onClick={() => void playTTS(current.sentence, 'sv', current.answer)}><Volume2 size={21}/></button>
      </div>
      <p className="sc-note">{word.tip}</p>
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
