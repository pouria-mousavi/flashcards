import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight, ChevronDown, ChevronLeft, ChevronRight, Search, Volume2 } from 'lucide-react';
import { course } from '../data/swedishCourse';
import { fsi } from '../data/swedishFsi';
import { groupHistory, identity, reviewState } from '../lib/cloze';
import { lookup } from '../lib/wordLookup';
import type { Review } from '../lib/cloze';
import { playTTS, stopTTS } from '../lib/tts';
import '../library.css';

const pageSize = 25;
const courseUrl = 'https://www.clozemaster.com/l/swe-eng/collections/fsi-swedish-basic-course';
const glosses = new Map(course.map(word => [word.key, word.gloss]));
const reference = fsi.map(([sentence, english], index) => ({
  sentence, english, index, search: identity(sentence + ' ' + english),
}));

function BilingualLine({ sentence, english }: { sentence: string; english: string }) {
  return (
    <div className="sc-lib-pair">
      <div>
        <p lang="sv">{sentence}</p>
        <p lang="en">{english}</p>
      </div>
      <button type="button" className="sc-lib-icon" aria-label={`Play Swedish audio for ${sentence}`}
        onClick={() => void playTTS(sentence, 'sv')}>
        <Volume2 size={17} aria-hidden="true" />
      </button>
    </div>
  );
}

interface Props {
  rows: Review[];
  onClose: () => void;
  onRestore: (row: Review) => void;
  busy: boolean;
}

export default function CourseLibrary({ rows, onClose, onRestore, busy }: Props) {
  const [personal, setPersonal] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => () => stopTTS(), []);

  const words = useMemo(() => {
    // A reserved card may still be face down. Don't expose its answer or example here.
    const groups = groupHistory(rows.filter(row => row.result !== null && row.rated_at));
    return [...groups].map(([key, history]) => {
      const gloss = glosses.get(key) ?? lookup(key).meaning;
      return {
        key, gloss, known: history.at(-1)?.skip_state === 'known',
        percent: reviewState(history).percent, history: history.reverse(),
        search: identity(key + ' ' + gloss),
      };
    }).sort((a, b) => a.key.localeCompare(b.key, 'sv'));
  }, [rows]);

  const query = identity(search);
  const results = personal
    ? words.filter(word => word.search.includes(query))
    : reference.filter(row => row.search.includes(query));
  const total = results.length;
  const pages = Math.ceil(total / pageSize);
  const current = Math.min(page, Math.max(0, pages - 1));
  const start = current * pageSize;
  const count = total.toLocaleString('en');
  const unit = personal ? (total === 1 ? 'word' : 'words') : (total === 1 ? 'sentence' : 'sentences');

  function chooseView(next: boolean) {
    if (personal === next) return;
    setPersonal(next);
    setSearch('');
    setPage(0);
  }

  function showPage(next: number) {
    setPage(next);
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView?.({ block: 'start' });
  }

  return (
    <section className="sc-lib" aria-label="Swedish library">
      <button type="button" disabled={busy} className="sc-lib-back" onClick={onClose}>
        <ArrowLeft size={17} aria-hidden="true" /> Back
      </button>
      <h1>Library</h1>
      <div className="sc-lib-switch" role="group" aria-label="Browse">
        <button type="button" aria-pressed={personal} onClick={() => chooseView(true)}>My words</button>
        <button type="button" aria-pressed={!personal} onClick={() => chooseView(false)}>FSI Swedish</button>
      </div>
      {!personal && <p className="sc-lib-credit">
        <a href={courseUrl} target="_blank" rel="noopener noreferrer">
          FSI Swedish Basic Course on Clozemaster <ArrowUpRight size={14} aria-hidden="true" />
        </a>
      </p>}
      <label className="sc-lib-search">
        <Search size={17} aria-hidden="true" />
        <input type="search" value={search} placeholder="Search in Swedish or English"
          aria-label="Search in Swedish or English" onChange={event => {
            setSearch(event.currentTarget.value);
            setPage(0);
          }} />
      </label>
      <h2 className="sc-lib-count" ref={heading} tabIndex={-1} aria-live="polite" aria-atomic="true">
        {pages > 1 && `${start + 1}–${Math.min(start + pageSize, total)} of `}{count} {unit}
      </h2>
      {total === 0 ? <p className="sc-lib-empty">
        {personal && !words.length ? 'Your words will appear here after you rate your first card.' : 'No matches. Try a shorter search.'}
      </p> : (
        <ul className="sc-lib-list">
          {results.slice(start, start + pageSize).map(item => 'history' in item ? (
            <li key={item.key}>
              <details className="sc-lib-entry">
                <summary>
                  <span className="sc-lib-title">
                    <strong lang="sv">{item.key}</strong>
                    <span lang="en">{item.gloss}</span>
                  </span>
                  <span className="sc-lib-level">{item.known ? 'Known' : item.percent + '%'}</span>
                  <ChevronDown size={16} aria-hidden="true" />
                </summary>
                <div className="sc-lib-history">
                  {item.known && <button className="sc-restore" type="button" disabled={busy}
                    onClick={() => onRestore(item.history[0])}>Restore to practice</button>}
                  <h3>Previous sentences</h3>
                  {item.history.map(row => <BilingualLine key={row.revision} sentence={row.sentence} english={row.english} />)}
                </div>
              </details>
            </li>
          ) : (
            <li key={item.index}><BilingualLine sentence={item.sentence} english={item.english} /></li>
          ))}
        </ul>
      )}
      {pages > 1 && <nav className="sc-lib-pager" aria-label="Library pages">
        <button type="button" disabled={current === 0} onClick={() => showPage(current - 1)}>
          <ChevronLeft size={16} aria-hidden="true" /> Previous
        </button>
        <span>{current + 1} / {pages}</span>
        <button type="button" disabled={current === pages - 1} onClick={() => showPage(current + 1)}>
          Next <ChevronRight size={16} aria-hidden="true" />
        </button>
      </nav>}
      <p className="sc-lib-credit">
        <a href="./swedish-dictionary.txt" target="_blank" rel="noopener noreferrer">
          Word definitions and forms adapted from Folkets lexikon · CC BY-SA 2.5
        </a>
      </p>
    </section>
  );
}
