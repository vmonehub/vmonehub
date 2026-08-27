'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { clearAuthSession, getAuthHeaders, readAuthToken, readAuthUser, TaskxAuthUser } from '@/lib/auth';

export default function PortalLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const router = useRouter();
  const pathname = usePathname();
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<TaskxAuthUser | null>(null);

  // Global Search State
  const [globalSearch, setGlobalSearch] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [results, setResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (globalSearch.trim().length <= 1) {
      setResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';
        const res = await fetch(`${API_URL}/tasks?search=${encodeURIComponent(globalSearch)}&limit=10`, {
          headers: getAuthHeaders()
        });
        if (res.ok) {
          const payload = await res.json();
          setResults(Array.isArray(payload.data) ? payload.data : []);
        }
      } catch { } finally { setSearching(true); setSearching(false); }
    }, 400);
    return () => clearTimeout(timer);
  }, [globalSearch]);

  useEffect(() => {
    const token = readAuthToken();
    if (!token) {
      router.replace('/auth/login');
      return;
    }

    setUser(readAuthUser());
    setReady(true);
  }, [router]);

  const logout = useCallback(() => {
    clearAuthSession();
    router.replace('/auth/login');
  }, [router]);

  if (!ready) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center bg-[#020a09] text-white">
        <div className="w-12 h-12 rounded-2xl bg-[#0d9f7f] flex items-center justify-center mb-8 animate-pulse shadow-[0_0_40px_rgba(13,159,127,0.3)]">
           <img src="/icon.png" alt="VM TaskX" className="w-7 h-7" />
        </div>
        <p className="text-[10px] font-black uppercase tracking-[0.5em] text-[#0d9f7f] opacity-50 animate-pulse">Initializing Workspace</p>
      </main>
    );
  }

  const navGroups = [
    {
      title: 'Workspace',
      items: [
        { label: 'Control Center', href: '/portal', icon: 'M4 6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6zm10 0a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2V6zM4 16a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2zm10 0a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2v-2z' },
        { label: 'Backlog', href: '/portal/backlog', icon: 'M4 6h16M4 12h16M4 18h7' },
        { label: 'Task Board', href: '/portal/tasks', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2' },
        { label: 'Projects', href: '/portal/projects', icon: 'M3 7v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-6l-2-2H5a2 2 0 0 0-2 2z' },
        { label: 'Team', href: '/portal/team', icon: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2 M9 7a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M23 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75' },
      ],
    },
    {
      title: 'Global Analytics',
      items: [
        { label: 'Performance', href: '/portal/reports', icon: 'M18 20V10M12 20V4M6 20v-6' },
        { label: 'Settings', href: '/portal/settings', icon: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z' },
      ],
    },
  ];

  return (
    <div className="flex h-screen bg-[#020a09] text-[var(--app-text)] overflow-hidden relative">
      {/* Premium Green Mesh Background */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute top-[-10%] right-[-10%] w-[60%] h-[60%] bg-[#0d9f7f]/10 rounded-full blur-[120px] animate-pulse"></div>
        <div className="absolute bottom-[-10%] left-[-10%] w-[50%] h-[50%] bg-[#059669]/10 rounded-full blur-[100px]"></div>
      </div>

      {/* Sidebar */}
      <aside className="w-[300px] h-full flex flex-col border-r border-white/5 z-20 relative bg-black/40 backdrop-blur-[60px] transition-all">
        <div className="p-10 flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#0d9f7f] shadow-[0_20px_50px_rgba(13,159,127,0.3)] flex items-center justify-center hover:scale-105 transition-all duration-300">
             <img src="/icon.png" alt="VM TaskX" className="w-7 h-7" />
          </div>
          <span className="font-bold text-2xl tracking-tighter text-white">VM <span className="text-[#0d9f7f] font-black">TaskX</span></span>
        </div>

        <nav className="flex-1 px-6 py-4 space-y-10 overflow-y-auto custom-scrollbar">
          {navGroups.map((group) => (
            <div key={group.title}>
              <h4 className="text-[10px] font-black tracking-[0.4em] text-white/20 uppercase mb-6 px-4">
                {group.title}
              </h4>
              <ul className="space-y-2">
                {group.items.map((item) => {
                  const isActive = pathname === item.href;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        className={`group flex items-center gap-4 px-5 py-3.5 rounded-[1.2rem] text-[13px] font-bold transition-all duration-300 ${
                          isActive
                            ? 'bg-[#0d9f7f]/20 text-white shadow-[0_10px_30px_rgba(13,159,127,0.2)] ring-1 ring-[#0d9f7f]/30'
                            : 'text-white/30 hover:text-white hover:bg-white/[0.03]'
                        }`}
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className={`w-[20px] h-[20px] transition-colors duration-300 ${isActive ? 'text-[#0d9f7f]' : 'text-white/10 group-hover:text-white/40'}`}
                        >
                          <path d={item.icon}></path>
                        </svg>
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* User Card */}
        <div className="p-8 mt-auto border-t border-white/5">
          <button 
            className="w-full flex justify-between items-center px-5 py-4 rounded-[1.5rem] bg-white/[0.03] border border-white/5 hover:bg-white/[0.06] transition-all duration-300 group"
            onClick={logout}
          >
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#0d9f7f] to-[#059669] text-xs font-black flex items-center justify-center ring-2 ring-white/10 shadow-lg shadow-[#0d9f7f]/30">
                {user?.email?.[0]?.toUpperCase() || 'U'}
              </div>
              <div className="flex flex-col text-left">
                <span className="text-sm font-bold text-white/90 truncate max-w-[120px]">
                  {user?.email?.split('@')[0] || 'User'}
                </span>
                <span className="text-[9px] text-[#0d9f7f] font-black uppercase tracking-widest">Enterprise</span>
              </div>
            </div>
            <div className="opacity-20 group-hover:opacity-100 transition-opacity">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className="w-4 h-4 text-white">
                <path d="M15 18l-6-6 6-6"></path>
              </svg>
            </div>
          </button>
        </div>
      </aside>

      {/* Workspace */}
      <main className="flex-1 h-full overflow-hidden relative z-10 flex flex-col bg-white/[0.01]">
        {/* Global Header / Search */}
        <header className="flex-none h-[100px] border-b border-white/5 flex items-center px-12 lg:px-16 justify-between bg-black/20 backdrop-blur-3xl z-30">
          <div className="relative group w-full max-w-xl">
            <div className="absolute left-5 top-1/2 -translate-y-1/2 pointer-events-none transition-transform duration-300 group-focus-within:scale-110">
              <svg className="w-5 h-5 text-white/20 group-focus-within:text-[var(--brand)] transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35" strokeWidth="3"/></svg>
            </div>
            <input 
              type="text"
              placeholder="Deep Search... (Alt+S)"
              className="w-full h-14 pl-14 pr-6 rounded-2xl bg-white/[0.03] border border-white/10 text-sm text-white font-bold outline-none focus:bg-white/[0.07] focus:border-[var(--brand)]/50 focus:ring-4 focus:ring-[var(--brand)]/10 transition-all placeholder:text-white/10"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              onFocus={() => setIsSearching(true)}
            />
            {/* Search Results Dropdown */}
            {isSearching && globalSearch.trim().length > 1 && (
              <div className="absolute top-16 left-0 right-0 max-h-[400px] overflow-y-auto bg-[#0a0c10] border border-white/10 rounded-3xl shadow-2xl backdrop-blur-3xl z-50 p-4 custom-scrollbar">
                <div className="flex items-center justify-between mb-4 px-2">
                  <span className="text-[10px] font-black uppercase tracking-[0.3em] text-white/20">Search Results</span>
                  {searching && <div className="w-3 h-3 border-2 border-[var(--brand)]/30 border-t-[var(--brand)] rounded-full animate-spin"/>}
                </div>
                {results.length === 0 && !searching ? (
                  <div className="py-8 text-center text-xs font-bold text-white/20 italic">No matches found for "{globalSearch}"</div>
                ) : (
                  <div className="grid grid-cols-1 gap-1">
                    {results.map((res: any) => (
                      <Link 
                        key={res.id} 
                        href={`/portal/tasks?projectId=${res.projectId}&search=${res.id}`}
                        onClick={() => { setGlobalSearch(''); setIsSearching(false); }}
                        className="flex items-center justify-between p-3 rounded-2xl hover:bg-white/5 transition-all group"
                      >
                        <div className="flex items-center gap-4 overflow-hidden">
                          <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border border-white/5 ${res.issueType === 'STORY' ? 'bg-emerald-500/10 text-emerald-400' : res.issueType === 'BUG' ? 'bg-rose-500/10 text-rose-400' : 'bg-blue-500/10 text-blue-400'}`}>
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth="2" d="M12 2L2 22h20L12 2z"/></svg>
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="text-sm font-bold text-white/90 truncate group-hover:text-[var(--brand)] transition-colors">{res.title}</span>
                            <span className="text-[10px] font-black text-white/30 uppercase tracking-widest">{res.id.slice(0, 8)} • {res.status}</span>
                          </div>
                        </div>
                        <div className="p-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <svg className="w-4 h-4 text-white/40" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth="3" d="M9 5l7 7-7 7"/></svg>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
          
          <div className="flex items-center gap-6">
            <div className="hidden md:flex flex-col items-end">
              <span className="text-[10px] font-black text-[#0d9f7f] uppercase tracking-widest">{user?.email?.split('@')[1] || 'WORKSPACE'}</span>
              <span className="text-xs font-bold text-white/40">Secure Node</span>
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-12 lg:p-16 custom-scrollbar" onClick={() => setIsSearching(false)}>
          {children}
        </div>
      </main>

      <style dangerouslySetInnerHTML={{__html: `
        .custom-scrollbar::-webkit-scrollbar { width: 4px; height: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(13, 159, 127, 0.1); border-radius: 4px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: rgba(13, 159, 127, 0.3); }
      `}} />
    </div>
  );
}
