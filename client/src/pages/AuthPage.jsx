import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore.js';
import { toast } from '../store/toastStore.js';

// One form for both Login and Signup. The server does the real validation (zod);
// the checks here (required, minLength) are only for a friendlier experience.
export default function AuthPage({ mode }) {
  const isSignup = mode === 'signup';
  const { user, login, signup } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from ?? '/';
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={from} replace />;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (isSignup) await signup(form.name, form.email, form.password);
      else await login(form.email, form.password);
      toast.success(isSignup ? 'Account created. Welcome!' : 'Welcome back!');
      navigate(from, { replace: true });
    } catch (err) {
      // Show the field-level message if there is one (e.g. password too short),
      // otherwise the server's message ("Invalid email or password").
      setError(err.details?.[0]?.message ?? err.message);
    } finally {
      setBusy(false);
    }
  }

  const input = 'mt-1 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 focus:border-brand-600 focus:outline-none';

  return (
    <div className="mx-auto max-w-md py-6">
      <h1 className="text-2xl font-extrabold">{isSignup ? 'Create your account' : 'Log in'}</h1>
      <p className="mt-1 text-sm text-slate-500">Demo store: use any fake email. No real data is needed.</p>

      <form onSubmit={submit} className="mt-5 space-y-4 rounded-2xl bg-white p-5 shadow-sm">
        {isSignup && (
          <label className="block text-sm font-semibold">Name
            <input required minLength={2} maxLength={60} autoComplete="name" value={form.name} onChange={set('name')} className={input} />
          </label>
        )}
        <label className="block text-sm font-semibold">Email
          <input required type="email" maxLength={254} autoComplete="email" value={form.email} onChange={set('email')} className={input} />
        </label>
        <label className="block text-sm font-semibold">Password
          <input required type="password" minLength={isSignup ? 8 : 1} maxLength={72}
            autoComplete={isSignup ? 'new-password' : 'current-password'} value={form.password} onChange={set('password')} className={input} />
          {isSignup && <span className="mt-1 block text-xs font-normal text-slate-500">At least 8 characters.</span>}
        </label>

        {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}

        <button disabled={busy} className="w-full rounded-xl bg-brand-600 py-3 font-bold text-white hover:bg-brand-700 disabled:opacity-60">
          {busy ? 'Please wait…' : isSignup ? 'Sign up' : 'Log in'}
        </button>

        {!isSignup && (
          <button type="button" onClick={() => setForm({ ...form, email: 'user@blinkopen.test', password: 'Demo@1234' })}
            className="w-full rounded-xl border border-slate-300 py-2.5 text-sm font-semibold hover:bg-slate-50">
            Fill demo user login
          </button>
        )}
      </form>

      <p className="mt-4 text-center text-sm text-slate-600">
        {isSignup ? 'Already have an account?' : 'New here?'}{' '}
        <Link to={isSignup ? '/login' : '/signup'} state={location.state} className="font-semibold text-brand-700 hover:underline">
          {isSignup ? 'Log in' : 'Create an account'}
        </Link>
      </p>
    </div>
  );
}
