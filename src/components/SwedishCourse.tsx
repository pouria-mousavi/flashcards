import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Check, ChevronRight, CircleUserRound, Layers, Pause, Play, RotateCcw, X } from 'lucide-react';
import type { Role } from '../lib/auth';
import { dailyGoal, groupHistory, planRound, type Review } from '../lib/cloze';
import { advance, newSession, remember, resume, type Session } from '../lib/clozeSession';
import { studyDay } from '../lib/studyTime';
import { ChangedReview, rateWord, readReviews, reserve, restoreWord } from '../lib/wordStore';
import { stopTTS } from '../lib/tts';
import { course } from '../data/swedishCourse';
import AccountPanel from './AccountPanel';
import ClozeCard from './ClozeCard';
import CourseLibrary from './CourseLibrary';
import ThemeToggle from './ThemeToggle';

type View = 'home' | 'library' | 'study' | 'done' | 'account';
const words = new Map(course.map(w => [w.key, w]));

function withReview(rows: Review[], saved: Review) {
  return [...rows.filter(r => r.word !== saved.word || r.revision !== saved.revision), saved];
}

export default function SwedishCourse({ role }: { role: Role }) {
  const uid = role.userId;
  const [view, setView] = useState<View>('home');
  const [rows, setRows] = useState<Review[]>();
  const [round, setRound] = useState<Session>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [today, setToday] = useState(() => studyDay(Date.now()));
  const lock = useRef(false);
  const generation = useRef(0);
  const plan = useMemo(() => planRound(course, rows ?? [], today), [rows, today]);
  const histories = useMemo(() => groupHistory(rows ?? []), [rows]);
  const current = round?.queue[round.index];
  const completedElsewhere = current && histories.get(current.word)?.some(
    r => r.revision === current.revision && r.result !== null);
  const metGoal = plan.studiedToday >= dailyGoal;
  const retries = round && round.index >= round.size ? round.queue.length - round.index : 0;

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
    setRound(undefined);
    setView('home');
  }

  async function save(change: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    generation.current++;
    setBusy(true);
    setError('');
    try { await change(); }
    catch (e) {
      if (e instanceof ChangedReview) {
        home();
        setError('This word was reviewed elsewhere. Refresh your reviews to continue.');
      } else {
        setError('Couldn’t confirm the save. Check your connection and try again.');
      }
    } finally { lock.current = false; setBusy(false); }
  }

  function start(reviewOnly: boolean) {
    if (!rows) return;
    const { round: queue, studiedToday } = planRound(course, rows, studyDay(Date.now()), reviewOnly);
    // Continue the active Play session, or a paused Review if that is the
    // only open session. Explicit Review never introduces unrelated words.
    const session = resume(uid, reviewOnly, words, rows)
      ?? (!reviewOnly ? resume(uid, true, words, rows) : undefined)
      ?? newSession(queue, studiedToday, reviewOnly);
    if (!session.queue.length) return;
    void save(async () => {
      const current = await reserve(uid, session.queue[session.index]);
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

  function rate(rating: boolean | 'known') {
    if (!current || !round || !rows || completedElsewhere) return;
    void save(async () => {
      stopTTS();
      const saved = await rateWord(uid, current, rating);
      const updated = withReview(rows, saved);
      setRows(updated);
      setToday(studyDay(Date.now()));
      const next = advance(round, saved, words.get(current.word)!, updated);
      remember(uid, next);
      if (!next.queue[next.index]) {
        setRound(next);
        setView('done');
        return;
      }
      // An interrupted save of the NEXT prompt must never put the last rated card back.
      try {
        const prompt = await reserve(uid, next.queue[next.index]);
        next.queue[next.index] = prompt;
        setRows(withReview(updated, prompt));
        setRound(next);
      } catch (e) { home(); throw e; }
    });
  }

  const canPlay = !busy && !error && !!rows && plan.round.length > 0;
  const pending = rows?.some(row => row.result === null);
  const past = current ? (histories.get(current.word) ?? []).filter(r => r.result !== null && r.revision < current.revision) : [];
  return <main className="sc-app" key={view === 'study' ? current?.word + '/' + current?.revision : view}>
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
          <span className="sc-label">Swedish from English</span>
          <h1>Swedish in context</h1>
          <p>{pending ? 'Continue where you left off. Missed words come back at the end.'
            : metGoal ? 'Daily goal reached. Play more whenever you like.' : plan.studiedToday
            ? 'Each word counts once a day. Take it at your own pace.' : 'Find the missing word. Flip to hear the full sentence.'}</p>
        </div>
        <div className="sc-panel">
          <div className="sc-collection">
            <div className="sc-stamp" aria-hidden="true"><Layers size={31} strokeWidth={2}/></div>
            <div><h2>Everyday Swedish</h2><p>{course.length} words &amp; expressions</p></div>
          </div>
          <div className="sc-track" aria-hidden="true"><div style={{ width: Math.min(100, 100 * plan.studiedToday / dailyGoal) + '%' }}/></div>
          <div className="sc-stats"><span>{plan.studiedToday} / {dailyGoal} words today</span>
            <span>{plan.known > 0 ? plan.known + ' known' : plan.mastered + ' mastered'}</span></div>
          <div className="sc-buttons">
            <button type="button" disabled={!canPlay} className="sc-button" onClick={() => start(false)}>
              <Play size={18} fill="currentColor"/>{!rows ? 'Loading…' : pending ? 'Continue' : 'Play'}
            </button>
            <button type="button" disabled={!canPlay || !plan.reviews} className="sc-button sc-outline" onClick={() => start(true)}>
              <RotateCcw size={18}/>Review
            </button>
          </div>
          <p className="sc-fine">{plan.known === course.length ? 'All words marked known. Restore any of them in My words.'
            : plan.extraPractice ? 'All caught up. Extra practice counts toward today’s goal.'
            : plan.depleted > 0 ? 'Some words are waiting for fresh sentences. Your progress is saved.'
            : !plan.round.length && plan.nextDay ? 'Next review on ' + new Date(plan.nextDay).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })
            : '20 cards · Missed words come back at the end'}</p>
        </div>
        <button type="button" className="sc-browse" disabled={busy} onClick={() => setView('library')}>
          <BookOpen size={22}/><span><strong>My words &amp; sentences</strong><small>Past examples and the FSI Swedish course</small></span><ChevronRight size={20}/>
        </button>
      </section>}
      {view === 'study' && round && current && <>
        <header className="sc-bar sc-playbar">
          <button disabled={busy} className="sc-icon" onClick={home} aria-label="Leave session"><X size={21}/></button>
          <span>{retries ? 'Try again' : 'Everyday Swedish'}</span>
          <span className="sc-label">{retries ? retries + ' left' : (round.index + 1) + ' / ' + round.size}</span>
        </header>
        {completedElsewhere && !busy ? <section className="sc-finish">
          <p role="status">You already reviewed this word on another device.</p>
          <button className="sc-button" onClick={home}>Back home</button>
        </section> : <ClozeCard word={words.get(current.word)!} current={current}
          today={today} past={past} busy={busy} onRate={rate}/>}
      </>}
      {view === 'done' && round && <section className="sc-finish">
        <span className="sc-stamp">{round.exhausted ? <Pause size={30}/> : <Check size={30}/>}</span>
        <h1>{round.exhausted ? 'Waiting for fresh examples' :
          metGoal && round.startCount < dailyGoal ? 'Daily goal reached!' : 'Session complete'}</h1>
        <p>{plan.studiedToday} / {dailyGoal} words today. {round.exhausted
          ? 'A missed word needs another sentence. It stays due.'
          : plan.extraPractice
          ? 'Reviews complete. You can practise more with fresh sentences.'
          : round.skipped > 0
          ? 'You can restore known words in My words.'
          : metGoal ? 'Take a break or keep going.' : 'Every new review gives you a different sentence for that word.'}</p>
        {plan.round.length > 0 && <button className="sc-button" disabled={!canPlay} onClick={() => start(false)}>Keep playing<ArrowRight size={18}/></button>}
        <button className="sc-button sc-outline" disabled={busy} onClick={home}><ArrowLeft size={18}/>Back home</button>
      </section>}
      {view === 'library' && <CourseLibrary rows={rows ?? []} onClose={home} onRestore={restore} busy={busy} />}
      {view === 'account' && <AccountPanel role={role} onClose={home} />}
    </div>
  </main>;
}
