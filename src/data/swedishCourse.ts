import { identity, wordIndex } from '../lib/cloze.ts';
import type { Scene, Sentence, Word, WordSeed } from '../lib/cloze.ts';
import { everyday } from './swedishEveryday.ts';
import { places } from './swedishPlaces.ts';
import { patterns } from './swedishPatterns.ts';
import { everydayScenes } from './everydayScenes.ts';
import { placesScenes } from './placesScenes.ts';
import { patternsScenes } from './patternsScenes.ts';
import { verbExtension, verbScenes } from './verbExtension.ts';
import { nounExtension, nounScenes } from './nounExtension.ts';
import { patternExtension, patternScenes } from './patternExtension.ts';
import { fsi, focusRows } from './swedishFsi.ts';
import { secondGaps } from './swedishSecondGaps.ts';

const scenes: Record<string, Scene> = {
  ...everydayScenes, ...placesScenes, ...patternsScenes,
  ...verbScenes, ...nounScenes, ...patternScenes,
};

function* variations([starts, ends]: Scene) {
  // Change both halves between successive reviews, including at a row boundary.
  for (let offset = 0; offset < ends.length; offset++) {
    for (let i = 0; i < starts.length; i++) {
      const [a, b] = starts[i];
      const [c, d] = ends[(i + offset) % ends.length];
      // The English base verbs in the brukar scene need third-person agreement.
      const ending = / (he|she|my sister) usually$/.test(b) ? d.replace(/^\w+/, verb => verb + 's') : d;
      yield [a + ' ' + c, b + ' ' + ending];
    }
  }
}

function gap(sentence: string, english: string, key: string): Sentence {
  const start = wordIndex(sentence, key);
  return { sentence, english, answer: sentence.slice(start, start + key.length) };
}

function buildCourse() {
  // Keep the first published spelling and translation when two original prompts
  // already share a sentence. Each word gets its own gap and review history.
  const originals = new Map<string, Sentence>();
  const buildWord = ([key, gloss, tip, authored]: WordSeed): Word => {
    const taken = new Set<string>();
    const sentences: Sentence[] = [];
    function add(sentence: string, english: string) {
      const normalized = identity(sentence);
      if (taken.has(normalized)) return;
      taken.add(normalized);
      const source = originals.get(normalized);
      const row = gap(source?.sentence ?? sentence, source?.english ?? english, key);
      if (!source) originals.set(normalized, row);
      sentences.push(row);
    }
    const fromCourse = focusRows[key] ?? [];
    for (let i = 0; i < Math.max(fromCourse.length, authored.length); i++) {
      if (fromCourse[i] !== undefined) {
        const [sentence, english] = fsi[fromCourse[i]];
        add(sentence, english);
      }
      if (authored[i]) add(authored[i][0].replace('___', key), authored[i][1]);
    }
    for (const [prompt, english] of variations(scenes[key])) add(prompt.replace('___', key), english);
    return { key, gloss, tip, sentences };
  };
  const verbs = [...everyday, ...verbExtension];
  const nouns = [...places, ...nounExtension];
  const modifiers = [...patterns, ...patternExtension];
  const words = verbs.flatMap((v, i) => [v, nouns[i], modifiers[i]]).map(buildWord);
  for (const { key, sentences } of words) {
    // Keep the opening pair of examples, then alternate in a second gap every
    // third exposure. Never show two blanks together on a card.
    let position = 2;
    for (const text of secondGaps[key] ?? []) {
      const source = originals.get(identity(text));
      if (!source || sentences.some(row => row.sentence === source.sentence)) continue;
      sentences.splice(position, 0, gap(source.sentence, source.english, key));
      position += 3;
    }
  }
  return words;
}

export const course = buildCourse();
