import { useRef, useState } from 'react';
import { Check, LayoutGrid } from 'lucide-react';
import { isWord, lookup, tokenize } from '../lib/wordLookup';
import '../tiles.css';

interface Props {
  sentence: string;
  english: string;
  cue: string;
  back: boolean;
  busy: boolean;
  onFlip: () => void;
}

function shuffled(words: string[]) {
  const bank = [...words];
  for (let i = bank.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [bank[i], bank[j]] = [bank[j], bank[i]];
  }
  // Compare the visible words, since swapping identical tiles changes nothing.
  if (bank.every((word, i) => words[i] === word)) {
    const other = bank.findIndex(word => word !== bank[0]);
    if (other > 0) [bank[0], bank[other]] = [bank[other], bank[0]];
  }
  return bank;
}

export default function SentenceTiles({ sentence, english, cue, back, busy, onFlip }: Props) {
  const [bank, setBank] = useState<string[]>([]);
  // Indices refer to the shuffled bank. Repeated words have independent slots.
  const [order, setOrder] = useState<number[]>([]);
  const bankRef = useRef<HTMLDivElement>(null);
  const words = tokenize(sentence).flatMap(piece => isWord(piece) ? [piece] : piece.match(/\d+/g) ?? []);
  const initial = words[0];
  if (initial && !['Name', 'Place'].includes(lookup(initial).kind)) words[0] = initial.toLowerCase();
  const attempt = order.map(index => bank[index]);

  if (back) {
    if (!attempt.length) return null;
    const complete = attempt.length === words.length;
    const match = complete && attempt.every((word, i) => word === words[i]);
    return <div className="sc-tile-feedback" data-match={match} role="status">
      {match ? <><Check size={17} aria-hidden="true"/>Matches the example</> : <>
        <span>{complete ? 'Your order' : 'You started with'}</span>
        <strong lang="sv">{attempt.join(' ')}</strong>
      </>}
    </div>;
  }

  const prompt = <>
    <span className="sc-builder-english" lang="en">{english}</span>
    <span className="sc-builder-cue">{cue}</span>
  </>;

  return <div className="sc-builder" data-open={!!bank.length} onClick={event => event.stopPropagation()}
    onPointerDown={event => { if (bank.length) event.stopPropagation(); }}>
    {!bank.length ? <>
      <button type="button" className="sc-builder-prompt" disabled={busy} onClick={onFlip}>{prompt}</button>
      <button type="button" className="sc-button sc-outline sc-show-words" disabled={busy}
        onPointerDown={event => event.stopPropagation()} onClick={() => setBank(shuffled(words))}>
        <LayoutGrid size={18} aria-hidden="true"/>Show words
      </button>
    </> : <>
      <div className="sc-builder-prompt">{prompt}</div>
      <div ref={bankRef} className="sc-tile-bank" role="group" aria-label="Swedish words to add">
        {bank.map((word, index) => {
          const used = order.includes(index);
          return <button key={index} type="button" className="sc-tile" lang="sv" disabled={busy || used}
            aria-hidden={used} data-used={used}
            onClick={event => {
              if (!event.detail) {
                const next = [...(bankRef.current?.querySelectorAll<HTMLButtonElement>('button:enabled') ?? [])]
                  .filter(el => el !== event.currentTarget);
                next[0]?.focus({ preventScroll: true });
              }
              setOrder(previous => [...previous, index]);
            }}>{word}</button>;
        })}
      </div>
      <div className="sc-tile-answer" role="group" aria-label="Your sentence. Tap a word to remove it." aria-live="polite">
        {!order.length && <span>Tap the words in order</span>}
        {order.map(index => (
          <button key={index} type="button" className="sc-tile" lang="sv" disabled={busy}
            onClick={() => setOrder(previous => previous.filter(i => i !== index))}>{bank[index]}</button>
        ))}
      </div>
    </>}
  </div>;
}
