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
      yield [a + ' ' + c, b + ' ' + d];
    }
  }
}

function buildCourse() {
  const taken = new Set<string>();
  const buildWord = ([key, gloss, tip, authored]: WordSeed): Word => {
    const sentences: Sentence[] = [];
    function add(sentence: string, english: string) {
      const normalized = identity(sentence);
      if (taken.has(normalized)) return;
      const start = wordIndex(sentence, key);
      taken.add(normalized);
      sentences.push({ sentence, english, answer: sentence.slice(start, start + key.length) });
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
  return verbs.flatMap((v, i) => [v, nouns[i], modifiers[i]]).map(buildWord);
}

export const course = buildCourse();
