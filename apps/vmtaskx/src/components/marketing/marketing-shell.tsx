'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import React, {
  createContext,
  FormEvent,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { saveAuthSession } from '@/lib/auth';

type AuthMode = 'login' | 'signup' | 'forgot';

type AuthOverlayContextValue = {
  openAuth: (mode?: AuthMode) => void;
  closeAuth: () => void;
};

const AuthOverlayContext = createContext<AuthOverlayContextValue | null>(null);

export function useAuthOverlay() {
  const value = useContext(AuthOverlayContext);
  if (!value) {
    throw new Error('useAuthOverlay must be used within MarketingShell');
  }
  return value;
}

function useThemeMode() {
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');

  useEffect(() => {
    const stored = String(window.localStorage.getItem('vmtaskx-theme') || '');
    const nextTheme = stored === 'light' ? 'light' : 'dark';
    setTheme(nextTheme);
    document.documentElement.dataset.theme = nextTheme;
  }, []);

  const toggle = () => {
    setTheme((previous) => {
      const next = previous === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      window.localStorage.setItem('vmtaskx-theme', next);
      return next;
    });
  };

  return { theme, toggle };
}

function parseApiError(raw: string, fallback: string) {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed?.message)) return parsed.message.join(', ');
    return String(parsed?.message || fallback);
  } catch {
    return fallback;
  }
}

function AuthOverlay({
  open,
  mode,
  onClose,
  onModeChange,
}: {
  open: boolean;
  mode: AuthMode;
  onClose: () => void;
  onModeChange: (mode: AuthMode) => void;
}) {
  const router = useRouter();
  const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPhone, setSignupPhone] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [forgotEmail, setForgotEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, open]);

  useEffect(() => {
    setError('');
    setNote('');
  }, [mode]);

  const canSubmitSignup =
    Boolean(signupEmail.trim()) &&
    Boolean(signupPassword) &&
    signupPassword === confirmPassword;

  const login = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNote('');

    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: identifier.trim(),
          password,
          portal: 'vmtaskx',
        }),
      });

      const raw = await response.text();
      if (!response.ok) {
        setError(parseApiError(raw, 'Login failed'));
        return;
      }

      const payload = raw ? JSON.parse(raw) : {};
      const role = String(payload?.user?.role || '').trim();

      if (role === 'SUPER_ADMIN') {
        const adminPanelUrl = String(
          process.env.NEXT_PUBLIC_ADMIN_PANEL_URL || '',
        ).trim();
        if (adminPanelUrl) {
          window.location.href = `${adminPanelUrl.replace(/\/$/, '')}/admin/login`;
          return;
        }
      }

      if (role === 'SALES_EXECUTIVE') {
        const salesPanelUrl = String(
          process.env.NEXT_PUBLIC_SALES_PANEL_URL || '',
        ).trim();
        if (salesPanelUrl) {
          window.location.href = `${salesPanelUrl.replace(/\/$/, '')}/sales/login`;
          return;
        }
      }

      const allowed =
        role === 'TENANT_ADMIN' ||
        role === 'TENANT_USER' ||
        role === 'TENANT_CA';

      if (!allowed) {
        setError('Access denied for VM TaskX.');
        return;
      }

      saveAuthSession(payload.access_token, payload.user || {});
      onClose();
      router.replace('/portal/tasks');
    } catch {
      setError('Server is unreachable. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const signup = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSubmitSignup) {
      setError('Please complete signup form and match passwords.');
      return;
    }

    setBusy(true);
    setError('');
    setNote('');

    try {
      const response = await fetch(`${API_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: signupEmail.trim(),
          phone: signupPhone.trim() || undefined,
          password: signupPassword,
          role: 'TENANT_ADMIN',
        }),
      });

      const raw = await response.text();
      if (!response.ok) {
        setError(parseApiError(raw, 'Signup failed'));
        return;
      }

      setNote('Account created successfully. You can now sign in.');
      setIdentifier(signupEmail.trim());
      setPassword('');
      onModeChange('login');
    } catch {
      setError('Server is unreachable. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const forgot = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNote('');

    try {
      const response = await fetch(`${API_URL}/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: forgotEmail.trim(),
          scope: 'tenant',
          portal: 'vmtaskx',
        }),
      });

      const raw = await response.text();
      if (!response.ok) {
        setError(parseApiError(raw, 'Request failed'));
        return;
      }

      setNote('If your account exists, a reset link has been sent.');
    } catch {
      setError('Server is unreachable. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {open ? (
        <>
          <motion.div
            className="fixed inset-0 z-40 bg-slate-900/55 backdrop-blur-sm"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          />

          <motion.aside
            className="fixed right-0 top-0 z-50 h-full w-full max-w-md border-l border-white/20 bg-white/10 p-4 backdrop-blur-2xl"
            initial={{ x: 420, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 420, opacity: 0 }}
            transition={{ duration: 0.35, ease: 'ease' }}
          >
            <div className="glass-panel h-full overflow-y-auto rounded-3xl p-6 text-slate-100">
              <div className="mb-6 flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-[0.22em] text-teal-300/80">
                    VM TaskX Auth
                  </p>
                  <h2 className="mt-2 text-2xl font-semibold text-white">
                    {mode === 'login'
                      ? 'Welcome back'
                      : mode === 'signup'
                        ? 'Create your workspace'
                        : 'Reset password'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-full border border-white/20 px-3 py-1 text-sm text-white/80 hover:border-white/40 hover:text-white"
                >
                  Close
                </button>
              </div>

              {mode === 'login' ? (
                <form onSubmit={login} className="space-y-4">
                  <div>
                    <label className="mb-1 block text-sm text-white/80">
                      Email / Username
                    </label>
                    <input
                      type="text"
                      value={identifier}
                      onChange={(event) => setIdentifier(event.target.value)}
                      className="w-full rounded-xl border border-white/25 bg-slate-900/45 px-3 py-2 text-white outline-none transition focus:border-teal-300/70"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm text-white/80">
                      Password
                    </label>
                    <input
                      type="password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      className="w-full rounded-xl border border-white/25 bg-slate-900/45 px-3 py-2 text-white outline-none transition focus:border-teal-300/70"
                      required
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full rounded-xl border border-teal-300/70 bg-gradient-to-r from-indigo-500 via-purple-500 to-teal-400 px-4 py-2 font-semibold text-white shadow-[0_0_28px_rgba(45,212,191,0.35)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    {busy ? 'Signing in...' : 'Login'}
                  </button>
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => setNote('Google SSO is coming soon.')}
                      className="w-full rounded-xl border border-white/25 px-3 py-2 text-sm text-white/90 transition hover:border-white/45"
                    >
                      Continue with Google
                    </button>
                    <button
                      type="button"
                      onClick={() => setNote('Microsoft SSO is coming soon.')}
                      className="w-full rounded-xl border border-white/25 px-3 py-2 text-sm text-white/90 transition hover:border-white/45"
                    >
                      Continue with Microsoft
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <button
                      type="button"
                      onClick={() => onModeChange('forgot')}
                      className="text-teal-300 hover:text-teal-200"
                    >
                      Forgot Password?
                    </button>
                    <button
                      type="button"
                      onClick={() => onModeChange('signup')}
                      className="text-indigo-300 hover:text-indigo-200"
                    >
                      New here? Create Account
                    </button>
                  </div>
                </form>
              ) : null}

              {mode === 'signup' ? (
                <form onSubmit={signup} className="space-y-4">
                  <div>
                    <label className="mb-1 block text-sm text-white/80">
                      Work Email
                    </label>
                    <input
                      type="email"
                      value={signupEmail}
                      onChange={(event) => setSignupEmail(event.target.value)}
                      className="w-full rounded-xl border border-white/25 bg-slate-900/45 px-3 py-2 text-white outline-none transition focus:border-teal-300/70"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm text-white/80">
                      Phone (optional)
                    </label>
                    <input
                      type="tel"
                      value={signupPhone}
                      onChange={(event) => setSignupPhone(event.target.value)}
                      className="w-full rounded-xl border border-white/25 bg-slate-900/45 px-3 py-2 text-white outline-none transition focus:border-teal-300/70"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm text-white/80">
                      Password
                    </label>
                    <input
                      type="password"
                      value={signupPassword}
                      onChange={(event) => setSignupPassword(event.target.value)}
                      className="w-full rounded-xl border border-white/25 bg-slate-900/45 px-3 py-2 text-white outline-none transition focus:border-teal-300/70"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm text-white/80">
                      Confirm Password
                    </label>
                    <input
                      type="password"
                      value={confirmPassword}
                      onChange={(event) => setConfirmPassword(event.target.value)}
                      className="w-full rounded-xl border border-white/25 bg-slate-900/45 px-3 py-2 text-white outline-none transition focus:border-teal-300/70"
                      required
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy || !canSubmitSignup}
                    className="w-full rounded-xl border border-teal-300/70 bg-gradient-to-r from-indigo-500 via-purple-500 to-teal-400 px-4 py-2 font-semibold text-white shadow-[0_0_28px_rgba(45,212,191,0.35)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    {busy ? 'Creating account...' : 'Create Account'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onModeChange('login')}
                    className="text-sm text-indigo-300 hover:text-indigo-200"
                  >
                    Already have an account? Sign in
                  </button>
                </form>
              ) : null}

              {mode === 'forgot' ? (
                <form onSubmit={forgot} className="space-y-4">
                  <div>
                    <label className="mb-1 block text-sm text-white/80">
                      Account Email
                    </label>
                    <input
                      type="email"
                      value={forgotEmail}
                      onChange={(event) => setForgotEmail(event.target.value)}
                      className="w-full rounded-xl border border-white/25 bg-slate-900/45 px-3 py-2 text-white outline-none transition focus:border-teal-300/70"
                      required
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full rounded-xl border border-teal-300/70 bg-gradient-to-r from-indigo-500 via-purple-500 to-teal-400 px-4 py-2 font-semibold text-white shadow-[0_0_28px_rgba(45,212,191,0.35)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    {busy ? 'Submitting...' : 'Send Reset Link'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onModeChange('login')}
                    className="text-sm text-indigo-300 hover:text-indigo-200"
                  >
                    Back to login
                  </button>
                </form>
              ) : null}

              {error ? <p className="mt-4 text-sm text-rose-300">{error}</p> : null}
              {note ? <p className="mt-4 text-sm text-teal-200">{note}</p> : null}
            </div>
          </motion.aside>
        </>
      ) : null}
    </AnimatePresence>
  );
}

const LINKS = [
  { href: '/', label: 'Home' },
  { href: '/product', label: 'Product' },
  { href: '/solutions', label: 'Solutions' },
  { href: '/pricing', label: 'Pricing' },
  { href: '/about', label: 'About' },
];

export default function MarketingShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { theme, toggle } = useThemeMode();
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>('login');

  useEffect(() => {
    const mode = String(
      new URLSearchParams(window.location.search).get('auth') || '',
    ).toLowerCase();
    if (mode === 'login' || mode === 'signup' || mode === 'forgot') {
      setAuthMode(mode as AuthMode);
      setAuthOpen(true);
    }
  }, [pathname]);

  const context = useMemo<AuthOverlayContextValue>(
    () => ({
      openAuth: (mode = 'login') => {
        setAuthMode(mode);
        setAuthOpen(true);
      },
      closeAuth: () => setAuthOpen(false),
    }),
    [],
  );

  return (
    <AuthOverlayContext.Provider value={context}>
      <div className="marketing-root relative min-h-screen w-full overflow-x-hidden bg-[var(--app-bg)] text-[var(--app-text)]">
        <div className="marketing-mesh pointer-events-none absolute inset-0 z-0" />

        <header className="sticky top-0 z-30 border-b border-white/10 bg-[color:var(--glass-bg)]">
          <nav className="flex w-full items-center justify-between gap-3 px-4 py-3 md:px-8 xl:px-12">
            <Link href="/" className="flex items-center gap-2 group">
              <img src="/logo.png" alt="VM TaskX" className="w-8 h-8 object-contain rounded-lg" />
              <span className="text-lg font-semibold tracking-tight">VM <span className="text-cyan-300">TaskX</span></span>
            </Link>

            <div className="hidden items-center gap-6 md:flex">
              {LINKS.map((link) => {
                const active = pathname === link.href;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`text-sm transition ${
                      active
                        ? 'text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggle}
                className="rounded-full border border-white/20 px-3 py-1 text-xs text-slate-100 hover:border-white/40"
              >
                {theme === 'dark' ? 'Light' : 'Dark'}
              </button>
              <button
                type="button"
                onClick={() => context.openAuth('login')}
                className="rounded-full border border-white/20 px-3 py-1 text-xs text-slate-100 hover:border-white/40"
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => context.openAuth('signup')}
                className="rounded-full border border-cyan-300/70 bg-gradient-to-r from-indigo-500 via-purple-500 to-teal-400 px-3 py-1 text-xs font-semibold text-white shadow-[0_0_22px_rgba(45,212,191,0.3)]"
              >
                Start Free
              </button>
            </div>
          </nav>

          <div className="scrollbar-none flex w-full gap-2 overflow-x-auto px-4 pb-3 md:hidden">
            {LINKS.map((link) => {
              const active = pathname === link.href;
              return (
                <Link
                  key={`mobile-${link.href}`}
                  href={link.href}
                  className={`whitespace-nowrap rounded-full border px-3 py-1 text-xs ${
                    active
                      ? 'border-cyan-300/70 bg-cyan-400/20 text-cyan-100'
                      : 'border-white/20 text-slate-200'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </div>
        </header>

        <main className="relative z-20 w-full px-4 pb-12 pt-8 md:px-8 md:pb-16 xl:px-12">
          {children}
        </main>

        <footer className="relative z-20 border-t border-white/10 bg-[color:var(--glass-bg)] px-4 py-8 lg:px-8">
          <div className="flex w-full flex-wrap items-center justify-between gap-6">
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-2.5">
                <img src="/logo.png" alt="VM TaskX" className="w-7 h-7 object-contain rounded-md" />
                <span className="font-bold text-white">VM TaskX</span>
              </div>
              <div className="flex flex-wrap gap-4 text-sm text-slate-300">
              <Link href="/about" className="hover:text-white">
                About Us
              </Link>
              <Link href="/contact" className="hover:text-white">
                Contact
              </Link>
              <Link href="/privacy" className="hover:text-white">
                Privacy Policy
              </Link>
              <Link href="/terms" className="hover:text-white">
                Terms of Service
              </Link>
                <Link href="/careers" className="hover:text-white">
                  Careers
                </Link>
              </div>
            </div>
            <p className="text-sm text-slate-400">© 2026 VM TaskX. All rights reserved.</p>
          </div>
        </footer>

        <AuthOverlay
          open={authOpen}
          mode={authMode}
          onClose={context.closeAuth}
          onModeChange={setAuthMode}
        />
      </div>
    </AuthOverlayContext.Provider>
  );
}
