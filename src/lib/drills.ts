import { grammarPractice } from '../data/grammarPractice.ts';
import { sentencePractice } from '../data/sentencePractice.ts';
import { fsiDrills } from '../data/fsiDrills.ts';
import { fsi } from '../data/swedishFsi.ts';
import { personalCourse } from './personalCourse.ts';
import type { Review, Word } from './cloze.ts';

export type Drill = {
  id: string;
  title: string;
  unit: number;
  level: 1 | 2;
  // Swedish with one [focus], English, explanation, optional transformation
  items: [string, string, string, string?][];
};

function compile(kind: NonNullable<Word['kind']>, drill: Drill): Word {
  const key = kind + ':' + drill.id;
  const sentences: Word['sentences'] = drill.items.map(([text, english, note, cue]) => {
    const [, answer] = text.match(/\[([^\]]+)\]/)!;
    return { sentence: text.replace('[' + answer + ']', answer), english, answer, note, cue };
  });
  // Alternate a verbatim FSI example with variations on the same pattern.
  // Only the prompt is persisted. Rejoin notes by sentence on resume.
  for (const [i, [index, answer, note, cue]] of (fsiDrills[key] ?? []).entries()) {
    const [sentence, english] = fsi[index];
    sentences.splice(i * 3, 0, { sentence, english, answer, note, cue, fsi: true });
  }
  return { key, kind, gloss: drill.title, tip: 'FSI unit ' + drill.unit, sentences };
}

export const drills = new Map<string, Word>();
for (const [kind, topics] of [['grammar', grammarPractice], ['sentence', sentencePractice]] as const) {
  // Start with the A2 material, following the FSI topic order within each
  // band. Bring a time preposition into the first session as well.
  const ordered = [...topics].sort((a, b) => b.level - a.level || a.unit - b.unit);
  if (kind === 'grammar') {
    const time = ordered.findIndex(topic => topic.id === 'time-expressions');
    if (time > 1) ordered.splice(1, 0, ...ordered.splice(time, 1));
  }
  for (const topic of ordered) {
    const word = compile(kind, topic);
    drills.set(word.key, word);
  }
}

export function mixedCourse(rows: Review[]) {
  const words = personalCourse(rows.filter(row => !drills.has(row.word)));
  for (const [key, word] of drills) words.set(key, word);
  return words;
}
