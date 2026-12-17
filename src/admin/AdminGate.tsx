import React, { useEffect, useState } from 'react';
import { ArrowLeft, KeyRound, Lock, ShieldCheck } from 'lucide-react';

const ADMIN_CRED_KEY = 'fresume_admin_cred_v1';
const ADMIN_SESSION_KEY = 'fresume_admin_unlocked_v1';

interface StoredAdminCred {
  salt: string;
  hash: string;
}

function bytesToHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function derivePassphraseHash(passphrase: string, saltHex: string): Promise<string> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: enc.encode(saltHex),
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return bytesToHex(bits);
}

function loadStoredCred(): StoredAdminCred | null {
  try {
    const raw = localStorage.getItem(ADMIN_CRED_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredAdminCred;
    if (parsed.salt && parsed.hash) return parsed;
  } catch {
    // ignore
  }
  return null;
}

export function lockAdminSession(): void {
  try {
    sessionStorage.removeItem(ADMIN_SESSION_KEY);
  } catch {
    // ignore
  }
}

interface AdminGateProps {
  onBackToEditor: () => void;
  children: React.ReactNode;
}

export const AdminGate: React.FC<AdminGateProps> = ({ onBackToEditor, children }) => {
  const [unlocked, setUnlocked] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(ADMIN_SESSION_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [hasCred, setHasCred] = useState<boolean>(() => Boolean(loadStoredCred()));
  const [passphrase, setPassphrase] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setHasCred(Boolean(loadStoredCred()));
  }, []);

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (passphrase.trim().length < 6) {
      setError('Please choose a passphrase of at least 6 characters.');
      return;
    }
    if (passphrase !== confirmPass) {
      setError('Passphrases do not match.');
      return;
    }
    setBusy(true);
    try {
      const saltBytes = new Uint8Array(16);
      crypto.getRandomValues(saltBytes);
      const salt = bytesToHex(saltBytes.buffer);
      const hash = await derivePassphraseHash(passphrase, salt);
      localStorage.setItem(ADMIN_CRED_KEY, JSON.stringify({ salt, hash }));
      sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
      setHasCred(true);
      setUnlocked(true);
    } catch {
      setError('Could not initialize local admin credentials.');
    } finally {
      setBusy(false);
    }
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cred = loadStoredCred();
    if (!cred) {
      setHasCred(false);
      return;
    }
    setBusy(true);
    try {
      const hash = await derivePassphraseHash(passphrase, cred.salt);
      if (hash === cred.hash) {
        sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
        setUnlocked(true);
      } else {
        setError('Incorrect passphrase.');
      }
    } catch {
      setError('Verification failed.');
    } finally {
      setBusy(false);
    }
  };

  if (unlocked) {
    return <>{children}</>;
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-100 px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-slate-800 text-white shadow-sm">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">Fresumey Private Admin</h1>
              <p className="text-xs text-slate-500">Privacy-First Website Analytics</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onBackToEditor}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Editor
          </button>
        </div>

        <form onSubmit={hasCred ? handleUnlock : handleSetup} className="mt-5 space-y-3">
          {!hasCred ? (
            <>
              <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-3 text-xs text-teal-900">
                <div className="flex items-center gap-1.5 font-semibold">
                  <KeyRound className="h-3.5 w-3.5 text-teal-600" />
                  First-Time Admin Setup
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-teal-800">
                  Create a local admin passphrase (stored as a salted PBKDF2-SHA256 hash). For public production deployments, pair this dashboard with Cloudflare Access or server-side auth on your collector API.
                </p>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Admin Passphrase
                </label>
                <input
                  type="password"
                  value={passphrase}
                  onChange={(e) => setPassphrase(e.target.value)}
                  placeholder="At least 6 characters"
                  autoFocus
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Confirm Passphrase
                </label>
                <input
                  type="password"
                  value={confirmPass}
                  onChange={(e) => setConfirmPass(e.target.value)}
                  placeholder="Repeat passphrase"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
                />
              </div>
            </>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Enter Admin Passphrase
              </label>
              <input
                type="password"
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                placeholder="Passphrase"
                autoFocus
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
              />
            </div>
          )}

          {error && (
            <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 ring-1 ring-rose-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-700 disabled:opacity-50 cursor-pointer"
          >
            <ShieldCheck className="h-4 w-4" />
            {busy ? 'Verifying...' : hasCred ? 'Unlock Analytics Dashboard' : 'Set Passphrase & Open Dashboard'}
          </button>
        </form>
      </div>
    </div>
  );
};
