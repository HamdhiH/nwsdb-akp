import React, { useState } from 'react';
import {
  AlertCircle,
  Database,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import nwsdbLogo from '../assets/nwsdb-logo.png';
import { WaterDropLoader } from './WaterDropLoader';
import {
  isAuthorizedRmEmail,
  isSupabaseConfigured,
  RM_ALLOWED_EMAIL,
  supabase,
} from '../lib/supabase';

interface LoginScreenProps {
  darkMode: boolean;
  onToggleDarkMode: (e: React.MouseEvent<HTMLButtonElement>) => void;
  authError?: string | null;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  darkMode,
  onToggleDarkMode,
  authError,
}) => {
  const [email, setEmail] = useState(RM_ALLOWED_EMAIL || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const visibleError = error ?? authError ?? null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!supabase) {
      setError('Supabase is not configured yet.');
      return;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Please enter both your Regional Manager email and password.');
      return;
    }

    if (RM_ALLOWED_EMAIL && !isAuthorizedRmEmail(trimmedEmail)) {
      setError(
        `Access is restricted to the Regional Manager account (${RM_ALLOWED_EMAIL}).`
      );
      return;
    }

    setSubmitting(true);
    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (signInError) {
        setError(signInError.message || 'Invalid email or password.');
        return;
      }

      const signedInEmail = data.user?.email;
      if (RM_ALLOWED_EMAIL && !isAuthorizedRmEmail(signedInEmail)) {
        await supabase.auth.signOut();
        setError('Access denied: only the Regional Manager account may sign in.');
        return;
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to sign in. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen w-screen flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 px-4 py-10 text-slate-900 dark:text-slate-100">
      <button
        type="button"
        onClick={onToggleDarkMode}
        title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        className="fixed top-4 right-4 inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 text-slate-600 dark:text-slate-300 shadow-xs hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
      >
        {darkMode ? (
          <Sun className="h-4 w-4 text-amber-400" />
        ) : (
          <Moon className="h-4 w-4" />
        )}
      </button>

      <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-xl shadow-slate-900/5 dark:shadow-black/40">
        <div className="flex flex-col items-center text-center">
          <img
            src={nwsdbLogo}
            alt="National Water Supply & Drainage Board - Akkaraipattu"
            className="h-16 sm:h-[76px] w-auto max-w-full object-contain select-none"
          />
          <h1 className="mt-4 font-display text-[22px] font-bold tracking-tight text-slate-900 dark:text-white">
            NWSDB Akkaraipattu Region
          </h1>
          <p className="mt-1 text-base font-medium text-slate-500 dark:text-slate-400">
            O&amp;M Staff Management System
          </p>
          <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/60 px-3 py-1 text-[15px] font-semibold text-sky-700 dark:text-sky-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Regional Manager Portal
          </span>
        </div>

        {!isSupabaseConfigured ? (
          <div className="mt-6 rounded-xl border border-amber-200 dark:border-amber-800/80 bg-amber-50/80 dark:bg-amber-950/40 p-4 text-left">
            <div className="flex items-start gap-2.5">
              <Database className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <div className="space-y-2 text-base text-amber-900 dark:text-amber-200">
                <p className="font-semibold">Database Setup Required</p>
                <p className="leading-relaxed text-amber-800 dark:text-amber-300">
                  Connect your Supabase project to enable Regional Manager login and
                  persistent staff storage:
                </p>
                <ol className="list-decimal space-y-1.5 pl-4 text-amber-800 dark:text-amber-300">
                  <li>
                    Copy <code className="font-mono font-semibold">.env.example</code>{' '}
                    to <code className="font-mono font-semibold">.env.local</code> and
                    set <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
                    <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> (and
                    optional <code className="font-mono">VITE_RM_EMAIL</code>).
                  </li>
                  <li>
                    Run <code className="font-mono font-semibold">supabase/schema.sql</code>{' '}
                    in the Supabase SQL Editor (update the RM email in the RLS
                    policies).
                  </li>
                  <li>
                    Create the Regional Manager user in Supabase Authentication &rarr;
                    Users, then restart the app.
                  </li>
                </ol>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            {visibleError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 px-3.5 py-2.5 text-base font-medium text-rose-700 dark:text-rose-300"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{visibleError}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="rm-email"
                className="block text-base font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Regional Manager Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="rm-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="rm@nwsdb.gov.lk"
                  disabled={submitting}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 py-2.5 pl-9 pr-3 text-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none disabled:opacity-60"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="rm-password"
                className="block text-base font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="rm-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Enter password"
                  disabled={submitting}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 py-2.5 pl-9 pr-10 text-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-lg font-semibold text-white shadow-sm shadow-sky-600/25 transition hover:bg-sky-700 disabled:opacity-60 cursor-pointer"
            >
              {submitting ? (
                <WaterDropLoader variant="inline" label="Signing in" />
              ) : (
                'Sign In'
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
