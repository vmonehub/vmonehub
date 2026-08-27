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
  useCallback,
  useRef,
  memo,
} from 'react';
import { saveAuthSession } from '@/lib/auth';
import ClientOnly from '@/components/common/client-only';
import { Eye, EyeOff } from 'lucide-react';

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
    // 🛡️ REBRANDING FORCE: TaskX is now exclusively Premium Dark mode 
    // to support the VmBillX Green brand identity.
    document.documentElement.dataset.theme = 'dark';
    document.documentElement.classList.add('dark');
    setTheme('dark');
  }, []);

  return { theme, toggle: () => {} };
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

// ✅ FINAL FIX: Hydration-safe AuthOverlay with zero focus interference
const AuthOverlay = memo(function AuthOverlay({
  mode,
  onClose,
  onModeChange,
}: {
  mode: AuthMode;
  onClose: () => void;
  onModeChange: (mode: AuthMode) => void;
}) {
  const router = useRouter();
  const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';
  const inputRef = useRef<HTMLInputElement>(null);
  // Track whether the initial slide-in animation has finished
  const animDoneRef = useRef(false);
  // Track the last mode we focused for — prevents re-firing on unrelated renders  
  const lastFocusedModeRef = useRef<AuthMode | null>(null);

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // ✅ STABLE FOCUS: Only fires when `mode` actually changes — NOT on every
  // render. We track the last focused mode in a ref so React's StrictMode
  // double-invoke does not cause a second focus steal.
  useEffect(() => {
    if (lastFocusedModeRef.current === mode) return; // already handled this mode
    lastFocusedModeRef.current = mode;
    setError('');
    setNote('');
    setShowPassword(false);
    setShowSignupPassword(false);
    setShowConfirmPassword(false);

    if (!animDoneRef.current) return; // wait for slide animation to end first
    // Use requestAnimationFrame to focus AFTER the current paint cycle
    const frameId = requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => cancelAnimationFrame(frameId);
  }, [mode]);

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
        setError(parseApiError(raw, 'Authentication failed. Please check your credentials.'));
        return;
      }

      const payload = JSON.parse(raw);
      saveAuthSession(payload.access_token, payload.user || {});
      onClose();
      router.push('/portal');
    } catch {
      setError('Connection failed. Please verify your network.');
    } finally {
      setBusy(false);
    }
  };

  const signup = async (event: FormEvent) => {
    event.preventDefault();
    if (signupPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`${API_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: signupEmail.trim(),
          password: signupPassword,
          role: 'TENANT_ADMIN',
          productCode: 'VMTASKX',
        }),
      });
      if (!response.ok) {
        const raw = await response.text();
        setError(parseApiError(raw, 'Registration failed.'));
        return;
      }
      setNote('Workspace ready. Please sign in.');
      setIdentifier(signupEmail.trim());
      onModeChange('login');
    } catch {
      setError('Registration failed.');
    } finally {
      setBusy(false);
    }
  };

  const forgotPassword = async (event: FormEvent) => {
    event.preventDefault();
    if (!identifier.trim()) {
      setError('Please enter your email.');
      return;
    }
    setBusy(true);
    setError('');
    setNote('');
    try {
      const response = await fetch(`${API_URL}/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: identifier.trim(),
          portal: 'vmtaskx',
        }),
      });
      if (!response.ok) {
        const raw = await response.text();
        setError(parseApiError(raw, 'Failed to send reset link.'));
        return;
      }
      setNote('If an account exists, a reset link has been sent to your email.');
      setIdentifier('');
    } catch {
      setError('Connection failed. Please verify your network.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {/* Pure CSS backdrop — zero JS events, zero re-renders */}
      <div
        className="fixed inset-0 z-40 bg-[#020a09]/60 backdrop-blur-md auth-backdrop-in"
        onClick={onClose}
      />
      <aside
        ref={(el) => {
          if (el) {
            // Fire CSS slide-in then focus the input 
            requestAnimationFrame(() => {
              el.style.transform = 'translateX(0)';
              // After transition ends (~350ms), focus the first input
              const t = setTimeout(() => {
                animDoneRef.current = true;
                if (!lastFocusedModeRef.current) {
                  lastFocusedModeRef.current = mode;
                  inputRef.current?.focus();
                }
              }, 360);
              (el as any).__focusTimer = t;
            });
          }
        }}
        className="fixed right-0 top-0 z-50 h-full w-full max-w-md border-l border-white/5 bg-[#051a15]/40 shadow-[-20px_0_100px_rgba(0,0,0,0.8)] backdrop-blur-[80px] flex flex-col auth-sidebar-in"
        style={{ transform: 'translateX(100%)', transition: 'transform 0.35s cubic-bezier(0.32, 0.72, 0, 1)' }}
      >
        <div className="flex-1 overflow-y-auto p-12 text-slate-100 custom-scrollbar">
          <div className="mb-16 flex items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-9 h-9 rounded-xl bg-[var(--brand)] flex items-center justify-center shadow-[0_6px_20px_rgba(13,159,127,0.4)]">
                  <img src="/icon.png" alt="VM TaskX" className="w-5 h-5" />
                </div>
                <span className="text-sm font-black text-white/40 uppercase tracking-widest">VM TaskX</span>
              </div>
              <p className="text-[10px] font-black uppercase tracking-[0.4em] text-[var(--brand)]">SECURE GATEWAY</p>
              <h2 className="text-4xl font-bold text-white tracking-tighter">
                {mode === 'login' ? 'Welcome' : mode === 'signup' ? 'Join' : 'Reset'}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center hover:bg-[var(--brand)] transition-all hover:scale-110"
            >
              ✕
            </button>
          </div>

          {mode === 'login' && (
            <form onSubmit={login} className="space-y-8" noValidate>
              <div className="space-y-3">
                <label className="text-[10px] font-black uppercase tracking-widest text-white/30 px-1">Email / Username</label>
                <input
                  ref={inputRef}
                  type="text"
                  placeholder="Enter your email"
                  autoComplete="username email"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="w-full px-6 py-5 rounded-[1.5rem] bg-white/[0.03] border border-white/5 text-base text-white placeholder:text-white/10 outline-none focus:border-[var(--brand)] transition-colors"
                  required
                />
              </div>
              <div className="space-y-3">
                <label className="text-[10px] font-black uppercase tracking-widest text-white/30 px-1">Security Code</label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-6 py-5 pr-14 rounded-[1.5rem] bg-white/[0.03] border border-white/5 text-base text-white placeholder:text-white/10 outline-none focus:border-[var(--brand)] transition-colors"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-5 top-1/2 -translate-y-1/2 text-white/30 hover:text-white transition-colors"
                  >
                    {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                </div>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-5 rounded-[1.5rem] bg-[var(--brand)] text-white text-sm font-black uppercase tracking-widest shadow-[0_20px_50px_rgba(13,159,127,0.3)] hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50"
              >
                {busy ? 'Verifying...' : 'Access Workspace'}
              </button>

              <div className="flex flex-col gap-6 text-center pt-6">
                <button type="button" onClick={() => onModeChange('forgot')} className="text-[10px] font-black uppercase tracking-widest text-white/10 hover:text-[var(--brand)] transition-colors">
                  Lost Credentials?
                </button>
                <button type="button" onClick={() => onModeChange('signup')} className="text-[10px] font-black uppercase tracking-widest text-[var(--brand)] hover:scale-105 transition-all">
                  Create New Workspace
                </button>
              </div>
            </form>
          )}

          {mode === 'signup' && (
            <form onSubmit={signup} className="space-y-8" noValidate>
              <div className="space-y-3">
                <label className="text-[10px] font-black uppercase tracking-widest text-white/30 px-1">Email</label>
                <input
                  ref={inputRef}
                  type="email"
                  value={signupEmail}
                  placeholder="Enter your email"
                  autoComplete="email"
                  onChange={(e) => setSignupEmail(e.target.value)}
                  className="w-full px-6 py-5 rounded-[1.5rem] bg-white/[0.03] border border-white/5 text-base text-white placeholder:text-white/10 outline-none focus:border-[var(--brand)] transition-colors"
                  required
                />
              </div>
              <div className="space-y-3">
                <label className="text-[10px] font-black uppercase tracking-widest text-white/30 px-1">Password</label>
                <div className="relative">
                  <input
                    type={showSignupPassword ? "text" : "password"}
                    placeholder="Create a password"
                    autoComplete="new-password"
                    value={signupPassword}
                    onChange={(e) => setSignupPassword(e.target.value)}
                    className="w-full px-6 py-5 pr-14 rounded-[1.5rem] bg-white/[0.03] border border-white/5 text-base text-white placeholder:text-white/10 outline-none focus:border-[var(--brand)] transition-colors"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowSignupPassword(!showSignupPassword)}
                    className="absolute right-5 top-1/2 -translate-y-1/2 text-white/30 hover:text-white transition-colors"
                  >
                    {showSignupPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                </div>
              </div>
              <div className="space-y-3">
                <label className="text-[10px] font-black uppercase tracking-widest text-white/30 px-1">Confirm</label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? "text" : "password"}
                    placeholder="Repeat your password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full px-6 py-5 pr-14 rounded-[1.5rem] bg-white/[0.03] border border-white/5 text-base text-white placeholder:text-white/10 outline-none focus:border-[var(--brand)] transition-colors"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-5 top-1/2 -translate-y-1/2 text-white/30 hover:text-white transition-colors"
                  >
                    {showConfirmPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                </div>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-5 rounded-[1.5rem] bg-[var(--brand)] text-white text-sm font-black uppercase tracking-widest disabled:opacity-50"
              >
                {busy ? 'Processing...' : 'Register Now'}
              </button>
              <button type="button" onClick={() => onModeChange('login')} className="w-full text-[10px] font-black uppercase tracking-widest text-white/10 hover:text-white transition-colors">
                Back to Sign In
              </button>
            </form>
          )}

          {mode === 'forgot' && (
            <form onSubmit={forgotPassword} className="space-y-8" noValidate>
              <div className="space-y-3">
                <label className="text-[10px] font-black uppercase tracking-widest text-white/30 px-1">Email</label>
                <input
                  ref={inputRef}
                  type="email"
                  placeholder="Enter your email"
                  autoComplete="email"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="w-full px-6 py-5 rounded-[1.5rem] bg-white/[0.03] border border-white/5 text-base text-white placeholder:text-white/10 outline-none focus:border-[var(--brand)] transition-colors"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-5 rounded-[1.5rem] bg-[var(--brand)] text-white text-sm font-black uppercase tracking-widest shadow-[0_20px_50px_rgba(13,159,127,0.3)] hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50"
              >
                {busy ? 'Sending Link...' : 'Send Reset Link'}
              </button>
              <button type="button" onClick={() => onModeChange('login')} className="w-full text-[10px] font-black uppercase tracking-widest text-white/10 hover:text-white transition-colors">
                Back to Sign In
              </button>
            </form>
          )}

          {error && <p className="mt-12 text-xs font-bold text-rose-400 uppercase tracking-widest text-center bg-rose-500/5 p-4 rounded-2xl border border-rose-500/10">{error}</p>}
          {note && <p className="mt-12 text-xs font-bold text-[var(--brand)] uppercase tracking-widest text-center bg-[var(--brand)]/5 p-4 rounded-2xl border border-[var(--brand)]/10">{note}</p>}
        </div>
      </aside>
    </>
  );
});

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
    const params = new URLSearchParams(window.location.search);
    const mode = String(params.get('auth') || '').toLowerCase();
    if (mode === 'login' || mode === 'signup' || mode === 'forgot') {
      setAuthMode(mode as AuthMode);
      setAuthOpen(true);
    }
  }, [pathname]);

  const openAuth = useCallback((mode: AuthMode = 'login') => {
    setAuthMode(mode);
    setAuthOpen(true);
  }, []);

  const closeAuth = useCallback(() => {
    setAuthOpen(false);
  }, []);

  const contextValue = useMemo(() => ({ openAuth, closeAuth }), [openAuth, closeAuth]);

  return (
    <AuthOverlayContext.Provider value={contextValue}>
      <div 
        className="marketing-root relative min-h-screen w-full overflow-x-hidden bg-[#020a09] text-[#f8fafc]"
        style={{ backgroundColor: '#020a09' }}
      >
        <div className="marketing-mesh pointer-events-none absolute inset-0 z-0 opacity-25" />

        <header className="sticky top-0 z-30 border-b border-white/5 bg-[color:var(--glass-bg)] backdrop-blur-2xl">
          <nav className="flex w-full items-center justify-between gap-3 px-8 py-6 md:px-12 xl:px-20 max-w-[1920px] mx-auto">
            <Link href="/" className="flex items-center gap-4 group">
              <div className="w-10 h-10 rounded-xl bg-[var(--brand)] flex items-center justify-center shadow-[0_8px_24px_rgba(13,159,127,0.4)] group-hover:scale-110 active:scale-95 transition-all duration-300">
                <img src="/icon.png" alt="VM TaskX" className="w-6 h-6" />
              </div>
              <span className="text-2xl font-bold tracking-tighter text-white">VM <span className="text-[var(--brand)] font-black">TaskX</span></span>
            </Link>

            <div className="hidden items-center gap-10 md:flex">
              {LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`text-[11px] font-black uppercase tracking-[0.3em] transition-all hover:scale-105 ${
                    pathname === link.href ? 'text-[var(--brand)] border-b-2 border-[var(--brand)]/50 pb-1' : 'text-white/60 hover:text-white'
                  }`}
                >
                  {link.label}
                </Link>
              ))}
            </div>

            <div className="flex items-center gap-6">
              <button
                type="button"
                onClick={() => openAuth('login')}
                className="text-[10px] font-black uppercase tracking-widest text-white/30 hover:text-[var(--brand)] transition-colors px-4"
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => openAuth('signup')}
                className="rounded-[1.2rem] bg-[var(--brand)] text-white px-8 py-3.5 text-xs font-black uppercase tracking-widest hover:scale-105 active:scale-95 transition-all shadow-[0_15px_40px_rgba(13,159,127,0.3)]"
              >
                Join Platform
              </button>
            </div>
          </nav>
        </header>

        <main className="relative z-20 w-full px-8 pb-12 pt-8 md:px-12 md:pb-24 xl:px-20 max-w-[1920px] mx-auto min-h-[60vh]">
          {children}
        </main>

        <footer className="relative z-20 border-t border-white/5 bg-[color:var(--glass-bg)] px-8 py-24 md:px-12 lg:px-20">
          <div className="flex w-full flex-wrap items-start justify-between gap-16 max-w-[1920px] mx-auto">
            <div className="flex flex-col gap-10 max-w-sm">
              <div className="flex items-center gap-5">
                <img src="/icon.png" alt="VM TaskX" className="w-10 h-10" />
                <span className="font-bold text-3xl text-white tracking-tighter">VM <span className="text-[var(--brand)] font-black">TaskX</span></span>
              </div>
              <p className="text-base text-white/60 leading-relaxed font-bold italic pr-10">Precision workflow orchestration for scaling teams and enterprise operations. Built for absolute delivery reliability.</p>
            </div>
            <div className="flex flex-wrap gap-24">
               <div className="space-y-8">
                  <h4 className="text-[10px] font-black uppercase tracking-[0.4em] text-white/20">Solutions</h4>
                  <ul className="space-y-4 text-xs font-bold text-white/30">
                    <li><Link href="/product" className="hover:text-[var(--brand)] transition-all hover:translate-x-2 inline-block">Productivity Hub</Link></li>
                    <li><Link href="/solutions" className="hover:text-[var(--brand)] transition-all hover:translate-x-2 inline-block">Agile Frameworks</Link></li>
                  </ul>
               </div>
               <div className="space-y-8">
                  <h4 className="text-[10px] font-black uppercase tracking-[0.4em] text-white/20">Company</h4>
                  <ul className="space-y-4 text-xs font-bold text-white/30">
                    <li><Link href="/about" className="hover:text-[var(--brand)] transition-all hover:translate-x-2 inline-block">Our Vision</Link></li>
                    <li><Link href="/careers" className="hover:text-[var(--brand)] transition-all hover:translate-x-2 inline-block">Careers</Link></li>
                  </ul>
               </div>
            </div>
          </div>
          <div className="mt-32 pt-12 border-t border-white/5 flex flex-col md:flex-row justify-between items-center gap-8 max-w-[1920px] mx-auto">
             <p className="text-[10px] font-black uppercase tracking-[0.3em] text-white/30">© 2026 Visionary Minds Hub • Powering Global Finance</p>
             <div className="flex gap-10 text-[10px] font-black uppercase tracking-[0.3em] text-white/30">
                <Link href="/privacy" className="hover:text-white transition-colors">Privacy Shield</Link>
                <Link href="/terms" className="hover:text-white transition-colors">Terms of Service</Link>
             </div>
          </div>
        </footer>

        {authOpen && (
          <ClientOnly>
            <AuthOverlay
              mode={authMode}
              onClose={closeAuth}
              onModeChange={setAuthMode}
            />
          </ClientOnly>
        )}
      </div>
    </AuthOverlayContext.Provider>
  );
}
