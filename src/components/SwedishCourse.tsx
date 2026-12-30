import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Check, ChevronRight, CircleUserRound, Layers, Play, RotateCcw, X } from 'lucide-react';
import type { Role } from '../lib/auth';
import { groupHistory, planRound, type Review } from '../lib/cloze';
import { studyDay } from '../lib/studyTime';
import { useStudyTime } from '../lib/useStudyTime';
import { syncStudyTime } from '../lib/studySync';
import { ChangedReview, rateWord, readReviews, reserve } from '../lib/wordStore';
import { course } from '../data/swedishCourse';
import AccountPanel from './AccountPanel';
import ClozeCard from './ClozeCard';
import CourseLibrary from './CourseLibrary';
import ThemeToggle from './ThemeToggle';

type Round = { queue: Review[]; index: number; hits: number };
type View = 'home' | 'library' | 'study' | 'done' | 'account';
const words = new Map(course.map(w => [w.key, w]));

function withReview(rows: Review[], saved: Review) {
  return [...rows.filter(r => r.word !== saved.word || r.revision !== saved.revision), saved];
}

export default function SwedishCourse({ role }: { role: Role }) {
  const uid = role.userId;
  const [view, setView] = useState<View>('home');
  const [rows, setRows] = useState<Review[]>();
  const [round, setRound] = useState<Round>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [clockWarning, setClockWarning] = useState(false);
  const [today, setToday] = useState(() => studyDay(Date.now()));
  const lock = useRef(false);
  const generation = useRef(0);
  const plan = useMemo(() => planRound(course, rows ?? [], today), [rows, today]);
  const histories = useMemo(() => groupHistory(rows ?? []), [rows]);
  const current = round?.queue[round.index];
  const completedElsewhere = current && histories.get(current.word)?.some(
    r => r.revision === current.revision && r.result !== null);
  const clock = useStudyTime(uid, view === 'study' && !busy && !completedElsewhere ? 0 : null);
  const reviewedToday = useMemo(() => rows?.some(row => row.rated_at &&
    studyDay(Date.parse(row.rated_at)) === today), [rows, today]);

  const syncTime = useCallback(async () => {
    try { await syncStudyTime(uid); setClockWarning(false); }
    catch { setClockWarning(true); }
  }, [uid]);
  const refresh = useCallback(async () => {
    if (lock.current) return;
    const request = ++generation.current;
    try {
      const [saved] = await Promise.all([readReviews(uid), syncTime()]);
      if (request === generation.current) {
        setRows(saved);
        setToday(studyDay(Date.now()));
        setError('');
      }
    } catch {
      if (request === generation.current) setError('We couldn’t load your latest reviews. Check your connection and try again.');
    }
  }, [syncTime, uid]);
  useEffect(() => {
    const show = () => {
      if (document.visibilityState === 'visible') void refresh();
      else void syncTime();
    };
    const start = view === 'home' ? window.setTimeout(refresh, 0) : undefined;
    const interval = window.setInterval(() => {
      setToday(studyDay(Date.now()));
      if (view === 'study' && document.visibilityState === 'visible') void syncTime();
    }, 15000);
    window.addEventListener('online', refresh);
    document.addEventListener('visibilitychange', show);
    return () => {
      window.clearTimeout(start);
      window.clearInterval(interval);
      window.removeEventListener('online', refresh);
      document.removeEventListener('visibilitychange', show);
    };
  }, [refresh, syncTime, view]);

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
    if (!rows || !clock.canStudy()) return;
    const queue = planRound(course, rows, studyDay(Date.now()), reviewOnly).round;
    if (!queue.length) return;
    void save(async () => {
      queue[0] = await reserve(uid, queue[0]);
      setRows(withReview(rows, queue[0]));
      setRound({ queue, index: 0, hits: 0 });
      setView('study');
    });
  }

  function rate(known: boolean) {
    if (!current || !round || !rows || completedElsewhere) return;
    void save(async () => {
      const saved = await rateWord(uid, current, known);
      const updated = withReview(rows, saved);
      setRows(updated);
      setToday(studyDay(Date.now()));
      void syncTime();
      const next = { queue: [...round.queue], index: round.index + 1, hits: round.hits + Number(known) };
      if (!next.queue[next.index] || !clock.canStudy()) {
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

  const exhausted = clock.exhausted;
  const canPlay = !busy && !error && !exhausted && !!rows && plan.round.length > 0;
  const pending = rows?.some(row => row.result === null);
  const past = current ? (histories.get(current.word) ?? []).filter(r => r.result !== null && r.revision < current.revision) : [];
  return <main className="sc-app" key={view === 'study' ? current?.word : view}>
    <div className="sc-shell">
      {view !== 'study' && view !== 'library' && <header className="sc-bar">
        <div className="sc-brand"><span className="sc-flag" aria-hidden="true"/>Svenska</div>
        <div className="sc-instruments"><ThemeToggle />
          <button type="button" disabled={busy} className="sc-icon" aria-label="Account" onClick={() => setView('account')}><CircleUserRound size={23}/></button>
        </div>
      </header>}
      {clockWarning && <p className="sc-alert" role="status">Study time is only available on this device until sync returns.</p>}
      {error && <div className="sc-alert" role="alert">{error}
        {view !== 'study' && <button onClick={refresh}>Refresh reviews</button>}
      </div>}
      {view === 'home' && <section className="sc-home">
        <div className="sc-intro">
          <span className="sc-label">Swedish from English</span>
          <h1>Swedish in context</h1>
          <p>{exhausted ? 'Take a break. Your next round will be here tomorrow.' : reviewedToday
            ? 'A good place to stop, or try a few more.' : 'Find the missing word. Flip to check your answer.'}</p>
        </div>
        <div className="sc-panel">
          <div className="sc-collection">
            <div className="sc-stamp" aria-hidden="true"><Layers size={31} strokeWidth={2}/></div>
            <div><h2>Everyday Swedish</h2><p>{course.length} words &amp; expressions</p></div>
          </div>
          <div className="sc-track" aria-hidden="true"><div style={{ width: (100 * plan.started / course.length) + '%' }}/></div>
          <div className="sc-stats"><span>{plan.started} started</span><span>{plan.mastered} mastered</span></div>
          <div className="sc-buttons">
            <button type="button" disabled={!canPlay} className="sc-button" onClick={() => start(false)}>
              <Play size={18} fill="currentColor"/>{!rows ? 'Loading…' : pending ? 'Continue' : 'Play'}
            </button>
            <button type="button" disabled={!canPlay || !plan.reviews} className="sc-button sc-outline" onClick={() => start(true)}>
              <RotateCcw size={18}/>Review
            </button>
          </div>
          <p className="sc-fine">{plan.depleted > 0 ? 'Some words are waiting for fresh sentences. Your progress is saved.'
            : !plan.round.length && plan.nextDay ? 'Next review on ' + new Date(plan.nextDay).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })
            : 'Flashcards · Up to 5 words per round'}</p>
        </div>
        <button type="button" className="sc-browse" disabled={busy} onClick={() => setView('library')}>
          <BookOpen size={22}/><span><strong>My words &amp; sentences</strong><small>Past examples and the FSI Swedish course</small></span><ChevronRight size={20}/>
        </button>
      </section>}
      {view === 'study' && round && current && <>
        <header className="sc-bar sc-playbar">
          <button disabled={busy} className="sc-icon" onClick={home} aria-label="Leave round"><X size={21}/></button>
          <span>Everyday Swedish</span>
          <span className="sc-label">{round.index + 1} / {round.queue.length}</span>
        </header>
        {completedElsewhere && !busy ? <section className="sc-finish">
          <p role="status">You already reviewed this word on another device.</p>
          <button className="sc-button" onClick={home}>Back home</button>
        </section> : <ClozeCard key={current.word} word={words.get(current.word)!} current={current}
          past={past} busy={busy} onRate={rate}/>}
      </>}
      {view === 'done' && round && <section className="sc-finish">
        <span className="sc-stamp"><Check size={30}/></span>
        <h1>{exhausted ? 'Time to rest' : 'Round complete'}</h1>
        <p>{round.index} {round.index === 1 ? 'word' : 'words'} practised. {round.hits < round.index
          ? 'Missed words can return in a fresh sentence.' : 'These words will come back in new sentences.'}</p>
        {!exhausted && plan.round.length > 0 && <button className="sc-button" disabled={!canPlay} onClick={() => start(false)}>Next round<ArrowRight size={18}/></button>}
        <button className="sc-button sc-outline" disabled={busy} onClick={home}><ArrowLeft size={18}/>Back home</button>
      </section>}
      {view === 'library' && <CourseLibrary rows={rows ?? []} onClose={home} />}
      {view === 'account' && <AccountPanel role={role} onClose={home} />}
    </div>
  </main>;
}
