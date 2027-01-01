import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Check, ChevronRight, CircleUserRound, Layers, Play, RotateCcw, X } from 'lucide-react';
import type { Role } from '../lib/auth';
import { dailyGoal, groupHistory, planRound, reviewState, type Review } from '../lib/cloze';
import { advance, newSession, remember, resume, type Session } from '../lib/clozeSession';
import { studyDay } from '../lib/studyTime';
import { ChangedReview, practiseWord, rateWord, readReviews, reserve, restoreWord } from '../lib/wordStore';
import { stopTTS } from '../lib/tts';
import { firstPractice } from '../lib/personalCourse';
import { mixedCourse } from '../lib/drills';
import type { SentenceResult } from '../lib/sentenceCheck';
import AccountPanel from './AccountPanel';
import ClozeCard from './ClozeCard';
import CourseLibrary from './CourseLibrary';
import ThemeToggle from './ThemeToggle';

type View = 'home' | 'library' | 'study' | 'done' | 'account';

function withReview(rows: Review[], saved: Review) {
  return [...rows.filter(r => r.word !== saved.word || r.revision !== saved.revision), saved];
}

// Returning to a missed word must not insert a duplicate or consume a revision.
async function openPrompt(uid: string, rows: Review[], prompt: Review) {
  const existing = rows.find(row => row.word === prompt.word && row.revision === prompt.revision);
  if (!existing) return reserve(uid, prompt);
  if (existing.sentence !== prompt.sentence || existing.result !== null) throw new ChangedReview();
  return existing;
}

export default function SwedishCourse({ role }: { role: Role }) {
  const uid = role.userId;
  const [view, setView] = useState<View>('home');
  const [rows, setRows] = useState<Review[]>();
  const [round, setRound] = useState<Session>();
  // Check commits the result immediately. Keep the exercise on screen
  // for feedback until Continue opens the already scheduled next prompt.
  const [checked, setChecked] = useState<{ result: SentenceResult; next?: Session }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [today, setToday] = useState(() => studyDay(Date.now()));
  const lock = useRef(false);
  const generation = useRef(0);
  const words = useMemo(() => mixedCourse(rows ?? []), [rows]);
  const plan = useMemo(() => planRound([...words.values()], rows ?? [], today), [words, rows, today]);
  const histories = useMemo(() => groupHistory(rows ?? []), [rows]);
  const current = round?.queue[round.index];
  const kind = current && words.get(current.word)?.kind;
  const completedElsewhere = !checked && current && histories.get(current.word)?.some(
    r => r.revision === current.revision && r.result !== null);
  const metGoal = plan.studiedToday >= dailyGoal;

  const refresh = useCallback(async () => {
    if (lock.current) return;
    const request = ++generation.current;
    try {
      const saved = await readReviews(uid);
      if (request === generation.current) {
        setRows(saved);
        setToday(studyDay(Date.now()));
        setError('');
      }
    } catch {
      if (request === generation.current) setError('We couldn’t load your latest reviews. Check your connection and try again.');
    }
  }, [uid]);
  useEffect(() => {
    const show = () => {
      if (document.visibilityState === 'visible') void refresh();
      else stopTTS();
    };
    const start = view === 'home' ? window.setTimeout(refresh, 0) : undefined;
    const interval = window.setInterval(() => {
      setToday(studyDay(Date.now()));
    }, 15000);
    window.addEventListener('online', refresh);
    document.addEventListener('visibilitychange', show);
    return () => {
      window.clearTimeout(start);
      window.clearInterval(interval);
      window.removeEventListener('online', refresh);
      document.removeEventListener('visibilitychange', show);
    };
  }, [refresh, view]);

  function home() {
    setChecked(undefined);
    setRound(undefined);
    setView('home');
  }

  async function save(change: () => Promise<void>, inlineError = false) {
    if (lock.current) {
      if (inlineError) throw new Error('Already saving.');
      return;
    }
    lock.current = true;
    generation.current++;
    setBusy(true);
    setError('');
    try { await change(); }
    catch (e) {
      if (inlineError) {
        if (e instanceof ChangedReview) setRows(await readReviews(uid));
        throw e;
      }
      if (e instanceof ChangedReview) {
        home();
        setError('This card was reviewed elsewhere. Refresh your reviews to continue.');
      } else {
        setError('Couldn’t confirm the save. Check your connection and try again.');
      }
    } finally { lock.current = false; setBusy(false); }
  }

  function start(reviewOnly: boolean) {
    if (!rows) return;
    const { round: queue, studiedToday } = planRound([...words.values()], rows, studyDay(Date.now()), reviewOnly);
    // Continue the active Play session, or a paused Review if that is the
    // only open session. Explicit Review never introduces unrelated words.
    const session = resume(uid, reviewOnly, words, rows)
      ?? (!reviewOnly ? resume(uid, true, words, rows) : undefined)
      ?? newSession(queue, studiedToday, reviewOnly);
    if (!session.queue.length) return;
    void save(async () => {
      const current = await openPrompt(uid, rows, session.queue[session.index]);
      session.queue[session.index] = current;
      remember(uid, session);
      setRows(withReview(rows, current));
      setRound(session);
      setView('study');
    });
  }

  function restore(attempt: Review) {
    if (!rows) return;
    void save(async () => {
      const restored = await restoreWord(uid, attempt);
      setRows(withReview(rows, restored));
    });
  }

  function wordStatus(surface: string): 'known' | 'saved' | 'learning' | undefined {
    const key = surface.toLowerCase();
    const last = histories.get(key)?.at(-1);
    if (last?.skip_state === 'known') return 'known';
    if (round?.queue.some(row => row.word === key)) return 'learning';
    if (last) return last.revision === 1 && last.result === null ? 'saved' : 'learning';
  }

  function learn(surface: string) {
    return save(async () => {
      if (!rows || !round || !current || wordStatus(surface)) throw new ChangedReview();
      const prompt = firstPractice(surface, rows, round.queue);
      const saved = await reserve(uid, prompt);
      setRows(withReview(rows, saved));
    }, true);
  }

  async function showNext(next: Session, updated: Review[]) {
    stopTTS();
    if (!next.queue[next.index]) {
      setChecked(undefined);
      setRound(next);
      setView('done');
      return;
    }
    // An interrupted save of the NEXT prompt must never put the last rated card back.
    try {
      const prompt = await openPrompt(uid, updated, next.queue[next.index]);
      next.queue[next.index] = prompt;
      setRows(withReview(updated, prompt));
      setChecked(undefined);
      setRound(next);
    } catch (e) { home(); throw e; }
  }

  function rate(rating: boolean | 'known', result?: SentenceResult) {
    if (!current || !round || !rows || completedElsewhere) return;
    void save(async () => {
      if (result) setChecked({ result });
      else stopTTS();
      // Only a scheduled success earns this example. Extra practice counts
      // for today and leaves the exact same prompt open for its due date.
      const early = reviewState(past).due > studyDay(Date.now());
      const updated = rating === false ? rows : withReview(rows, rating === true && early
        ? await practiseWord(uid, current)
        : await rateWord(uid, current, rating));
      if (updated !== rows) setRows(updated);
      setToday(studyDay(Date.now()));
      const next = advance(round, rating);
      remember(uid, next);
      if (result) setChecked({ result, next });
      else await showNext(next, updated);
    });
  }

  function check(result: SentenceResult) {
    if (kind === 'sentence' && !checked?.next) rate(result.match === 'exact', result);
  }

  function continueAfterCheck() {
    if (!checked || !rows) return;
    const { result, next } = checked;
    if (next) void save(() => showNext(next, rows));
    else check(result);
  }

  const canPlay = !busy && !error && !!rows && plan.round.length > 0;
  const pending = rows && view === 'home' && (plan.interrupted
    || resume(uid, false, words, rows) || resume(uid, true, words, rows));
  const cleared = checked?.next?.index ?? round?.index;
  const history = current ? histories.get(current.word) ?? [] : [];
  const past = current ? history.filter(r => r.result !== null && r.revision < current.revision) : [];
  return <main className="sc-app" key={view === 'study' ? round?.turn : view}>
    <div className="sc-shell">
      {view !== 'study' && view !== 'library' && <header className="sc-bar">
        <div className="sc-brand"><span className="sc-flag" aria-hidden="true"/>Svenska</div>
        <div className="sc-instruments"><ThemeToggle />
          <button type="button" disabled={busy} className="sc-icon" aria-label="Account" onClick={() => setView('account')}><CircleUserRound size={23}/></button>
        </div>
      </header>}
      {error && <div className="sc-alert" role="alert">{error}
        {view !== 'study' && <button onClick={refresh}>Refresh reviews</button>}
      </div>}
      {view === 'home' && <section className="sc-home">
        <div className="sc-intro">
          <span className="sc-label">Swedish from English · A2</span>
          <h1>Swedish in context</h1>
          <p>{pending ? 'Continue where you left off. Take it at your own pace.'
            : metGoal ? 'Daily goal reached. Play more whenever you like.' : plan.studiedToday
            ? 'Each card counts once a day. Take it at your own pace.' : 'Fill the gap or build a sentence. Listen to the Swedish as you go.'}</p>
        </div>
        <div className="sc-panel">
          <div className="sc-collection">
            <div className="sc-stamp" aria-hidden="true"><Layers size={31} strokeWidth={2}/></div>
            <div><h2>Everyday Swedish</h2><p>Vocabulary, grammar &amp; sentences</p></div>
          </div>
          <div className="sc-track" aria-hidden="true"><div style={{ width: Math.min(100, 100 * plan.studiedToday / dailyGoal) + '%' }}/></div>
          <div className="sc-stats"><span>{plan.studiedToday} / {dailyGoal} cards today</span>
            <span>{plan.known > 0 ? plan.known + ' known' : plan.mastered + ' mastered'}</span></div>
          <div className="sc-buttons">
            <button type="button" disabled={!canPlay} className="sc-button" onClick={() => start(false)}>
              <Play size={18} fill="currentColor"/>{!rows ? 'Loading…' : pending ? 'Continue' : 'Play'}
            </button>
            <button type="button" disabled={!canPlay || !plan.reviews} className="sc-button sc-outline" onClick={() => start(true)}>
              <RotateCcw size={18}/>Review
            </button>
          </div>
          <p className="sc-fine">{plan.known === words.size ? 'All cards marked known. Restore any of them in the library.'
            : plan.extraPractice ? 'All caught up. Extra practice counts toward today’s goal.'
            : plan.depleted > 0 ? 'Some cards are waiting for fresh sentences. Your progress is saved.'
            : !plan.round.length && plan.nextDay ? 'Next review on ' + new Date(plan.nextDay).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })
            : '20 cards · Missed cards come back at the end'}</p>
        </div>
        <button type="button" className="sc-browse" disabled={busy} onClick={() => setView('library')}>
          <BookOpen size={22}/><span><strong>Library</strong><small>My words, grammar and FSI Swedish</small></span><ChevronRight size={20}/>
        </button>
      </section>}
      {view === 'study' && round && current && <>
        <header className="sc-bar sc-playbar">
          <button disabled={busy} className="sc-icon" onClick={home} aria-label="Leave session"><X size={21}/></button>
          <span>{kind === 'sentence' ? 'Build a sentence' : kind === 'grammar' ? 'Grammar'
            : round.turn >= round.size ? 'Try again' : 'Everyday Swedish'}</span>
          <span className="sc-label" role="status" aria-label={cleared + ' of ' + round.size + ' cards cleared'}>{cleared} / {round.size}</span>
        </header>
        {completedElsewhere && !busy ? <section className="sc-finish">
          <p role="status">You already reviewed this card on another device.</p>
          <button className="sc-button" onClick={home}>Back home</button>
        </section> : <ClozeCard word={words.get(current.word)!} current={current}
          today={today} past={past} busy={busy} onRate={rate} wordStatus={wordStatus} onLearn={learn}
          checked={checked?.result} onCheck={check} onContinue={continueAfterCheck}
          saved={!!checked?.next} graded={checked?.next && history.find(r => r.revision === current.revision && r.result === true)}/>}
      </>}
      {view === 'done' && round && <section className="sc-finish">
        <span className="sc-stamp"><Check size={30}/></span>
        <h1>{metGoal && round.startCount < dailyGoal ? 'Daily goal reached!' : 'Session complete'}</h1>
        <p>{plan.studiedToday} / {dailyGoal} cards today. {plan.extraPractice
          ? 'Extra practice keeps the same sentence until your next review.'
          : round.skipped > 0
          ? 'You can restore known cards in the library.'
          : metGoal ? 'Take a break or keep going.' : 'The next scheduled step brings a new sentence.'}</p>
        {plan.round.length > 0 && <button className="sc-button" disabled={!canPlay} onClick={() => start(false)}>Keep playing<ArrowRight size={18}/></button>}
        <button className="sc-button sc-outline" disabled={busy} onClick={home}><ArrowLeft size={18}/>Back home</button>
      </section>}
      {view === 'library' && <CourseLibrary rows={rows ?? []} onClose={home} onRestore={restore} busy={busy} />}
      {view === 'account' && <AccountPanel role={role} onClose={home} />}
    </div>
  </main>;
}
