import { lazy, Suspense, useState, useEffect } from 'react';
import { roleForSession, type Role } from './lib/auth';
import { supabase, isConfigured } from './lib/supabase';
import { setTtsTier } from './lib/tts';
import Auth from './components/Auth';
import './course.css';

const SwedishCourse = lazy(() => import('./components/SwedishCourse'));
// Other learners on this shared installation keep their existing study experience.
const PreviousApp = lazy(() => import('./App'));

export default function CourseApp() {
  const [role, setRole] = useState<Role | null>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let generation = 0;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const request = ++generation;
      if (!session) {
        setFailed(false);
        setRole(null);
        return;
      }
      setRole(previous => previous?.userId === session.user.id ? previous : undefined);
      // Resolve after the Supabase auth lock is released.
      window.setTimeout(async () => {
        if (generation !== request) return;
        try {
          const account = await roleForSession(session);
          if (generation !== request) return;
          if (account) {
            setTtsTier(account.isAdmin ? 'azure' : 'browser');
            try { localStorage.setItem('sv_returning', '1'); } catch { /* optional preference */ }
          }
          setFailed(!account);
          setRole(account);
        } catch { if (generation === request) setFailed(true); }
      }, 0);
    });
    return () => { generation++; subscription.unsubscribe(); };
  }, []);

  const loading = <div className="sc-loading" role="status">Loading Swedish…</div>;
  if (!isConfigured || (failed && !role)) return <div className="sc-loading">
    <p>We couldn’t open your Swedish course.</p>
    <button onClick={() => location.reload()}>Try again</button>
    <button onClick={() => void supabase.auth.signOut({ scope: 'local' })}>Sign out</button>
  </div>;
  if (role === undefined) return loading;
  if (!role) return <Auth />;
  return <Suspense fallback={loading}>
    {role.isAdmin ? <SwedishCourse key={role.userId} role={role} /> : <PreviousApp />}
  </Suspense>;
}
