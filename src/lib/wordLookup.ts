import lexicon from '../data/swedishLexicon.json' with { type: 'json' };

// Preserve the exact punctuation, case, and spacing when the card flips.
// Hyphenated nouns (e-bok) and inflected abbreviations (tv:n) stay together.
export function tokenize(text: string) {
  return text.split(/(\p{L}+(?:[-:]\p{L}+)*)/gu).filter(Boolean);
}

export function isWord(text: string) {
  return /^\p{L}+(?:[-:]\p{L}+)*$/u.test(text);
}

export type Entry = { kind: string; meaning: string; forms: string; note?: string; learnable: boolean };
const entries = new Map(Object.entries(lexicon));

// Explain the particular combination in front of the learner. Avoid giving
// every occurrence of, for example, på the English gloss "on".
const phrases = [
  ['väntar på', 'wait for'],
  ['vänta på', 'wait for'],
  ['väntade på', 'waited for'],
  ['väntat på', 'waited for'],
  ['tittar på', 'look at or watch'],
  ['titta på', 'look at or watch'],
  ['lyssnar på', 'listen to'],
  ['lyssna på', 'listen to'],
  ['håller på att', 'be in the middle of doing something'],
  ['ta reda på', 'find out'],
  ['har ont i', 'have pain in'],
  ['tycker om', 'like'],
  ['letar efter', 'look for'],
  ['längtar efter', 'long for'],
  ['tänker på', 'think about'],
  ['kommer ihåg', 'remember'],
  ['komma ihåg', 'remember'],
  ['i trappan', 'on the stairs'],
  ['på lördag', 'on Saturday'],
  ['i stället för', 'instead of'],
  ['i morgon', 'tomorrow'],
  ['i går', 'yesterday'],
  ['i kväll', 'this evening'],
  ['i morse', 'this morning'],
  ['i dag', 'today'],
  ['på morgonen', 'in the morning'],
  ['på kvällen', 'in the evening'],
  ['på väg', 'on the way'],
  ['skjuta upp', 'postpone'],
  ['hur ofta', 'how often'],
  ['hur mycket', 'how much'],
  ['hur många', 'how many'],
  ['hur länge', 'how long'],
  ['vilken tid', 'what time'],
];

function contextual(entry: Entry, key: string, text: string) {
  const has = (phrase: string) => text.includes(' ' + phrase + ' ');
  if ((key === 'hälsar' || key === 'på') && has('hälsar') && has('på')) {
    const visit = /hälsar vi på mormor|hälsar på min syster i malmö|hälsar ofta på våra vänner/.test(text);
    if (key === 'på' && text.startsWith(' på lördag ')) return;
    if (key === 'hälsar') entry.meaning = visit ? 'visit' : 'say hello, greet';
    else entry.meaning = visit ? 'hälsar på · visit' : 'hälsar på · say hello to';
    const phrase = has('hälsar på') ? 'hälsar på' : 'hälsar … på';
    entry.note = visit ? 'Here “' + phrase + '” means visiting someone.' :
      'Here “' + phrase + '” means saying hello to someone. In other contexts it can mean visiting.';
    return;
  }
  if (key === 'cyklar' && (has('säljer cyklar') || has('våra cyklar'))) {
    Object.assign(entry, { kind: 'Noun', meaning: 'bicycles', forms: 'en cykel · cykeln · cyklar' });
  }
  if (key === 'hyra' && has('låg hyra')) {
    Object.assign(entry, { kind: 'Noun', meaning: 'rent', forms: 'en hyra · hyran · hyror' });
  }
  if (key === 'fråga' && !/ (en|samma|på) fråga /.test(text)) {
    Object.assign(entry, { kind: 'Verb', meaning: 'ask', forms: 'fråga · frågar · frågade · frågat' });
  }
  if (key === 'var') {
    const where = /^ var (är|ligger|finns|bor|ska|kan|har|går|står|sitter|stannar|brukar|hämtar|lade|letar|väntar|betalar|lämnar|hittar|arbetar|skulle|vill|stiger|träffades) /.test(text);
    if (where) Object.assign(entry, { kind: 'Question word', meaning: 'where', forms: '' });
  }
  if (key === 'på' && / (väntar|vänta|väntade|väntat) (jag|du|han|vi|ni|de|hon) på /.test(text)) {
    entry.meaning = 'vänta på · wait for';
    entry.note = 'Keep “på” with the verb even when the subject comes between them.';
    return;
  }
  if (key === 'på' && (has('sitter på bussen') || has('är på bussen'))) {
    entry.note = '“På bussen” here means “on the bus”.';
  }
  if ((key === 'jobbar' && has('i morgon jobbar jag')) || (key === 'läser' && has('i kväll läser jag'))) {
    entry.note = 'The time phrase comes first. The verb comes second, so “jag” moves after it.';
    return;
  }
  for (const [phrase, gloss] of phrases) {
    if (!has(phrase) || !phrase.split(' ').includes(key)) continue;
    if (phrase === 'tycker om' && has('vad tycker')) continue;
    entry.note = '“' + phrase + '” means “' + gloss + '” here.';
    if (key === 'på' || key === 'i' || key === 'efter' || key === 'om') entry.meaning = phrase + ' · ' + gloss;
    break;
  }
}

export function lookup(surface: string, sentence = ''): Entry {
  const key = surface.toLowerCase();
  const data = entries.get(key);
  if (!data) return { kind: 'Swedish', meaning: 'See the sentence translation.', forms: '', learnable: false };
  const [kind, meaning, forms] = data;
  const entry: Entry = { kind, meaning, forms, learnable: true };
  if (sentence) {
    // A phrase cue for one occurrence may be wrong for another in the same line.
    const tokens = tokenize(sentence.toLowerCase()).filter(isWord);
    if (tokens.includes(key) && tokens.indexOf(key) === tokens.lastIndexOf(key)) {
      contextual(entry, key, ' ' + tokens.join(' ') + ' ');
    }
  }
  return entry;
}
