import { useState } from 'react';
import { changePassword, requestPasswordReset, signIn, signupWithCode } from '../lib/auth';

type Mode = 'login' | 'signup' | 'recover';

const field: React.CSSProperties = {
  width: '100%',
  padding: '13px 15px',
  borderRadius: 'var(--radius-sm)',
  fontSize: '0.95rem',
  color: 'var(--text-primary)',
  outline: 'none',
  marginBottom: '10px',
};

export function PasswordReset({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (password.length < 8) { setError('Use at least 8 characters.'); return; }
    if (password !== confirm) { setError('The passwords don’t match.'); return; }
    setBusy(true);
    setError('');
    try {
      const { error } = await changePassword(password);
      if (error) { setError(error.message); return; }
      setPassword('');
      setConfirm('');
      setSaved(true);
    } catch { setError('Couldn’t update your password. Check your connection and try again.'); }
    finally { setBusy(false); }
  }

  return <main className="sc-app sc-sign-in">
    <div className="sc-reset">
      <h1>{saved ? 'Password updated' : 'Set a new password'}</h1>
      {saved ? <button className="sc-button" onClick={onDone}>Continue to Swedish</button> : <>
        <form className="glass" onSubmit={submit}>
          <label>New password
            <input className="glass" style={field} type="password" autoComplete="new-password" required
              placeholder="At least 8 characters" value={password} onChange={e => setPassword(e.target.value)}/>
          </label>
          <label>Confirm new password
            <input className="glass" style={field} type="password" autoComplete="new-password" required
              value={confirm} onChange={e => setConfirm(e.target.value)}/>
          </label>
          {error && <p role="alert">{error}</p>}
          <button type="submit" className="sc-button" disabled={busy}>{busy ? 'Saving…' : 'Update password'}</button>
        </form>
        <button type="button" className="sc-auth-link" disabled={busy} onClick={onDone}>Cancel</button>
      </>}
    </div>
  </main>;
}

export default function Auth() {
  const [expired] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('error_code') === 'otp_expired');
  const [mode, setMode] = useState<Mode>(expired ? 'recover' : 'login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(expired ? 'This link has expired. Request a new one below.' : null);
  const [notice, setNotice] = useState<string | null>(null);

  function switchMode(next: Mode) {
    if (busy) return;
    setMode(next);
    setPassword('');
    setCode('');
    setError(null);
    setNotice(null);
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError(null); setNotice(null);
    if (mode === 'recover') {
      const email = username.trim().toLowerCase();
      if (!email.includes('@') || email.endsWith('@svenska.local')) {
        setError('Use the email address you signed up with. Username-only accounts can’t receive mail.');
        return;
      }
      setBusy(true);
      try {
        const { error } = await requestPasswordReset(email);
        if (error) {
          setError(error.status === 429 ? 'Too many requests. Wait a few minutes before trying again.'
            : 'Couldn’t send the link. Check your email address and try again.');
        } else {
          setNotice('If this email has an account, check your inbox and spam folder for the reset link.');
        }
      } catch { setError('Check your connection and try again.'); }
      finally { setBusy(false); }
      return;
    }
    if (!username.trim() || !password) { setError('Enter your username and password.'); return; }
    setBusy(true);
    try {
      if (mode === 'signup') {
        const { error: sErr } = await signupWithCode(username, password, code);
        if (sErr) { setError(sErr); setBusy(false); return; }
        // Account created — sign straight in.
        const { error: iErr } = await signIn(username, password);
        if (iErr) {
          setNotice('Account created! You can log in now.');
          setMode('login'); setBusy(false); return;
        }
        // onAuthStateChange in App takes over from here.
      } else {
        const { error: iErr } = await signIn(username, password);
        if (iErr) { setError(iErr.message === 'Invalid login credentials' ? 'Wrong username or password.' : iErr.message); setBusy(false); return; }
      }
    } catch {
      setError('Something went wrong. Please try again.');
      setBusy(false);
    }
  };

  return (
    <div className="sc-app sc-sign-in">
      <div style={{ width: '100%', maxWidth: '380px' }}>
        <div style={{ textAlign: 'center', marginBottom: '24px' }}>
          <h1 className="sc-brand" style={{ justifyContent: 'center', margin: 0, fontSize: '2rem' }}>
            <span className="sc-flag" aria-hidden="true"/>
            Svenska
          </h1>
          <p style={{ margin: '6px 0 0 0', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            {mode === 'recover' ? 'Enter your email to reset your password.' :
              mode === 'login' ? 'Log in to study Swedish.' : 'Choose a username to get started.'}
          </p>
        </div>

        <form onSubmit={submit} className="glass" style={{ borderRadius: 'var(--radius)', padding: '20px', boxShadow: 'var(--card-shadow)' }}>
          {mode === 'recover' ? <input className="glass" style={field} type="email" autoComplete="email"
            autoCapitalize="none" placeholder="Email address" aria-label="Email address" spellCheck={false}
            required value={username} onChange={e => { setUsername(e.target.value); setNotice(null); }} /> : <>
          <input className="glass" style={field} type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder={mode === 'login' ? 'Email or username' : 'Username'}
            value={username} onChange={e => setUsername(e.target.value)} />
          <input className="glass" style={field} type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} placeholder="Password"
            value={password} onChange={e => setPassword(e.target.value)} />
          {mode === 'signup' && (
            <input className="glass" style={field} type="text" placeholder="Invite code"
              value={code} onChange={e => setCode(e.target.value)} />
          )}
          </>}

          {error && <p role="alert" style={{ margin: '2px 0 10px', fontSize: '0.82rem', color: 'var(--danger)', fontWeight: 500 }}>{error}</p>}
          {notice && <p role="status" style={{ margin: '2px 0 10px', fontSize: '0.82rem', color: 'var(--green)', fontWeight: 500 }}>{notice}</p>}

          <button type="submit" disabled={busy} className="pressable"
            style={{
              width: '100%', padding: '15px', borderRadius: 'var(--radius-sm)', fontWeight: 700, fontSize: '0.95rem',
              background: 'var(--grad-sv)', color: 'var(--cta-ink-sv)', border: 'none', opacity: busy ? 0.6 : 1,
            }}>
            {busy ? 'Please wait…' : mode === 'recover' ? 'Send reset link' : mode === 'login' ? 'Log in' : 'Create account'}
          </button>
          {mode === 'login' && <button className="sc-auth-link" type="button" disabled={busy}
            onClick={() => switchMode('recover')}>Forgot password?</button>}
        </form>

        <p style={{ textAlign: 'center', marginTop: '16px', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
          {mode === 'login' ? "Don't have an account? " : mode === 'signup' ? 'Already have an account? ' : ''}
          <button
            disabled={busy} onClick={() => switchMode(mode === 'login' ? 'signup' : 'login')}
            style={{ background: 'none', border: 'none', color: 'var(--accent-sv)', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer', padding: 0 }}>
            {mode === 'login' ? 'Sign up' : mode === 'recover' ? 'Back to login' : 'Log in'}
          </button>
        </p>
      </div>
    </div>
  );
}
