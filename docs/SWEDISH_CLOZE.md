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

**Again** puts the missed word at the end of the session in a fresh sentence.
After the first pass, the counter shows how many retries remain. Missing a
retry puts that word at the back again. Answer it correctly or mark it **Known**
to clear it. If there are no unused examples left, the app explains why the
word is paused and keeps it due. You can always leave a session early.

The goal is 20 distinct words per Stockholm day. Both new and reviewed words count.
Repeat answers, flips and skips do not add extra points. At 20 words, **Keep playing**
starts another session. No timer stops a session.
Missing a day leaves due dates intact and adds nothing to the next day's goal.

After due and new words, **Play** fills any open slots with **Extra practice** using
words you haven't practised today, starting with the least recently seen.
These cards count toward the goal. Correct answers before the due date keep the
same mastery level and review date. **Again** always schedules a same-day retry.
An extra card answered on or after its due date counts as a regular review.
The last unused sentence for each target is saved for its scheduled review.

Read the Swedish sentence and English translation and think of the missing word.
Tap or swipe to reveal and hear the completed Swedish sentence. The back shows
the meaning and a usage note when one matches the current example. Use the speaker
under the translation to replay the sentence.
Swipe left for **Again** or right for **I knew it**. You can also use the buttons
or use Space to reveal and the arrow keys to rate. **Previous sentences** stays
closed until you choose it. The library
lists rated words and includes a separate searchable FSI reference.

Choose **Known** after flipping to remove a target from all future rounds.
To undo it, open **My words & sentences**, expand the word, then choose
**Restore to practice**. Its original score and due date are preserved. The next
review uses a new example. A skip stays in the history and never advances mastery.

## Scheduling

The [Clozemaster defaults](https://docs.clozemaster.com/article/103-how-do-points-work)
apply to each target word or expression across sentences. A correct answer advances
one level. A miss returns it to zero and schedules a retry in the same session.

| Mastery after rating | Next review from the rating date |
| --- | --- |
| 0% | Today |
| 25% | 1 day |
| 50% | 10 days |
| 75% | 30 days |
| 100% | 180 days, including subsequent successes |

This schedule is independent of the legacy FSRS data. The review unit is the
displayed form or phrase, such as *kommer ihåg*. Each new attempt uses a sentence
the learner has never reviewed for that target. Capitalization, spacing and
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

The library contains 1,822 distinct sentence pairs from the public-domain
[FSI Swedish Basic Course on Clozemaster](https://www.clozemaster.com/l/swe-eng/collections/fsi-swedish-basic-course).
The source is [Swedish Basic Course](https://archive.org/details/SwedishCourseText)
(Foreign Service Institute, 1982) by Ingrid Beach, Anne-Marie Carnemark, Margareta
Feller and Margareta Weyl, with editorial assistance from Allen I. Weinstein.
Audio uses the app's existing speech service. No Clozemaster account is linked.

## Persistence and checks

Apply `swedish_word_reviews` and then `swedish_known_and_contexts` before serving the new client.
Supabase reserves one prompt per learner and target before display. An unfinished
attempt resumes the same prompt after a reload or device switch. A server timestamp
records a rating once. The database enforces uniqueness per learner, word and
sentence. The skip state distinguishes known and restored attempts from scored
answers. Reservations, ratings and restoring known words require a connection.

Use Node 24, `npm ci`, `npm test` and `npm run build`. The cloze tests cover the
sentence inventory, the day boundaries, the interaction flow, competing sessions,
and row-level access in an isolated database. Nothing in those tests writes to a
live learner account.
