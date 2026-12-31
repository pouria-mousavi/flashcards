/**
 * Grammatik — the grammar lessons learned so far (Rivstart A1/A2 FOKUS
 * sections, enriched). Each lesson = a memorizable CHEAT SHEET (blocks)
 * plus an expandable FULL lesson in English.
 *
 * Pipeline rule: whenever a new FOKUS/grammar section is extracted from the
 * book, add or extend a lesson here.
 */

export type CheatBlock =
  | { kind: 'table'; title?: string; columns: string[]; rows: string[][] }
  | { kind: 'pattern'; title?: string; slots: string[]; example: { sv: string; en: string } }
  | { kind: 'pairs'; title?: string; items: { sv: string; en: string; note?: string }[] }
  | { kind: 'note'; text: string };

export interface GrammarLesson {
  id: string;
  title: string;
  tag: string;
  hook: string; // one-line summary shown in the menu
  cheat: CheatBlock[];
  full: string[]; // paragraphs
}

export const SV_GRAMMAR: GrammarLesson[] = [
  {
    id: 'verb-groups',
    title: 'Verb groups & tenses',
    tag: 'Verbs',
    hook: 'Compare tala, ringa, bo and dricka in the present, past and perfect.',
    cheat: [
      {
        kind: 'table',
        title: 'The four groups',
        columns: ['Group', 'Infinitive', 'Present', 'Past', 'Perfect'],
        rows: [
          ['1 · -ar', 'tala', 'talar', 'talade', 'har talat'],
          ['2a · -er', 'ringa', 'ringer', 'ringde', 'har ringt'],
          ['2b · -er', 'köpa', 'köper', 'köpte', 'har köpt'],
          ['3 · -r', 'bo', 'bor', 'bodde', 'har bott'],
          ['4 · strong', 'dricka', 'dricker', 'drack', 'har druckit'],
        ],
      },
      {
        kind: 'pairs',
        title: 'Spot the group',
        items: [
          { sv: 'jobba → jobbar', en: 'stem ends in -a → group 1 (the biggest)', note: 'past -ade' },
          { sv: 'köpa → köpte', en: 'k/p/s/t before the ending → 2b takes -te', note: 'voiceless consonant' },
          { sv: 'tro → trodde', en: 'one syllable, stressed vowel → group 3', note: 'past -dde, supine -tt' },
          { sv: 'springa → sprang → sprungit', en: 'vowel changes → group 4, memorize it', note: 'i–a–u is a common pattern' },
        ],
      },
      {
        kind: 'pairs',
        title: 'How the imperative helps with groups 1–3',
        items: [
          { sv: 'arbeta! → arbetade', en: 'command ends in -a → group 1', note: 'past -ade' },
          { sv: 'ring! → ringde', en: 'command ends in a VOICED consonant → 2a', note: 'past -de' },
          { sv: 'läs! köp! rök! → läste, köpte, rökte', en: 'command ends in k, p, s, t, x → 2b', note: 'past -te' },
          { sv: 'bo! klä! → bodde, klädde', en: 'command ends in a long vowel → group 3', note: 'past -dde' },
        ],
      },
      { kind: 'note', text: 'In group 2, the past usually ends in -te after k, p, s, t or x. Compare köpa → köpte with ringa → ringde.' },
      { kind: 'note', text: 'Some verbs have the same form in the imperative and the present, as in Kör! and Jag kör.' },
      { kind: 'note', text: 'For each verb, practise the present, past and supine together. Try talar, talade, talat.' },
    ],
    full: [
      'The verb stays the same when the subject changes. Jag talar, du talar and alla talar all use talar.',
      'Group 1 verbs keep their final -a in the stem. Compare tala, talar, talade and talat. Many newer verbs like chatta and messa follow this pattern.',
      'Group 2 verbs have stems ending in a consonant. From ring-, add -er for ringer and -de for ringde. From köp-, add -er for köper and -te for köpte.',
      'Group 3 verbs like bo and tro end in a stressed vowel. Add -r in the present, -dde in the past and -tt in the supine. Bo becomes bor, bodde, bott.',
      'Many group 4 verbs change the vowel in the past. Learn each set together, for example dricka, drack, druckit and springa, sprang, sprungit.',
      'In jag har talat, talat is the supine. After hade it gives the past perfect, as in jag hade talat. Some verbs keep an -s even with an active meaning, as in hoppas, hoppades, har hoppats.',
    ],
  },
  {
    id: 'v2-word-order',
    title: 'V2 — main clause word order',
    tag: 'Word order',
    hook: 'In a main statement, the verb that carries tense comes after one word or phrase.',
    cheat: [
      {
        kind: 'pattern',
        title: 'Time or place first',
        slots: ['time / place', 'VERB', 'subject', 'inte/alltid', 'rest'],
        example: { sv: 'På kvällen läser hon alltid nyheterna.', en: 'In the evening she always reads the news.' },
      },
      {
        kind: 'pairs',
        title: 'Three ways to start the same statement',
        items: [
          { sv: 'Hon läser nyheterna på kvällen.', en: 'subject first — the neutral version' },
          { sv: 'På kvällen läser hon nyheterna.', en: 'time first → verb stays 2nd, subject flips after it' },
          { sv: 'Nyheterna läser hon på kvällen.', en: 'even the object can go first — verb still 2nd' },
        ],
      },
      { kind: 'note', text: 'When the time phrase comes first, the subject typically comes before inte. Compare Hon läser inte and På kvällen läser hon inte.' },
    ],
    full: [
      'V2 means that the finite verb comes second in a main statement. A whole phrase like på kvällen counts as one part.',
      'Begin with the subject for a neutral statement. To set the scene, start with a time or place and put the subject after the verb. Hon läser på kvällen becomes På kvällen läser hon.',
      'With two verbs, only the one that carries tense moves. Compare Jag ska läsa i kväll and I kväll ska jag läsa.',
      'Begin a yes/no question with the verb, as in Läser du? or Går det bra? A question word or phrase can take first place instead, as in Vad läser du?',
      'A statement usually needs a subject. Use det with weather expressions, as in Det regnar, even when nobody is doing the action.',
    ],
  },
  {
    id: 'satsadverbial',
    title: 'aldrig, ofta, alltid — where the adverb goes',
    tag: 'Word order',
    hook: 'When the subject comes first in a statement, ofta usually follows the first verb.',
    cheat: [
      {
        kind: 'pattern',
        title: 'Main statement beginning with the subject',
        slots: ['subject', 'VERB', 'aldrig / sällan / ofta / alltid', 'rest'],
        example: { sv: 'Jag går aldrig på bio.', en: 'I never go to the cinema.' },
      },
      {
        kind: 'pairs',
        title: 'Right vs wrong',
        items: [
          { sv: 'Pelle dricker aldrig kaffe.', en: 'Pelle never drinks coffee.', note: '✓ after the verb' },
          { sv: 'Pelle aldrig dricker kaffe.', en: 'the English order', note: '✗ Use Pelle dricker aldrig kaffe.' },
          { sv: 'Jag kan inte spela piano.', en: 'with a modal, it follows the MODAL', note: 'not "kan spela inte"' },
          { sv: 'Gå inte till jobbet!', en: 'in a command, inte comes after the verb', note: 'imperative + inte' },
        ],
      },
      {
        kind: 'pairs',
        title: 'Starting with an adverb',
        items: [
          { sv: 'Ibland ringer jag till mamma.', en: 'first — then the verb comes second (V2)' },
          { sv: 'Jag ringer till mamma ibland.', en: 'or last — both are fine' },
          { sv: 'Aldrig går jag på bio.', en: 'Never do I go to the cinema.', note: 'Strong emphasis. Jag går aldrig på bio sounds more neutral.' },
        ],
      },
      { kind: 'note', text: 'Compare the position of inte in Jag spelar inte and Jag kan inte spela. It follows the verb that shows tense.' },
    ],
    full: [
      'With the subject first in a main statement, put aldrig or alltid after the finite verb. Jag går aldrig means “I never go” and Hon äter alltid means “She always eats”.',
      'Try changing the frequency in Jag dricker ofta kaffe. Replace ofta (often) with sällan (seldom), aldrig (never) or alltid (always).',
      'With two verbs, inte usually goes between them in a subject-first statement. Try Jag kan inte spela piano and Jag ska aldrig göra det igen.',
      'If you start with a time phrase, the subject usually comes after the verb and before the adverb. På måndagar dricker vi sällan vin.',
      'Ibland can come first or last. Ibland ringer jag till mamma and Jag ringer till mamma ibland both mean “Sometimes I call my mum”.',
      'In a subordinate clause, inte and aldrig normally come before the finite verb. Compare Jag går aldrig på bio with Hon vet att jag aldrig går på bio.',
    ],
  },
  {
    id: 'gilla-tycka-om',
    title: 'gillar / tycker om / älskar — with att',
    tag: 'Verbs',
    hook: 'Follow gillar with a thing or use att + infinitive for an activity.',
    cheat: [
      {
        kind: 'pattern',
        title: 'Two shapes',
        slots: ['gillar / tycker om / älskar', '+ NOUN', 'or', '+ att + INFINITIVE'],
        example: { sv: 'Jag tycker om musik. · Jag tycker om att lyssna på musik.', en: 'I like music. · I like listening to music.' },
      },
      {
        kind: 'pairs',
        title: 'Noun vs activity',
        items: [
          { sv: 'Jag älskar mat.', en: 'I love food.', note: 'noun — nothing extra' },
          { sv: 'Jag älskar att laga mat.', en: 'I love cooking.', note: 'activity — att + infinitive' },
          { sv: 'Ilse gillar att gå på bio.', en: 'Ilse likes going to the cinema.', note: '✓' },
          { sv: 'Ilse gillar går på bio.', en: '—', note: '✗ never a conjugated verb after gillar' },
        ],
      },
      {
        kind: 'note',
        text: 'mycket slides inside the phrasal verb: Jag tycker MYCKET om konst — not "tycker om mycket konst".',
      },
      {
        kind: 'note',
        text: 'Contrast with modals: kan/vill/ska/måste/brukar take a BARE infinitive (Jag vill gå), while gilla/tycka om/älska need att (Jag gillar ATT gå).',
      },
    ],
    full: [
      'Gillar and tycker om both mean “like”. Älskar means “love” and works for people, food and activities.',
      'For a thing, put the noun straight after the verb. Jag gillar musik and Jag älskar mat both follow this pattern.',
      'For an activity, use att and the infinitive. “I like going to the cinema” becomes Jag gillar att gå på bio. Gå is the infinitive, går is the present tense.',
      'With tycker om, put inte or mycket between the two parts. Try Jag tycker mycket om konst and Jag tycker inte om kaffe.',
      'Compare Jag gillar att gå på bio with Jag vill gå på bio. After vill, the infinitive comes directly after the verb.',
      'Use hellre to express a preference. Jag vill hellre stanna hemma means “I would prefer to stay home”.',
    ],
  },
  {
    id: 'questions',
    title: 'Questions',
    tag: 'Word order',
    hook: 'Start yes/no questions with the verb. Try vad … för to ask what kind.',
    cheat: [
      {
        kind: 'table',
        title: 'Question words',
        columns: ['Swedish', 'English', 'Watch out'],
        rows: [
          ['vem / vems', 'who / whose', 'vem är det?'],
          ['vad', 'what', ''],
          ['var / vart', 'where / where to', 'var = location, vart = direction'],
          ['när', 'when', ''],
          ['hur', 'how', 'hur dags = at what time'],
          ['varför', 'why', ''],
          ['vilken / vilket / vilka', 'which', 'agrees: en / ett / plural'],
          ['hur många / hur mycket', 'how many / how much', 'countable vs uncountable'],
        ],
      },
      {
        kind: 'pairs',
        title: 'Direct and indirect questions',
        items: [
          { sv: 'Går det bra? — Det går bra.', en: 'yes/no: verb first; statement: verb second' },
          { sv: 'Vad gillar du för musik?', en: 'Vad …(verb)… för + noun = what kind of' },
          { sv: 'Vet du var jag hittar brödet?', en: 'INDIRECT question: no inversion — var JAG HITTAR, not var hittar jag' },
        ],
      },
    ],
    full: [
      'Start a yes/no question with the verb that carries tense. Dricker du kaffe? Kan du komma?',
      'Question-word questions put the question word in the first slot and the verb second: Var bor du? När börjar kursen? Vilken and vilket agree with the noun\'s gender (vilken gata, vilket år), vilka with plurals.',
      'Three ways to ask about clock time, all fine: När börjar vi? / Vilken tid börjar vi? / Hur dags börjar vi? — hur dags is the most colloquial.',
      'The Vad…för construction splits "what kind of" around the verb: Vad har du för yrke? Vad gillar du för musik? Vad dricker du för vin? Word order: Vad + verb + subject + för + noun.',
      'In an indirect question, the subject comes before the verb. Compare Var hittar jag brödet? with Vet du var jag hittar brödet?',
    ],
  },
  {
    id: 'nouns-definite',
    title: 'en/ett & the definite form',
    tag: 'Nouns',
    hook: 'The definite ending goes on the noun, as in en bok → boken and ett hus → huset.',
    cheat: [
      {
        kind: 'table',
        title: 'Building the definite',
        columns: ['Type', 'Indefinite', 'Definite', 'Rule'],
        rows: [
          ['en + consonant', 'en bok', 'boken', '+ en'],
          ['en + vowel', 'en väska', 'väskan', '+ n'],
          ['ett + consonant', 'ett hus', 'huset', '+ et'],
          ['ett + vowel', 'ett äpple', 'äpplet', '+ t'],
        ],
      },
      {
        kind: 'pairs',
        title: 'When definite?',
        items: [
          { sv: 'Jag har en katt. Katten heter Sixten.', en: 'first mention: en/ett → known thing: definite' },
          { sv: 'den här bananen / det där äpplet', en: 'after den här/den där the noun is DEFINITE' },
          { sv: 'Solen skiner. Klockan är tre.', en: 'both speakers know which sun or clock is meant' },
        ],
      },
      { kind: 'note', text: 'Learn each noun with its article. En or ett helps you choose den or det, vilken or vilket and the right adjective ending.' },
    ],
    full: [
      'Swedish has two noun genders, en-words (utrum) and ett-words (neutrum). Practise saying en bok and ett bord with the article each time.',
      'To make a singular noun definite, en-words usually take -en or -n (boken, väskan). Ett-words usually take -et or -t (huset, äpplet).',
      'Use a definite form for something already mentioned or familiar to both speakers. Jag har en katt. Katten heter Sixten.',
      'After den här or det där, the noun stays definite. Den här boken means “this book” and det där äpplet means “that apple”.',
      'A few endings are irregular: ett nummer → numret, ett museum → museet. And some nouns never take an article in set phrases: spela piano, tala svenska, ha feber.',
    ],
  },
  {
    id: 'plurals',
    title: 'Plurals — the five groups',
    tag: 'Nouns',
    hook: 'The article and the end of the noun give clues about its plural.',
    cheat: [
      {
        kind: 'table',
        title: 'The system',
        columns: ['Group', 'Pattern', 'Example', 'Definite plural'],
        rows: [
          ['1 · -or', 'en …a → -or', 'en gurka → gurkor', 'gurkorna'],
          ['2 · -ar', 'many en-words', 'en bil → bilar', 'bilarna'],
          ['3 · -er', 'stressed last syllable', 'en citron → citroner', 'citronerna'],
          ['4 · -n', 'ett + vowel', 'ett äpple → äpplen', 'äpplena'],
          ['5 · —', 'ett + consonant', 'ett hus → hus', 'husen'],
          ['5 · —', 'many jobs in -are', 'en lärare → lärare', 'lärarna'],
        ],
      },
      {
        kind: 'pairs',
        title: 'Common irregular plurals',
        items: [
          { sv: 'en bok → böcker', en: 'vowel change + -er' },
          { sv: 'en man → män', en: 'vowel change' },
          { sv: 'en dotter → döttrar · en syster → systrar', en: 'drop the e' },
          { sv: 'ett museum → museer · ett kafé → kaféer', en: 'ett-words that still take -er' },
        ],
      },
    ],
    full: [
      'Learn the plural alongside the singular. The following patterns are helpful clues, with exceptions in each group.',
      'Many en-words ending in -a replace it with -or (gurka → gurkor). Short en-words often take -ar (bil → bilar). Words stressed on the last syllable often take -er (citron → citroner).',
      'Most ett-words ending in a vowel add -n (äpplen, möten, kvitton). Many ending in a consonant keep the same form in the plural (ett hus, två hus).',
      'Jobs ending in -are usually keep the same plural form. Compare en lärare, två lärare and the definite plural lärarna.',
      'Plurals ending in -or, -ar or -er usually add -na in the definite form, as in gurkorna and bilarna. Compare the other patterns in äpplen → äpplena and hus → husen.',
      'Practise the irregular plurals in pairs, such as bok → böcker, hand → händer and stad → städer.',
    ],
  },
  {
    id: 'den-det',
    title: 'den / det / de + demonstratives',
    tag: 'Pronouns',
    hook: 'Refer back to an en-word with den and an ett-word with det.',
    cheat: [
      {
        kind: 'pairs',
        title: 'The system',
        items: [
          { sv: 'Jag har en bok. Jag gillar den.', en: 'en-word → den' },
          { sv: 'Jag har ett äpple. Jag äter det.', en: 'ett-word → det' },
          { sv: 'Var är mina skor? Jag ser dem inte.', en: 'plural → de (says "dom"), object dem' },
          { sv: 'Det regnar. Det är lunch. Det går bra.', en: 'DUMMY det — the empty subject, whatever the topic' },
        ],
      },
      {
        kind: 'table',
        title: 'Pointing (demonstratives)',
        columns: ['Near', 'Far', 'Noun form'],
        rows: [
          ['den här boken', 'den där boken', 'definite (en)'],
          ['det här äpplet', 'det där äpplet', 'definite (ett)'],
          ['de här böckerna', 'de där böckerna', 'definite (plural)'],
        ],
      },
      { kind: 'note', text: 'Answering about a named thing keeps its gender: Vad är klockan? — DEN är tre. När börjar kursen? — DEN börjar klockan tio.' },
    ],
    full: [
      '"It" is not one word in Swedish. Referring back to an en-word you say den, to an ett-word det, to a plural de: Kaffet? Jag drack det. Bilen? Jag sålde den.',
      'Det has a second life as the empty subject — the "it" in "it\'s raining". Det regnar, det är kallt, det finns kaffe, det låter bra. Even when the real subject comes later: Det står två flaskor på bordet.',
      'In Går det bra? and Det går bra, det refers to the situation as a whole.',
      'Demonstratives: den här (this) and den där (that) for en-words, det här/det där for ett-words, de här/de där for plurals — and the noun after them takes the DEFINITE form: den här bananen kostar fjorton kronor.',
      'Pronunciation bonus: de and dem are both pronounced "dom" in speech. Written Swedish keeps them apart: de = they (subject), dem = them (object).',
    ],
  },
  {
    id: 'adjectives',
    title: 'Adjective agreement',
    tag: 'Adjectives',
    hook: 'Compare stor, stort and stora with different nouns.',
    cheat: [
      {
        kind: 'table',
        title: 'The three shapes',
        columns: ['With en-word', 'With ett-word', 'Plural / definite'],
        rows: [
          ['en stor bil', 'ett stort hus', 'stora bilar'],
          ['en god kaka', 'gott kaffe', 'goda kakor'],
          ['en ny mobil', 'ett nytt jobb', 'nya mobiler'],
        ],
      },
      {
        kind: 'pairs',
        title: 'Comparison',
        items: [
          { sv: 'stor → större → störst', en: 'the vowel changes' },
          { sv: 'rolig → roligare → roligast', en: 'the regular pattern: -are, -ast' },
          { sv: 'bra → bättre → bäst · gammal → äldre → äldst', en: 'memorize the top irregulars' },
        ],
      },
      {
        kind: 'table',
        title: 'Special adjective forms',
        columns: ['en', 'ett', 'plural', 'why'],
        rows: [
          ['ny', 'nytt', 'nya', 'add -tt'],
          ['god', 'gott', 'goda', 'd + t → tt after a long vowel'],
          ['hård', 'hårt', 'hårda', 'd + t → just t'],
          ['vit', 'vitt', 'vita', 'already ends in -t, long vowel → doubles'],
          ['svart', 'svart', 'svarta', 'already ends in -t → no extra t'],
          ['vacker', 'vackert', 'vackra', '-er/-el drop the e before -a'],
          ['ledsen', 'ledset', 'ledsna', '-en drops the e before -a'],
          ['liten', 'litet', 'små', 'completely special'],
        ],
      },
      { kind: 'note', text: 'Bra, kul, lila and rosa keep the same form. Compare en bra bok, ett bra jobb and bra böcker.' },
      { kind: 'note', text: 'For “really”, write jätte- together with the adjective. The ending still changes, as in jättegod and jättegoda kanelbullar.' },
    ],
    full: [
      'Adjectives agree with their noun in gender and number. The base form goes with en-words (en stor bil), the -t form with ett-words (ett stort hus), and the -a form with all plurals (stora bilar) — and also after the definite article (den stora bilen).',
      'Adjectives agree with the noun even after är. Compare Kaffet är gott, Huset är stort and Kakorna är goda.',
      'Some adjectives have special forms. Compare nybakat bröd and nybakade bullar. Liten has an irregular plural, as in en liten bil, ett litet hus and små bilar.',
      'Comparison is -are / -ast for most (roligare, roligast), but the most common adjectives are irregular and worth learning as triplets: bra–bättre–bäst, stor–större–störst, gammal–äldre–äldst, liten–mindre–minst, många–fler–flest.',
      'The jätte- prefix is the everyday intensifier — one word, no space: jättebra, jättesnäll. Stronger casual options: skit- (rude-ish), super-, as well as plain mycket/väldigt before the adjective.',
    ],
  },
  {
    id: 'possessives',
    title: 'Possessives & sin/sitt/sina',
    tag: 'Pronouns',
    hook: 'Use sin, sitt or sina when the owner is the third-person subject of the same clause.',
    cheat: [
      {
        kind: 'table',
        title: 'Agreement',
        columns: ['Owner', 'en-word', 'ett-word', 'plural'],
        rows: [
          ['my', 'min bok', 'mitt hus', 'mina böcker'],
          ['your (one person)', 'din bok', 'ditt hus', 'dina böcker'],
          ['our', 'vår bok', 'vårt hus', 'våra böcker'],
          ['your (more than one)', 'er bok', 'ert hus', 'era böcker'],
          ['his/her/their (fixed)', 'hans / hennes / hens / deras', 'hans / hennes / hens / deras', 'hans / hennes / hens / deras'],
          ['his/her/their OWN', 'sin bok', 'sitt hus', 'sina böcker'],
        ],
      },
      {
        kind: 'pairs',
        title: 'The sin test',
        items: [
          { sv: 'De äter sina bakelser.', en: 'They are eating their own pastries.' },
          { sv: 'Deras bakelser är alltid nybakade.', en: 'Their pastries are always freshly baked. Deras bakelser is the subject.' },
          { sv: 'Han älskar sin fru. / Han älskar hans fru.', en: 'sin = his own wife; hans = someone else\'s wife (!)' },
        ],
      },
    ],
    full: [
      'Match the possessive to the thing owned. Use min bok for an en-word, mitt kafé for an ett-word and mina kompisar for a plural. Din, vår and er follow the same pattern.',
      'Er/ert/era is the one people forget, because English says "your" for one person and a crowd alike: Vad heter er mormor? Får jag spela på ert piano? Jag älskar era katter! Note that er is also the object form of ni (Jag vill bjuda er på middag), so the same word does two jobs.',
      'Hans, hennes, hens and deras identify the owner and keep the same form. Compare hennes hund, hennes hus and hennes katter.',
      'Han älskar sin fru means he loves his own wife. Han älskar hans fru means he loves another man’s wife.',
      'When a third-person subject owns the thing in the same clause, use sin, sitt or sina. Choose the form by looking at the noun that follows. Hon läser sin bok, han säljer sitt hus and de äter sina bakelser.',
      'In Deras bakelser är alltid nybakade, the whole phrase deras bakelser is the subject. There is no earlier subject in that clause for sina to refer back to.',
    ],
  },
  {
    id: 'modals',
    title: 'Modal verbs + infinitive',
    tag: 'Verbs',
    hook: 'After kan, vill, ska or måste, use the infinitive directly.',
    cheat: [
      {
        kind: 'table',
        title: 'Common helping verbs',
        columns: ['Modal', 'Meaning', 'Example'],
        rows: [
          ['kan', 'can', 'Jag kan inte stanna.'],
          ['vill', 'want to', 'Jag vill äta något gott. (want a THING: vill ha)'],
          ['ska', 'will / going to', 'Vi ska gå på bio på fredag.'],
          ['måste', 'must', 'Jag måste plugga i helgen.'],
          ['får', 'may / get to', 'Du får provsmaka osten.'],
          ['brukar', 'usually', 'Vad brukar du äta till lunch?'],
          ['tänker', 'intend to', 'Jag tänker stanna hemma.'],
        ],
      },
      { kind: 'note', text: 'In Jag kan inte stanna, inte follows kan. To ask for a thing, use vill ha, as in Jag vill ha en kaffe.' },
      {
        kind: 'pairs',
        title: 'Past forms',
        items: [
          { sv: 'kunde · ville · skulle · fick · brukade', en: 'could · wanted · was going to · got · used to' },
          { sv: 'Vi skulle träffas klockan fem.', en: 'skulle = was supposed to' },
        ],
      },
    ],
    full: [
      'After a modal, the next verb stays in the infinitive. Compare Man äter lunch with Man kan äta lunch.',
      'Ska is the everyday future: Vi ska gå på bio. It carries intention — someone decided. For plain predictions Swedes often use blir instead: Det blir regn i morgon.',
      'Vill means "want TO do". Wanting an object needs vill ha: Jag vill ha en kopp te. Politeness ladder: vill ha → skulle vilja ha → the café-counter shortcut Jag tar….',
      'Får can express permission, as in Du får gå nu. Får inte means “may not”. With an object, få can mean “receive”, as in Jag fick ett paket.',
      'Brukar expresses a habit. Jag brukar träna på morgonen means “I usually work out in the morning”. Brukade means “used to”.',
      'In a main statement with a time phrase first, keep the modal second. På fredag ska jag gå på bio.',
    ],
  },
  {
    id: 'time',
    title: 'Time: clock, days & om vs i',
    tag: 'Time',
    hook: 'Use om tre minuter for “in three minutes” and i tre minuter for “for three minutes”.',
    cheat: [
      {
        kind: 'table',
        title: 'The clock',
        columns: ['Swedish', 'Means', 'Trap'],
        rows: [
          ['fem över åtta', '8:05', 'över = past'],
          ['kvart i nio', '8:45', 'i = to'],
          ['halv tre', '2:30 (!)', 'halfway TO three'],
          ['fem i halv nio', '8:25', 'the tricky zone'],
          ['fem över halv nio', '8:35', ''],
        ],
      },
      {
        kind: 'pairs',
        title: 'Prepositions of time',
        items: [
          { sv: 'på morgonen · på kvällen · på söndagar', en: 'parts of day; PLURAL day = every (habit)' },
          { sv: 'Bussen kommer om tre minuter.', en: 'om + time = IN (future)' },
          { sv: 'Jag tränar i två timmar. / Jag har bott här i tre år.', en: 'i + time = FOR (duration)' },
          { sv: 'tre gånger i veckan — två gånger om dagen', en: 'per week/month = i · per day/year = om' },
          { sv: 'för två veckor sedan', en: 'ago = för … sedan' },
        ],
      },
    ],
    full: [
      'The clock\'s one landmine: halv counts toward the NEXT hour. Halv tre is 2:30, halv ett is 12:30. Minutes use över (past) and i (to): tio över åtta, kvart i nio.',
      'The 25–35 window pivots around the half hour: 8:25 = fem i halv nio (five to half-nine), 8:35 = fem över halv nio. Learn those two and the whole dial unlocks.',
      'Days: på måndag = this coming Monday; på måndagar (plural) = every Monday; i måndags = last Monday. The plural-means-habit trick works for all days and helger.',
      'Om vs i is really future vs duration: om tre minuter = three minutes from now; i tre timmar = for a span of three hours. Om also does "per" with natural cycles (om dagen, om året) while i takes the calendar units (i veckan, i månaden).',
      'För … sedan means “ago”. Jag kom till Sverige för två år sedan means “I came to Sweden two years ago”.',
    ],
  },
  {
    id: 'place',
    title: 'Place: på vs i, hem/hemma, ligger/står',
    tag: 'Prepositions',
    hook: 'Compare i Malmö, på Gotland, gå hem and vara hemma.',
    cheat: [
      {
        kind: 'pairs',
        title: 'på vs i',
        items: [
          { sv: 'i Malmö · i Sverige · i köket', en: 'i = inside a container: cities, countries, rooms' },
          { sv: 'på Mangogatan 5 · på Odenplan', en: 'på = streets and squares' },
          { sv: 'på jobbet · på kafé · på bio · på fest', en: 'på = workplaces & events (activity-places)' },
          { sv: 'till jobbet — från Iran', en: 'direction: till = to, från = from' },
        ],
      },
      {
        kind: 'table',
        title: 'Motion vs location',
        columns: ['Going (motion)', 'Being (location)'],
        rows: [
          ['hem — Jag går hem.', 'hemma — Jag är hemma.'],
          ['ut', 'ute'],
          ['bort', 'borta'],
        ],
      },
      { kind: 'note', text: 'Boken ligger på bordet describes a book lying flat. Flaskan står på bordet describes an upright bottle. Tavlan sitter på väggen describes a picture attached to the wall.' },
    ],
    full: [
      'I is common with cities, countries and rooms, as in i Stockholm, i Sverige and i köket. På is common with streets, squares and islands, as in på Storgatan, på Odenplan and på Gotland.',
      'Learn the preposition with the expression. You can say på jobbet, på kafé, på bio, på gymmet and på fest even when the activity is indoors.',
      'Till gives a destination and från gives a starting point. For “home”, the Swedish word itself changes. Jag går hem describes movement and Jag är hemma describes location. The pairs ut/ute and bort/borta work in the same way.',
      'Use ligger, står and sitter to describe how something is positioned. For example, a book can ligga when it is flat on a table or stå when it is upright on a shelf.',
      'Existence is det finns: Det finns ett gym i närheten (there is a gym nearby). Asking where something is sold: Var finns mjölken? For buildings: Var ligger ICA?',
    ],
  },
  {
    id: 'imperative',
    title: 'Imperative — commands & requests',
    tag: 'Verbs',
    hook: 'Try Läs! for a command or Kan du läsa? for a request.',
    cheat: [
      {
        kind: 'table',
        title: 'Formation',
        columns: ['Group', 'Present', 'Imperative'],
        rows: [
          ['1', 'arbetar', 'Arbeta!'],
          ['2', 'läser / köper', 'Läs! Köp!'],
          ['3', 'tror', 'Tro!'],
          ['4', 'kommer / dricker', 'Kom! Drick!'],
        ],
      },
      {
        kind: 'pairs',
        title: 'In the wild',
        items: [
          { sv: 'Ta en halstablett! Stanna hemma!', en: 'advice — imperatives are friendly in Swedish' },
          { sv: 'Jobba inte hela natten!', en: 'negative: inte right after the verb' },
          { sv: 'Stäng fönstret, tack!', en: 'politeness = add tack, not "please"' },
          { sv: 'Kom så ska jag visa!', en: 'Kom så… = come and I\'ll…' },
        ],
      },
    ],
    full: [
      'In group 1, use the infinitive as the instruction. Arbeta! Lyssna! Titta!',
      'Many verbs in group 2 drop the final -a, as in läsa → Läs! With a verb like bo, the imperative is already the same as the infinitive. Learn forms like komma → Kom! separately.',
      'Imperatives are common in recipes, signs and friendly advice. Try Krya på dig! Ta det lugnt! and Sov gott!',
      'Politeness is carried by tack, tone, or the kan du-question — not by a magic "please" word: Stäng dörren, tack. / Kan du stänga dörren? Snälla exists but is pleading rather than polite: Snälla, läs en bok för mig!',
      'Use inte to give a negative command, as in Glöm inte mötet! With a short reflexive pronoun, the pronoun can come before inte, as in Oroa dig inte!',
    ],
  },
  {
    id: 'perfect',
    title: 'Perfect & past — har gjort vs gjorde',
    tag: 'Verbs',
    hook: 'Use har bott for a stay that continues and bodde for a stay that ended.',
    cheat: [
      {
        kind: 'pairs',
        title: 'The contrast',
        items: [
          { sv: 'Jag har bott här i tre år.', en: 'perfect: still true now (i = for)' },
          { sv: 'Jag bodde i Iran förut.', en: 'past: a closed chapter' },
          { sv: 'Har du ätit frukost?', en: 'perfect: result matters now' },
          { sv: 'Jag åt frukost klockan sju.', en: 'past: a stated time → simple past' },
          { sv: 'Hur länge har du bott i Sverige?', en: 'the classic duration question' },
        ],
      },
      { kind: 'note', text: 'In the question Har du inte ätit? the verb har comes first. In the statement Du har inte ätit, har comes second.' },
    ],
    full: [
      'The perfect is har + supine (the -t/-it form): har talat, har köpt, har bott, har druckit. Hade + supine gives the pluperfect: hade redan ätit.',
      'Choose the perfect when the past touches now: experience (Har du sett filmen?), result (Jag har glömt nycklarna — they\'re still lost), or unfinished duration (Jag har bott här i tre år — and still do).',
      'Choose the simple past when the moment is anchored: i går, i morse, för två veckor sedan, klockan sju. Jag besökte ett kafé för två veckor sedan.',
      'A duration works with either tense. Jag har bott här i tre år suggests I still live here. Jag bodde där i tre år describes a stay that ended.',
      'In a statement, inte usually follows har when the subject comes first. Jag har inte gjort läxan än means “I haven’t done the homework yet”.',
    ],
  },
  {
    id: 'synonym-traps',
    title: 'Choosing between similar words',
    tag: 'Vocabulary',
    hook: 'Compare words for work, travel, opinions and knowledge.',
    cheat: [
      {
        kind: 'table',
        title: 'The classic pairs',
        columns: ['English', 'One option', 'Another option', 'Rule of thumb'],
        rows: [
          ['work', 'jobba', 'arbeta', 'same meaning, register differs'],
          ['study', 'plugga', 'studera / läsa', 'läsa = be enrolled in'],
          ['speak/talk', 'prata', 'tala', 'tala språk, hålla tal'],
          ['like', 'gilla', 'tycka om', 'interchangeable'],
          ['think', 'tror (believe)', 'tycker (opinion) / tänker (process)', 'three different verbs!'],
          ['know', 'veta (facts)', 'känna (people)', 'kan = know a skill'],
          ['go', 'gå (walk)', 'åka (by vehicle)', 'compare gå hem with åka hem'],
          ['watch/see', 'titta på', 'se', 'se en film is fine too'],
        ],
      },
      { kind: 'note', text: 'Jag tror att det regnar expresses a belief. Jag tycker att filmen är bra gives an opinion. Jag tänker på dig means “I’m thinking about you.”' },
    ],
    full: [
      'Some verbs are close in meaning but differ in style. Jobba and plugga are common in casual conversation. Arbeta and studera can sound more formal.',
      'For a person going somewhere, gå often implies walking. Jag går till jobbet means “I walk to work”. Jag åker till jobbet suggests travel by vehicle.',
      'The three "thinks": tro = believe something is true, tycka = hold an opinion/find, tänka = the act of thinking (tänka på = think about; tänker + infinitive = plan to). English "I think it\'s good" is tycker; "I think it\'s raining" is tror.',
      'Veta is knowing facts (Jag vet inte), känna is knowing people (Känner du Anna?), and kunna covers skills and languages (Jag kan svenska). Känna sig + adjective = feel: Jag känner mig trött.',
      'To say you plan to do something, use tänker plus an infinitive. Jag tänker stanna hemma means “I plan to stay home”.',
    ],
  },
  {
    id: 'pronouns',
    title: 'Pronouns: subject, object & man',
    tag: 'Pronouns',
    hook: 'Compare jag and mig, han and honom, and de and dem.',
    cheat: [
      {
        kind: 'table',
        title: 'The full set',
        columns: ['Subject', 'Object', 'English'],
        rows: [
          ['jag', 'mig', 'I / me'],
          ['du', 'dig', 'you'],
          ['han / hon / hen', 'honom / henne / hen', 'he / she / they (sg.)'],
          ['den / det', 'den / det', 'it'],
          ['vi', 'oss', 'we / us'],
          ['ni', 'er', 'you (pl.)'],
          ['de', 'dem', 'they / them'],
        ],
      },
      {
        kind: 'pairs',
        title: 'In action',
        items: [
          { sv: 'Kan du hjälpa mig? — Jag ringer dig i kväll.', en: 'object forms after verbs & prepositions' },
          { sv: 'Man kan äta lunch där. Man måste öva varje dag.', en: 'man = one / you-in-general / people' },
          { sv: 'Vi ses! Vi hörs!', en: 'reciprocal -s verbs: see/hear each other' },
        ],
      },
    ],
    full: [
      'Subject forms drive the sentence; object forms take the action: Jag älskar henne. Hon älskar mig. After prepositions it\'s always the object form: med mig, till honom, för oss.',
      'Mig, dig, sig are pronounced "mej, dej, sej" — and de/dem both come out as "dom" in speech, which is why Swedes themselves mix them up in writing.',
      'Hen is the accepted gender-neutral singular — useful when gender is unknown or irrelevant.',
      'Man is everywhere in Swedish: a generic subject meaning "one/you/people". Man kan inte gilla allt. Hur säger man…? Its object form is en, its possessive ens — but at this level, just master man as subject.',
      'The ending -s in ses, hörs and träffas can express a mutual action. Vi ses means “See you” and Vi hörs means “Talk to you soon”.',
    ],
  },
  {
    id: 'relative-som',
    title: 'som — joining two sentences',
    tag: 'Pronouns',
    hook: 'Use som to add information about a person or thing.',
    cheat: [
      {
        kind: 'pattern',
        title: 'The move',
        slots: ['sentence 1', 'som', 'rest of sentence 2'],
        example: { sv: 'Jag har en faster som är yogainstruktör.', en: 'I have an aunt who is a yoga instructor.' },
      },
      {
        kind: 'pairs',
        title: 'Two sentences → one',
        items: [
          { sv: 'Jag har en kusin. Hon är skådespelare. → Jag har en kusin som är skådespelare.', en: 'hon disappears — som takes its place' },
          { sv: 'Miles har en hund. Den heter Nacho. → Miles har en hund som heter Nacho.', en: 'works for things too, not just people' },
          { sv: 'Liz lyssnar på en podd som är intressant.', en: 'som = who, that, which — one word for all three' },
        ],
      },
      { kind: 'note', text: 'When som takes the place of the subject, omit the repeated pronoun. Jag har en moster som är läkare means “I have an aunt who is a doctor”.' },
      { kind: 'note', text: 'You can leave out som in boken (som) jag läste because jag is the subject. Keep som when it stands for the subject, as in en hund som skäller.' },
    ],
    full: [
      'A relative clause adds information about a noun. In en hund som skäller, the words som skäller tell you what the dog is doing.',
      'Som can mean “who”, “which” or “that”. Its form stays the same for people and things, singular and plural.',
      'Start with Jag har en farbror and Han är sjökapten. Replace han with som to join them. Jag har en farbror som är sjökapten.',
      'Try the same pattern with a plural. Jag har två systrar. De bor i Malmö. Together they become Jag har två systrar som bor i Malmö.',
      'When another word is the subject, som may be optional. Boken som jag läste var bra and Boken jag läste var bra both mean “The book I read was good”.',
      'Som also appears in comparisons like lika bra som and with roles or jobs, as in Han jobbar som programmerare.',
    ],
  },
  {
    id: 'da-adverb',
    title: 'Last Monday and last summer',
    tag: 'Time',
    hook: 'I måndags, i somras and i julas point to a past occasion.',
    cheat: [
      {
        kind: 'table',
        title: 'Add i … -s',
        columns: ['Type', 'Swedish', 'English'],
        rows: [
          ['Weekdays', 'i måndags, i tisdags … i söndags', 'last Monday … last Sunday'],
          ['Seasons', 'i våras, i somras, i höstas, i vintras', 'last spring/summer/autumn/winter'],
          ['Holidays', 'i julas, i påskas, i midsomras', 'last Christmas/Easter/midsummer'],
        ],
      },
      {
        kind: 'pairs',
        title: 'Past vs future — same day, opposite direction',
        items: [
          { sv: 'Var du på fest i lördags?', en: 'LAST Saturday — already happened', note: 'i + -s → past' },
          { sv: 'Ska du gå på fest på lördag?', en: 'THIS coming Saturday', note: 'på + plain day → future' },
          { sv: 'Natalia brukar gå på gym på tisdagar.', en: 'on Tuesdays, as a habit', note: 'på + plural' },
        ],
      },
      {
        kind: 'pattern',
        title: 'Starting with a time phrase',
        slots: ['past time', 'VERB', 'subject', '…'],
        example: { sv: 'I måndags var jag i Stadshuset på fest.', en: 'Last Monday I was at a party at the City Hall.' },
      },
      { kind: 'note', text: 'Use the simple past to describe what happened at a specific past time, as in I höstas hörde vi om Nobelpriset.' },
    ],
    full: [
      'Swedish marks "the most recent one" with a little -s tacked onto a time word, preceded by i. I måndags is not "on Monday" — it is last Monday, the one that has already been and gone.',
      'The set is small and worth learning as a block: the seven weekdays (i måndags … i söndags), the four seasons (i våras, i somras, i höstas, i vintras) and the three big holidays (i julas, i påskas, i midsomras). Notice the seasons change shape a little — sommar becomes somras, höst becomes höstas, vinter becomes vintras.',
      'The pairing to keep straight is i lördags versus på lördag. Same weekday, opposite direction in time: i lördags points backwards, på lördag points forwards. Add the plural på lördagar and you get the third meaning, "on Saturdays" as a habit. Three forms, three different times — Natalia gick på gym i tisdags, Natalia ska gå på gym på tisdag, Natalia brukar gå på gym på tisdagar.',
      'For a finished event last summer, use the simple past. I somras simmade jag mycket means “I swam a lot last summer”.',
      'A time phrase at the start of a statement counts as one unit. The verb comes next. Try I våras köpte de en hund and I julas var det kallt.',
      'With an upcoming weekday use på, as in på lördag. For an upcoming season, use i, as in i sommar.',
    ],
  },
  {
    id: 'nagon-ingen',
    title: 'någon / ingen — some, any, none',
    tag: 'Pronouns',
    hook: 'Choose någon, något or några according to the noun. The negative forms are ingen, inget and inga.',
    cheat: [
      {
        kind: 'table',
        title: 'Both sets agree with the noun',
        columns: ['Meaning', 'en-word', 'ett-word', 'plural'],
        rows: [
          ['some / any', 'någon', 'något', 'några'],
          ['no / none', 'ingen', 'inget', 'inga'],
          ['spoken forms of some / any', 'nån', 'nåt', 'nåra'],
        ],
      },
      {
        kind: 'pairs',
        title: 'The equation',
        items: [
          { sv: 'Jag har ingen bil. = Jag har inte någon bil.', en: 'I don’t have a car.', note: 'both correct' },
          { sv: 'Har du några syskon? — Nej, jag har inga syskon.', en: 'några in the question, inga in the answer' },
          { sv: 'Har vi något bröd hemma?', en: 'ett bröd → något' },
        ],
      },
      { kind: 'note', text: 'Use någon/något/några when it does not matter WHICH one: Har du någon cykel? — Ja, en röd mountainbike. Any bike will do for the question.' },
      { kind: 'note', text: 'Några can also mean “a few”, as in Jag måste köpa några saker.' },
      { kind: 'note', text: 'Agreeing with a negative uses heller, not också: Jag behöver inga nya böcker. — Inte jag heller. ("Me neither.")' },
    ],
    full: [
      'These two words cover a lot of English at once. Någon/något/några is some, any, someone, something and a few; ingen/inget/inga is no, none, nobody and nothing. Both sets agree with the noun exactly like an adjective: en-word, ett-word, plural.',
      'Jag har ingen bil and Jag har inte någon bil both mean “I don’t have a car”. With two verbs, inte and någon can be separated. Jag har inte köpt någon bil means “I haven’t bought a car”.',
      'Reach for någon when the identity does not matter. Har du någon cykel? asks whether you have a bike at all — any bike. Jag vill gärna ha någon deckare means some crime novel or other, not one particular title. That vagueness is the whole point of the word.',
      'Några can mean “a few”. Jag måste köpa några saker means “I need to buy a few things”.',
      'In everyday speech you may hear nån, nåt and nåra. In formal writing, use någon, något and några.',
      'One small trap when agreeing with someone: English says "me too" and "me neither" with the same "me". Swedish switches the second word. Positive → Jag också. Negative → Inte jag heller. Jag behöver inga nya böcker. — Inte jag heller.',
    ],
  },
];
