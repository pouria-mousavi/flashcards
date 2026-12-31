# Swedish in context

The owner starts with a new Swedish history. The existing Swedish and English decks,
their review logs and any unsent legacy reviews on this device are left in place.
Other accounts keep their existing study screens. The new course never imports old
scores or uploads unsent legacy ratings.

## Studying

**Play** starts one session of 20 distinct targets. It takes unfinished prompts
and due words first, followed by new words and then extra practice if needed.
**Review** takes only due words. Either can be shorter when there are fewer
eligible words. **Continue** resumes your place on the same browser and device.
Other devices can retrieve the current prompt and saved ratings from the server.

The counter starts at **0 / 20** and shows how many cards you have cleared.
**Again** puts the same sentence and blank at the back of the queue, face down.
If you see **11 / 20** and tap **Again**, the next card still shows **11 / 20**.
When only one card remains, it comes straight back. **I knew it** and **Known**
each clear a slot. You can leave early and return later.

The daily goal counts 20 distinct words answered correctly per Stockholm day.
Retries, flips and skips don't count. At 20 words, **Keep playing**
starts another session. No timer stops a session.
Missing a day leaves due dates intact and adds nothing to the next day's goal.

After due and new words, **Play** fills any open slots with **Extra practice** using
words you haven't practised today, starting with the least recently seen.
These cards count toward the goal. Correct answers before the due date keep the
same mastery level and review date. **Again** keeps that example open.
An extra card answered on or after its due date counts as a regular review.
The planner saves the last unused sentence for a scheduled review. For personal
words it also protects the examples needed to reach 100% and the first check
180 days later.

Read the Swedish sentence and English translation and think of the missing word.
Tap or swipe to reveal and hear the completed Swedish sentence. The back shows
the meaning and a usage note when one matches the current example. Use the speaker
under the translation to replay the sentence. Both the speech service and the
device voice use conversational Swedish for *i morgon* or *imorgon* (*i morron*),
*någon* (*nån*) and *något* (*nåt*). Displayed and saved sentences keep their spelling.
Swipe left for **Again** or right for **I knew it**. You can also use the buttons
or use Space to reveal and the arrow keys to rate. **Previous sentences** stays
closed until you choose it. The library
lists rated words and includes a separate searchable FSI reference.

## Learning a word you notice

After flipping a card, tap any Swedish word in the sentence. Its meaning,
word class, available forms and pronunciation appear below the sentence.
Some combinations have an additional explanation, such as *väntar på*
(wait for). A general dictionary meaning may cover several uses.
Tap a different word to switch, or close the details to return to the card.

**Learn this word** saves that exact form for a future Play session.
The app reserves its first example using your existing account. It favours
a different sentence from the one you tapped. You can save several words
from one card. Saving leaves your current queue, daily score and due dates
alone. Words already in practice stay on their existing schedule. Newly saved
words enter My words after their first rating.

If you recall *grannen* but need to look up *trappan*, you can still choose
**I knew it** for *grannen*. Each word gets its own blank and score.
See [Swedish at A1 in 20 minutes](SWEDISH_STUDY.md) for a study routine
with Rivstart A1–A2 and Form i fokus A.

## Known words

Choose **Known** after flipping to remove a target from all future rounds.
To undo it, open **My words & sentences**, expand the word, then choose
**Restore to practice**. Its original score and due date are preserved. The next
review uses a new example. A skip stays in the history and never advances mastery.

## Scheduling

The [Clozemaster intervals](https://docs.clozemaster.com/article/103-how-do-points-work)
apply to each target word or expression across sentences. A correct answer on a
scheduled card advances one level. In this course **Again** leaves the current
step open and keeps its mastery unchanged. Misses recorded by older versions
retain their original reset to zero.

| Mastery after rating | Next review from the rating date |
| --- | --- |
| 0% | Today |
| 25% | 1 day |
| 50% | 10 days |
| 75% | 30 days |
| 100% | 180 days, including subsequent successes |

This schedule is independent of the legacy FSRS data. The review unit is the
displayed form or phrase, such as *kommer ihåg*. Each new scheduled step uses
a sentence the learner has never cleared for that target. Capitalization, spacing and
punctuation do not make a sentence fresh. Some sentences can return with a
different target. These versions never appear together in a round, and the
planner prefers different days. Library lookups do not count as reviews.

## Content

The starter set contains 96 everyday targets and 6,146 distinct sentences.
Of those, 112 have a second blank option, for 6,258 prompts. For example,
*Jag ___ ofta min kod* asks for *glömmer*, while *Jag glömmer ___ min kod*
asks for *ofta*. Each card has one gap. The first
examples interleave 200 selected FSI sentences with original examples. Some use a
different blank from the source. Later examples also combine compatible Swedish
and English clause pairs. Each target has 45 to 89 sentences. When a target
exhausts its supply it waits for new material. No generation service runs during study.

The personal practice pool adds 1,360 original sentence pairs. Across the
7,506 distinct sentences there are 1,762 tappable word forms. Every form has
at least five distinct examples with a single occurrence available for practice.
The [adapted dictionary](../src/data/swedishLexicon.json) includes material
from [Folkets lexikon](https://folkets-lexikon.csc.kth.se/folkets/om.en.html)
under [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5/).
See the [dictionary credits](../public/swedish-dictionary.txt).

New sessions prefer short sentences with familiar surrounding words.
The initial estimate uses a small starter list. Known words and forms at
50% or above count as familiar. A saved word below 50% counts as unfamiliar.
Later steps favour slightly longer examples and allow more new vocabulary.
This is a preference, so a difficult example can still appear when alternatives
are limited. Neither a saved queue nor a pending example is reordered.

The library contains 1,822 distinct sentence pairs from the public-domain
[FSI Swedish Basic Course on Clozemaster](https://www.clozemaster.com/l/swe-eng/collections/fsi-swedish-basic-course).
The source is [Swedish Basic Course](https://archive.org/details/SwedishCourseText)
(Foreign Service Institute, 1982) by Ingrid Beach, Anne-Marie Carnemark, Margareta
Feller and Margareta Weyl, with editorial assistance from Allen I. Weinstein.
Audio uses the app's existing speech service. No Clozemaster account is linked.

## Persistence and checks

Apply `swedish_word_reviews` and then `swedish_known_and_contexts` before serving the new client.
Supabase reserves one prompt per learner and target before display. **Again**
reuses that open prompt without adding a grade or another history entry.
Unfinished prompts keep their sentences after a reload or device switch.
The browser remembers the order of the queue and the count cleared. A server
timestamp records a rating once. The database enforces uniqueness per learner, word and
sentence. The skip state distinguishes known and restored attempts from scored
answers. Reservations, ratings and restoring known words require a connection.

Use Node 24, `npm ci`, `npm test` and `npm run build`. The cloze tests cover the
sentence inventory, the day boundaries, the interaction flow, competing sessions,
and row-level access in an isolated database. Nothing in those tests writes to a
live learner account.
