import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight, ChevronDown, ChevronLeft, ChevronRight, Search, Volume2 } from 'lucide-react';
import { course } from '../data/swedishCourse';
import { fsi } from '../data/swedishFsi';
import { groupHistory, identity, masteryProgress } from '../lib/cloze';
import { drills } from '../lib/drills';
import { lookup } from '../lib/wordLookup';
import type { Review } from '../lib/cloze';
import { playTTS, stopTTS } from '../lib/tts';
import GrammarGuide from './GrammarGuide';
import '../library.css';

const pageSize = 25;
const courseUrl = 'https://www.clozemaster.com/l/swe-eng/collections/fsi-swedish-basic-course';
const glosses = new Map(course.map(word => [word.key, word.gloss]));
const reference = fsi.map(([sentence, english], index) => ({
  sentence, english, index, search: identity(sentence + ' ' + english),
}));

function BilingualLine({ sentence, english, percent }: { sentence: string; english: string; percent?: number }) {
  return (
    <div className="sc-lib-pair">
      <div>
        {percent !== undefined && <span className="sc-level-label">{percent}%</span>}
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

type View = 'words' | 'grammar' | 'fsi';

export default function CourseLibrary({ rows, onClose, onRestore, busy }: Props) {
  const [view, setView] = useState<View>('words');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => () => stopTTS(), []);

  const studied = useMemo(() => {
    // A reserved card may still be face down. Don't expose its answer or example here.
    const groups = groupHistory(rows.filter(row => row.result !== null && row.rated_at));
    return [...groups].map(([key, history]) => {
      const drill = drills.get(key);
      // Older reviews remain readable even when a pattern leaves the course.
      const pattern = !!drill || /^(grammar|sentence):/.test(key);
      const category = key.startsWith('sentence:') ? 'Sentence building' : 'Grammar';
      const title = pattern ? drill?.gloss ?? category : key;
      const subtitle = pattern
        ? drill ? `${category} · ${drill.tip}` : 'Past practice'
        : glosses.get(key) ?? lookup(key).meaning;
      const { percent, levels } = masteryProgress(history);
      const last = history.at(-1)!;
      const earned = new Set(levels.map(level => level.row.revision));
      const other = history.filter(row => !earned.has(row.revision)).reverse();
      return {
        key, title, subtitle, pattern, last, known: last.skip_state === 'known',
        percent, levels: levels.reverse(), other,
        search: identity([title, subtitle, ...history.flatMap(row => [row.sentence, row.english])].join(' ')),
      };
    }).sort((a, b) => a.title.localeCompare(b.title, 'sv'));
  }, [rows]);

  const query = identity(search);
  const grammar = view === 'grammar';
  const results = view === 'fsi'
    ? reference.filter(row => row.search.includes(query))
    : studied.filter(item => item.pattern === grammar && item.search.includes(query));
  const total = results.length;
  const pages = Math.ceil(total / pageSize);
  const current = Math.min(page, Math.max(0, pages - 1));
  const start = current * pageSize;
  const count = total.toLocaleString('en');
  const unit = view === 'fsi' ? 'sentence' : grammar ? 'pattern' : 'word';

  function chooseView(next: View) {
    if (view === next) return;
    stopTTS();
    setView(next);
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
        <button type="button" aria-pressed={view === 'words'} onClick={() => chooseView('words')}>My words</button>
        <button type="button" aria-pressed={grammar} onClick={() => chooseView('grammar')}>Grammar</button>
        <button type="button" aria-pressed={view === 'fsi'} onClick={() => chooseView('fsi')}>FSI Swedish</button>
      </div>
      {view === 'fsi' && <p className="sc-lib-credit">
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
        {grammar && 'My practice · '}
        {pages > 1 && `${start + 1}–${Math.min(start + pageSize, total)} of `}{count} {unit}{total !== 1 && 's'}
      </h2>
      {total === 0 && !grammar && <p className="sc-lib-empty">
        {view === 'words' && !query ? 'Your words will appear here after you rate your first word.' : 'No matches. Try a shorter search.'}
      </p>}
      {grammar && !total && !query && <p className="sc-lib-empty">Grammar and sentence building cards appear here after you rate them.</p>}
      {total > 0 && (
        <ul className="sc-lib-list">
          {results.slice(start, start + pageSize).map(item => 'levels' in item ? (
            <li key={item.key}>
              <details className="sc-lib-entry">
                <summary>
                  <span className="sc-lib-title">
                    <strong lang={item.pattern ? 'en' : 'sv'}>{item.title}</strong>
                    <span lang="en">{item.subtitle}</span>
                  </span>
                  <span className="sc-lib-level">{item.known ? 'Known' : item.percent + '%'}</span>
                  <ChevronDown size={16} aria-hidden="true" />
                </summary>
                <div className="sc-lib-history">
                  {item.known && <button className="sc-restore" type="button" disabled={busy}
                    onClick={() => onRestore(item.last)}>Restore to practice</button>}
                  {item.levels.length > 0 && <h3>Completed levels</h3>}
                  {item.levels.map(({ percent, row }) => <BilingualLine key={row.revision} percent={percent}
                    sentence={row.sentence} english={row.english} />)}
                  {item.other.length > 0 && <details className="sc-other">
                    <summary>Other attempts ({item.other.length})</summary>
                    {item.other.map(row => <BilingualLine key={row.revision} sentence={row.sentence} english={row.english} />)}
                  </details>}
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
      {grammar && <GrammarGuide search={search} />}
      <p className="sc-lib-credit">
        <a href="./swedish-dictionary.txt" target="_blank" rel="noopener noreferrer">
          Word definitions and forms adapted from Folkets lexikon · CC BY-SA 2.5
        </a>
      </p>
    </section>
  );
}
