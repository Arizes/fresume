import React, { useState } from 'react';
import { CheckCircle2, FolderPlus, LogOut, ShieldCheck, User, X } from 'lucide-react';

export interface LocalUser {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

interface AuthModalProps {
  open: boolean;
  reason?: string;
  user: LocalUser | null;
  onClose: () => void;
  onAuthSuccess: (user: LocalUser) => void;
  onSignOut: () => void;
}

const USERS_STORE_KEY = 'fresume_accounts_v1';

interface StoredAccount {
  id: string;
  name: string;
  email: string;
  password: string;
  createdAt: string;
}

function getStoredAccounts(): StoredAccount[] {
  try {
    const raw = localStorage.getItem(USERS_STORE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return [];
}

function saveStoredAccounts(accounts: StoredAccount[]) {
  try {
    localStorage.setItem(USERS_STORE_KEY, JSON.stringify(accounts));
  } catch {
    // ignore
  }
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  reason,
  user,
  onClose,
  onAuthSuccess,
  onSignOut,
}) => {
  const [mode, setMode] = useState<'signup' | 'signin'>('signup');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !normalizedEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 4) {
      setError('Please enter a password (at least 4 characters).');
      return;
    }

    const accounts = getStoredAccounts();

    if (mode === 'signup') {
      if (!name.trim()) {
        setError('Please enter your name.');
        return;
      }
      if (accounts.some((a) => a.email === normalizedEmail)) {
        setError('An account with this email already exists. Switch to Sign In.');
        return;
      }
      const newAcc: StoredAccount = {
        id: Math.random().toString(36).slice(2, 10),
        name: name.trim(),
        email: normalizedEmail,
        password,
        createdAt: new Date().toISOString(),
      };
      saveStoredAccounts([...accounts, newAcc]);
      onAuthSuccess({
        id: newAcc.id,
        name: newAcc.name,
        email: newAcc.email,
        createdAt: newAcc.createdAt,
      });
      onClose();
    } else {
      const match = accounts.find(
        (a) => a.email === normalizedEmail && a.password === password
      );
      if (!match) {
        setError('Invalid email or password. If you are new, switch to Create Account.');
        return;
      }
      onAuthSuccess({
        id: match.id,
        name: match.name,
        email: match.email,
        createdAt: match.createdAt,
      });
      onClose();
    }
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600 text-white">
              {user ? <User className="h-4 w-4" /> : <FolderPlus className="h-4 w-4" />}
            </div>
            <div>
              <h3 id="auth-modal-title" className="text-sm font-bold text-slate-900">
                {user
                  ? 'Your Fresumey Account'
                  : mode === 'signup'
                  ? 'Save Multiple Resumes (Free)'
                  : 'Sign In to Fresumey'}
              </h3>
              <p className="text-[11px] text-slate-500">
                {user
                  ? 'Unlimited saved resumes & cover letters enabled'
                  : 'Optional — never required for editing or PDF downloads'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {user ? (
          <div className="space-y-4 p-5 text-xs">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
              <div className="flex items-center gap-2 font-semibold text-emerald-900">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Signed in as {user.name}
              </div>
              <div className="mt-1 text-emerald-800/80">{user.email}</div>
            </div>
            <p className="leading-relaxed text-slate-600">
              You can create, duplicate, and organize unlimited resumes and matching cover letters in your workspace. All data stays private in your browser with instant JSON export.
            </p>
            <div className="flex items-center justify-between border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => {
                  onSignOut();
                  onClose();
                }}
                className="flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-1.5 font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" /> Sign Out
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg bg-slate-900 px-4 py-1.5 font-semibold text-white hover:bg-slate-800 cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 p-5 text-xs">
            {reason && (
              <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-3 text-[11px] leading-relaxed text-teal-900">
                {reason}
              </div>
            )}

            <div className="flex gap-1 rounded-xl bg-slate-100 p-1 font-semibold">
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setError(null);
                }}
                className={`flex-1 rounded-lg py-1.5 transition-colors cursor-pointer ${
                  mode === 'signup' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                }`}
              >
                Create Free Account
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setError(null);
                }}
                className={`flex-1 rounded-lg py-1.5 transition-colors cursor-pointer ${
                  mode === 'signin' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                }`}
              >
                Sign In
              </button>
            </div>

            {mode === 'signup' && (
              <label className="block">
                <span className="font-medium text-slate-700">Your Name</span>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-teal-500 focus:outline-none"
                />
              </label>
            )}

            <label className="block">
              <span className="font-medium text-slate-700">Email Address</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="alex@example.com"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-teal-500 focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="font-medium text-slate-700">Password</span>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-teal-500 focus:outline-none"
              />
            </label>

            {error && (
              <div className="rounded-lg bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="w-full rounded-xl bg-teal-600 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-700 cursor-pointer"
            >
              {mode === 'signup' ? 'Create Free Account & Unlock Multi-Resume' : 'Sign In'}
            </button>

            <div className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-[11px] text-slate-500">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
              <span>
                <strong>Always free, zero paywalls.</strong> Your single resume is already editable and downloadable without an account. Signing up only unlocks saving multiple documents in your workspace.
              </span>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
