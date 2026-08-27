'use client';

import { useState, useEffect } from 'react';
import { Search, Rocket, Calendar, CheckSquare, X } from 'lucide-react';

export function CommandPalette() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((open) => !open);
      }
      if (e.key === 'Escape') setOpen(false);
    };

    document.addEventListener('keydown', down);
    return () => document.removeEventListener('keydown', down);
  }, []);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-4 transition-all duration-300">
      <div 
        className="w-full max-w-2xl rounded-2xl overflow-hidden border border-[var(--line)] shadow-2xl relative"
        style={{ background: 'var(--panel)', backdropFilter: 'blur(30px)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent pointer-events-none"></div>
        
        {/* Search Input Area */}
        <div className="flex items-center px-4 py-4 border-b border-[var(--line)] relative z-10">
          <Search size={18} className="text-[var(--muted)] shrink-0" />
          <input 
            type="text" 
            placeholder="Search or type a command... (⌘K to close)" 
            className="flex-1 bg-transparent border-0 outline-none px-4 text-[var(--text)] text-[15px] font-medium placeholder-[var(--muted)]"
            autoFocus
          />
        </div>

        {/* 2-Column Options Area */}
        <div className="flex flex-row relative z-10">
          
          {/* Left Column (Categories) */}
          <div className="w-1/3 border-r border-[var(--line)] p-2 bg-black/20">
            <button className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg hover:bg-[var(--sidebar-item-active)] text-sm text-[var(--text)] transition-colors text-left group">
              <span>Tasks</span>
              <kbd className="text-[10px] bg-[var(--line)] px-1.5 py-0.5 rounded text-[var(--muted)] font-mono group-hover:text-[var(--text)] border border-transparent shadow-sm">⌘T</kbd>
            </button>
            <button className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg hover:bg-[var(--sidebar-item-active)] text-sm text-[var(--text)] transition-colors text-left group">
              <span>Projects</span>
              <kbd className="text-[10px] bg-[var(--line)] px-1.5 py-0.5 rounded text-[var(--muted)] font-mono group-hover:text-[var(--text)] border border-transparent shadow-sm">P</kbd>
            </button>
            <button className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm bg-[var(--sidebar-item-active)] text-white transition-colors text-left group border border-white/5 shadow-sm">
              <span>Views</span>
              <kbd className="text-[10px] bg-white/10 px-1.5 py-0.5 rounded text-white font-mono border border-white/10 shadow-sm">⌥V</kbd>
            </button>
            <button className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg hover:bg-[var(--sidebar-item-active)] text-sm text-[var(--text)] transition-colors text-left group">
              <span>Actions</span>
              <kbd className="text-[10px] bg-[var(--line)] px-1.5 py-0.5 rounded text-[var(--muted)] font-mono group-hover:text-[var(--text)] border border-transparent shadow-sm">⇧K</kbd>
            </button>
            <button className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg hover:bg-[var(--sidebar-item-active)] text-sm text-[var(--text)] transition-colors text-left group">
              <span>People</span>
              <kbd className="text-[10px] bg-[var(--line)] px-1.5 py-0.5 rounded text-[var(--muted)] font-mono group-hover:text-[var(--text)] border border-transparent shadow-sm">+</kbd>
            </button>
          </div>

          {/* Right Column (Actions) */}
          <div className="w-2/3 p-2 bg-transparent overflow-y-auto max-h-[300px]">
            <button className="w-full flex items-center justify-between px-4 py-3 rounded-lg hover:bg-[var(--sidebar-item-hover)] text-sm text-[var(--text)] transition-colors text-left group">
              <span>Navigate to Sprint 24</span>
              <kbd className="hidden group-hover:inline-block text-[10px] bg-[var(--line)] px-1.5 py-0.5 rounded text-[var(--muted)] font-mono border border-transparent shadow-sm">↵</kbd>
            </button>
            <button className="w-full flex items-center justify-between px-4 py-3 rounded-lg hover:bg-[var(--sidebar-item-hover)] bg-[var(--sidebar-item-active)] border border-white/5 shadow-sm text-sm text-white transition-colors text-left group">
              <span>Create new Task</span>
            </button>
            <button className="w-full flex items-center justify-between px-4 py-3 rounded-lg hover:bg-[var(--sidebar-item-hover)] text-sm text-[var(--text)] transition-colors text-left group">
              <span>Go to Project: Internal Tools</span>
            </button>
            <button className="w-full flex items-center justify-between px-4 py-3 rounded-lg hover:bg-[var(--sidebar-item-hover)] text-sm text-[var(--text)] transition-colors text-left group">
              <span>Search Tasks: 'API'</span>
            </button>
            <button className="w-full flex items-center justify-between px-4 py-3 rounded-lg hover:bg-[var(--sidebar-item-hover)] text-sm text-[var(--text)] transition-colors text-left group">
              <span>Switch View: List</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
