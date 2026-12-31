import { course } from '../data/swedishCourse.ts';
import { extraExamples } from '../data/extraExamples.ts';
import { contexts0 } from '../data/contexts0.ts';
import { contexts1 } from '../data/contexts1.ts';
import { contexts2 } from '../data/contexts2.ts';
import { blankKey, groupHistory, identity, reviewState, type Review, type Sentence, type Word } from './cloze.ts';
import { isWord, lookup, tokenize } from './wordLookup.ts';

const core = new Map(course.map(word => [word.key, word]));
const examples = new Map<string, Sentence[]>();

// Build this index only when someone saves or opens a personal target.
// The table stores the actual Swedish form. Never blank a substring or
// choose a sentence where a second occurrence would reveal the answer.
function indexExamples() {
  const seen = new Set<string>();
  function add(sentence: string, english: string) {
    const id = identity(sentence);
    if (seen.has(id)) return;
    seen.add(id);
    const tokens = tokenize(sentence).filter(isWord);
    const keys = tokens.map(t => t.toLowerCase());
    keys.forEach((key, index) => {
      if (core.has(key) || keys.indexOf(key) !== keys.lastIndexOf(key)) return;
      const list = examples.get(key) ?? [];
      list.push({ sentence, english, answer: tokens[index] });
      examples.set(key, list);
    });
  }
  for (const block of Object.values(extraExamples)) {
    for (const [sentence, english] of block) add(sentence, english);
  }
  for (const word of course) for (const row of word.sentences) add(row.sentence, row.english);
  for (const block of [contexts0, contexts1, contexts2]) {
    for (const [sentence, english] of block) add(sentence, english);
  }
}

export function targetFor(surface: string): Word | undefined {
  const key = surface.toLowerCase();
  const existing = core.get(key);
  if (existing) return existing;
  if (!examples.size) indexExamples();
  const sentences = examples.get(key);
  if (!sentences) return;
  const entry = lookup(key);
  return { key, gloss: entry.meaning, tip: entry.forms, sentences, personal: true };
}

// A starting estimate for A2. This never awards credit or removes
// a card. Actual practice and Known override estimates in both directions.
const starter = new Set((
  'jag du han hon den det vi ni de mig dig sig honom henne oss er dem min mitt mina din ditt dina vår vårt våra sin sitt sina ' +
  'och eller men att för om som så inte också här där till från av på vid med i utan en är var finns bli heter har ha ' +
  'kan ska vill får få gör göra vad vem vilken vilket vilka hur när vart varför ja nej tack hej bra lite mycket alla mer bara nu ' +
  'idag morgon igår kväll dag varje hemma igen går gå åker kommer komma tar ta bor jobbar ser läsa läser äter väntar ' +
  'frukost kaffe vatten mat barn man mamma pappa syster vän katt hund cykel buss bussen tåg tåget svenska tid skolan skola ' +
  'ett två tre fyra fem sex sju åtta nio tio stor liten god nytt ny nya ' +
  'skulle kunde ville måste fick hade gjorde såg gick kom bodde blev vet säger sa tycker behöver ' +
  'först sedan efter före redan alltid ofta ibland aldrig hemma hem ute bort nu snart tidigt sent ' +
  'måndag fredag lördag söndag helgen vecka klockan timmar år jobbet huset stan affären stationen'
).split(' '));

const tokenCache = new WeakMap<Sentence, string[]>();
function surrounding(row: Sentence) {
  let tokens = tokenCache.get(row);
  if (!tokens) {
    const answer = row.answer.toLowerCase().split(' ');
    tokens = tokenize(row.sentence).filter(isWord).map(t => t.toLowerCase()).filter(t => !answer.includes(t));
    tokenCache.set(row, tokens);
  }
  return tokens;
}

function preferred(word: Word, known: Set<string>, stage: number) {
  // Start with up to one unfamiliar neighbour. Later reviews can draw
  // on longer examples. Preserve authored order among equal scores.
  const allowance = 1 + Math.floor(stage / 2);
  const preferredLength = 4 + stage;
  const rated = word.sentences.map(row => {
    const tokens = surrounding(row);
    const unknown = tokens.reduce((n, token) => n + Number(!known.has(token)), 0);
    const score = Math.max(0, unknown - allowance) * 10 + Math.abs(tokens.length - preferredLength);
    return { row, score };
  });
  rated.sort((a, b) => a.score - b.score);
  return { ...word, sentences: rated.map(({ row }) => row) };
}

function familiarity(rows: Review[]) {
  const groups = groupHistory(rows);
  const known = new Set(starter);
  const stages = new Map<string, number>();
  for (const [key, history] of groups) {
    const stage = reviewState(history).percent / 25;
    stages.set(key, stage);
    if (history.at(-1)?.skip_state === 'known' || stage >= 2) known.add(key);
    else known.delete(key);
  }
  return { stages, known };
}

export function personalCourse(rows: Review[]) {
  const { stages, known } = familiarity(rows);
  const words = new Map(core);
  for (const key of stages.keys()) {
    if (words.has(key)) continue;
    const word = targetFor(key);
    if (word) words.set(key, word);
  }
  for (const [key, word] of words) {
    words.set(key, preferred(word, known, stages.get(key) ?? 0));
  }
  return words;
}

// Place a new reservation outside the live queue. Prefer a different easy
// example from the one just revealed and from the rest of the session.
export function firstPractice(surface: string, rows: Review[], queue: Review[]): Review {
  const word = targetFor(surface);
  if (!word || rows.some(r => r.word === word.key) || queue.some(r => r.word === word.key)) {
    throw new Error('This word is unavailable or already in practice.');
  }
  const ranked = preferred(word, familiarity(rows).known, 0);
  const reserved = new Set(rows.filter(r => r.result === null).map(r => identity(r.sentence)));
  const seen = new Set([...queue, ...rows].map(r => identity(r.sentence)));
  const blanks = new Set([...queue, ...rows].map(blankKey));
  const fresh = ranked.sentences.filter(s => !blanks.has(blankKey(s)));
  const row = fresh.find(s => !seen.has(identity(s.sentence)))
    ?? fresh.find(s => !reserved.has(identity(s.sentence))) ?? fresh[0];
  if (!row) throw new Error('No unused example available.');
  return { ...row, word: word.key, revision: 1, rated_at: null, result: null };
}
