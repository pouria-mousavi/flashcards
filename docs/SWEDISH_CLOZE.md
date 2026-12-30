# Swedish in context

The owner starts with a new Swedish history. The existing Swedish and English decks,
their review logs and any unsent legacy reviews on this device are left in place.
Other accounts keep their existing study screens. The new course never imports old
scores or uploads unsent legacy ratings.

## Studying

**Play** resumes an unfinished prompt, then takes the oldest due words and fills
any remaining space with new words. **Review** only uses words already studied.
Each round has up to five different targets. The shared twenty-minute allowance
uses the Stockholm date. There is no countdown and you can finish the current
card. Missing a day leaves the due dates intact.

Read the Swedish sentence and English translation and think of the missing word.
Tap or swipe to reveal the completed sentence, the meaning and a short usage note.
Swipe left for **Again** or right for **I knew it**. You can also use the buttons
or use Space to reveal and the arrow keys to rate. The back has an optional audio
button. **Previous sentences** stays closed until you choose it. The library
lists rated words and includes a separate searchable FSI reference.

## Scheduling

The [Clozemaster defaults](https://docs.clozemaster.com/article/37-how-do-i-master-something)
apply to each target word or expression across sentences. A correct answer advances
one level. A miss returns it to zero and makes it eligible in a later round the same day.

| Mastery after rating | Next review from the rating date |
| --- | --- |
| 0% | Today |
| 25% | 1 day |
| 50% | 10 days |
| 75% | 30 days |
| 100% | 180 days, including subsequent successes |

This schedule is independent of the legacy FSRS data. The review unit is the
displayed form or phrase, such as *kommer ihåg*. Each new attempt uses an unseen
sentence. Capitalization, spacing, punctuation or a different blank do not make a
sentence fresh. Looking something up in the library does not count as a review.

## Content

The starter set contains 96 everyday targets and 6,146 distinct prompts. The first
examples interleave 200 selected FSI sentences with original examples. Some use a
different blank from the source. Later examples also combine compatible Swedish
and English clause pairs. Each target has 45 to 86 sentences. When a target
exhausts its supply it waits for new material. No generation service runs during study.

The library contains 1,822 distinct sentence pairs from the public-domain
[FSI Swedish Basic Course on Clozemaster](https://www.clozemaster.com/l/swe-eng/collections/fsi-swedish-basic-course).
The source is [Swedish Basic Course](https://archive.org/details/SwedishCourseText)
(Foreign Service Institute, 1982) by Ingrid Beach, Anne-Marie Carnemark, Margareta
Feller and Margareta Weyl, with editorial assistance from Allen I. Weinstein.
Audio uses the app's existing speech service. No Clozemaster account is linked.

## Persistence and checks

Apply the additive `swedish_word_reviews` migration before serving the new client.
Supabase reserves one prompt per learner and target before display. An unfinished
attempt resumes the same prompt after a reload or device switch. A server timestamp
records a rating once. The database prevents reusing the sentence for a second
attempt, even for another word. Reservations and ratings require a connection.

Use Node 24, `npm ci`, `npm test` and `npm run build`. The cloze tests cover the
sentence inventory, the day boundaries, the interaction flow, competing sessions,
and row-level access in an isolated database. Nothing in those tests writes to a
live learner account.
