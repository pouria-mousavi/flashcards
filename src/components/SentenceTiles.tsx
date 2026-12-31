import { useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { checkSentence, sentenceWords, type SentenceResult } from '../lib/sentenceCheck';
import '../tiles.css';

interface Props {
  sentence: string;
  english: string;
  cue: string;
  busy: boolean;
  onCheck: (result: SentenceResult) => void;
}

function shuffled(sentence: string) {
  const words = sentenceWords(sentence);
  const bank = [...words];
  for (let i = bank.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [bank[i], bank[j]] = [bank[j], bank[i]];
  }
  // An accepted alternative is also a solution. Avoid handing either one
  // to the learner in reading order, even with repeated words.
  if (checkSentence(sentence, bank).match !== 'miss') {
    for (let i = 1; i < bank.length; i++) {
      [bank[0], bank[i]] = [bank[i], bank[0]];
      if (checkSentence(sentence, bank).match === 'miss') break;
    }
  }
  return bank;
}

export default function SentenceTiles({ sentence, english, cue, busy, onCheck }: Props) {
  const [bank] = useState(() => shuffled(sentence));
  // Indices refer to the shuffled bank. Repeated words have independent slots.
  const [order, setOrder] = useState<number[]>([]);
  const bankRef = useRef<HTMLDivElement>(null);
  const submit = useRef<HTMLButtonElement>(null);
  const ready = order.length === bank.length && order.length > 0;

  return <>
    <div className="sc-builder">
      <div className="sc-builder-prompt">
        <span className="sc-builder-english" lang="en">{english}</span>
        <span className="sc-builder-cue">{cue}</span>
      </div>
      <div ref={bankRef} className="sc-tile-bank" role="group" aria-label="Swedish words to add">
        {bank.map((word, index) => {
          const used = order.includes(index);
          return <button key={index} type="button" className="sc-tile" lang="sv" disabled={busy || used}
            aria-hidden={used} data-used={used}
            onClick={event => {
              if (!event.detail) {
                const next = [...(bankRef.current?.querySelectorAll<HTMLButtonElement>('button:enabled') ?? [])]
                  .find(el => el !== event.currentTarget);
                if (next) next.focus({ preventScroll: true });
                else queueMicrotask(() => submit.current?.focus());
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
    </div>
    <div className="sc-actions">
      <button ref={submit} type="button" className="sc-button" disabled={busy || !ready}
        onClick={() => onCheck(checkSentence(sentence, order.map(i => bank[i])))}>
        <Check size={19} aria-hidden="true"/>Check
      </button>
    </div>
  </>;
}
