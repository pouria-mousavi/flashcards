import { useState } from 'react';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import { SV_GRAMMAR, type CheatBlock, type GrammarLesson } from '../data/svGrammar';
import { identity } from '../lib/cloze';
import '../grammarGuide.css';

const fsiText = 'https://s3.amazonaws.com/101languages/swedish/FSI/Swedish-Basic_Text.pdf';
const fsiPages: Partial<Record<string, number>> = {
  'v2-word-order': 194,
  place: 416,
  questions: 77,
  'relative-som': 137,
  satsadverbial: 139,
};

function blockText(block: CheatBlock) {
  switch (block.kind) {
    case 'table': return [block.title, ...block.columns, ...block.rows.flat()];
    case 'pattern': return [block.title, ...block.slots, block.example.sv, block.example.en];
    case 'pairs': return [block.title, ...block.items.flatMap(item => [item.sv, item.en, item.note])];
    case 'note': return [block.text];
  }
}

const lessons = SV_GRAMMAR.map(lesson => ({
  ...lesson,
  search: identity([lesson.title, lesson.tag, lesson.hook, ...lesson.cheat.flatMap(blockText),
    ...lesson.full, fsiPages[lesson.id] ? 'FSI' : ''].join(' ')),
}));

function GuideBlock({ block, lesson }: { block: CheatBlock; lesson: string }) {
  if (block.kind === 'note') return <p className="sc-guide-note">{block.text}</p>;
  return (
    <div>
      {block.title && <h3>{block.title}</h3>}
      {block.kind === 'table' && (
        <div className="sc-guide-scroll" tabIndex={0} role="region" aria-label={block.title || lesson}>
          <table>
            <thead>
              <tr>{block.columns.map((label, index) => <th scope="col" key={index}>{label}</th>)}</tr>
            </thead>
            <tbody>
              {block.rows.map((row, i) => (
                <tr key={i}>
                  <th scope="row">{row[0]}</th>
                  {row.slice(1).map((text, j) => <td key={j}>{text}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {block.kind === 'pattern' && (
        <div className="sc-guide-pattern">
          <div className="sc-guide-slots">
            {block.slots.map((slot, index) => <span key={index}>{slot}</span>)}
          </div>
          <p lang="sv">{block.example.sv}</p>
          <p lang="en">{block.example.en}</p>
        </div>
      )}
      {block.kind === 'pairs' && block.items.map(({ sv, en, note }) => (
        <div className="sc-guide-pair" key={sv}>
          <p lang="sv">{sv}</p>
          <p lang="en">{en}</p>
          {note && <p className="sc-guide-hint">{note}</p>}
        </div>
      ))}
    </div>
  );
}

function Lesson({ id, title, hook, cheat, full }: GrammarLesson) {
  const [expanded, setExpanded] = useState(false);
  return (
    <li>
      <details className="sc-lib-entry" onToggle={event => setExpanded(event.currentTarget.open)}>
        <summary>
          <span className="sc-lib-title"><strong>{title}</strong><span>{hook}</span></span>
          <ChevronDown size={16} aria-hidden="true" />
        </summary>
        {expanded && <div className="sc-guide-body">
          {cheat.map((block, index) => <GuideBlock key={index} block={block} lesson={title} />)}
          <details className="sc-guide-full">
            <summary>More detail <ChevronDown size={16} aria-hidden="true" /></summary>
            {full.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
          </details>
          {fsiPages[id] && (
            <a href={`${fsiText}#page=${fsiPages[id]}`} target="_blank" rel="noopener noreferrer">
              FSI Swedish Basic Course · PDF p. {fsiPages[id]} <ArrowUpRight size={16} aria-hidden="true" />
            </a>
          )}
        </div>}
      </details>
    </li>
  );
}

export default function GrammarGuide({ search }: { search: string }) {
  const query = identity(search);
  const matches = lessons.filter(lesson => lesson.search.includes(query));
  return (
    <section className="sc-guide" aria-label="Grammar guide">
      <h2 className="sc-lib-count">Grammar guide · {matches.length} {matches.length === 1 ? 'lesson' : 'lessons'}</h2>
      {!matches.length ? <p className="sc-lib-empty">No lessons match your search.</p> : (
        <ul className="sc-lib-list">
          {matches.map(lesson => <Lesson key={lesson.id} {...lesson} />)}
        </ul>
      )}
    </section>
  );
}
