'use client';

import { useState } from 'react';
import { Package, FileText, CheckCircle2, Clock, Play, Download } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function SharedLinkPage() {
  // In a real implementation this data would be fetched via token validation `loadSharedProject(linkId)`
  const [activeTab, setActiveTab] = useState<'deliverables' | 'reports'>('deliverables');

  return (
    <div className="space-y-6 animate-in slide-in-from-bottom-4 duration-500 fade-in">
      {/* Project Overview Header */}
      <div className="border border-[var(--line)] rounded-2xl bg-[var(--panel)] p-6 shadow-sm overflow-hidden relative">
        <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-[var(--brand)]/10 to-transparent blur-3xl -z-10 rounded-full translate-x-1/2 -translate-y-1/2"></div>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="px-2.5 py-1 rounded-md bg-[var(--todo)] text-[var(--muted)] text-xs font-semibold uppercase tracking-widest">Client Portal</span>
              <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500/10 text-emerald-600 text-xs font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span> Active Project
              </span>
            </div>
            <h2 className="text-2xl font-bold text-[var(--text)] tracking-tight">Q3 Security Audit Dashboard</h2>
            <p className="text-[var(--sidebar-text-muted)] mt-1.5 text-sm max-w-xl">
              Access final testing reports, security scan summaries, and sign off on completion milestones.
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-[var(--muted)] uppercase tracking-wider font-semibold mb-1">Overall Progress</p>
            <div className="flex items-end gap-2 justify-end mb-2">
              <span className="text-3xl font-bold text-[var(--text)] leading-none">85</span>
              <span className="text-lg text-[var(--muted)] leading-none mb-0.5">%</span>
            </div>
            <div className="w-48 h-2 bg-[var(--bg)] rounded-full overflow-hidden border border-[var(--line)]">
              <div className="h-full bg-gradient-to-r from-[var(--brand)] to-[var(--brand-strong)] rounded-full" style={{ width: '85%' }}></div>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-[var(--line)]">
        <button
          onClick={() => setActiveTab('deliverables')}
          className={cn(
            "pb-3 px-1 text-sm font-medium border-b-2 transition-colors mr-8",
            activeTab === 'deliverables' ? "border-[var(--brand)] text-[var(--text)]" : "border-transparent text-[var(--sidebar-text-muted)] hover:text-[var(--text)]"
          )}
        >
          Approved Deliverables
        </button>
        <button
          onClick={() => setActiveTab('reports')}
          className={cn(
            "pb-3 px-1 text-sm font-medium border-b-2 transition-colors",
            activeTab === 'reports' ? "border-[var(--brand)] text-[var(--text)]" : "border-transparent text-[var(--sidebar-text-muted)] hover:text-[var(--text)]"
          )}
        >
          Status Reports
        </button>
      </div>

      {/* Content */}
      {activeTab === 'deliverables' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Card Mock */}
          {[1, 2, 3].map((i) => (
            <div key={i} className="group border border-[var(--line)] rounded-xl bg-[var(--panel)] hover:bg-[var(--panel-soft)] transition-all overflow-hidden flex flex-col">
              <div className="p-5 flex-1 border-b border-[var(--line)] group-hover:border-transparent transition-colors">
                <div className="w-10 h-10 rounded-lg bg-[var(--bg)] border border-[var(--line)] flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                  <FileText size={20} className="text-[var(--brand)]" />
                </div>
                <h4 className="font-semibold text-sm mb-1">Architecture Outline v{i}.0</h4>
                <p className="text-xs text-[var(--sidebar-text-muted)] line-clamp-2">The complete structural breakdown of the new VmTaskX system components.</p>
              </div>
              <div className="flex bg-[var(--panel)]">
                <button className="flex-1 flex items-center justify-center gap-2 py-3 text-xs font-semibold text-[var(--text)] hover:bg-[var(--bg)] transition-colors">
                  <Play size={14} /> Preview
                </button>
                <div className="w-px bg-[var(--line)]"></div>
                <button className="flex-1 flex items-center justify-center gap-2 py-3 text-xs font-semibold text-[var(--text)] hover:bg-[var(--bg)] transition-colors">
                  <Download size={14} /> Download
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'reports' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-center gap-4 p-4 border border-[var(--line)] rounded-xl bg-[var(--panel)]">
            <div className="shrink-0 p-3 bg-[var(--done)]/20 text-[#166534] dark:text-[#10b981] rounded-full">
              <CheckCircle2 size={24} />
            </div>
            <div className="flex-1">
              <h4 className="font-semibold text-sm">Phase 1 Complete: Backend Architecture</h4>
              <p className="text-xs text-[var(--sidebar-text-muted)] mt-1">All schema models deployed to staging environment.</p>
            </div>
            <span className="text-xs text-[var(--muted)] font-mono whitespace-nowrap">Oct 24, 2026</span>
          </div>
          <div className="flex flex-col sm:flex-row items-center gap-4 p-4 border border-[var(--line)] rounded-xl bg-[var(--panel)]">
            <div className="shrink-0 p-3 bg-[var(--in-progress)] text-blue-600 rounded-full">
              <Clock size={24} />
            </div>
            <div className="flex-1">
              <h4 className="font-semibold text-sm">Phase 2 In Progress: Internal Testing</h4>
              <p className="text-xs text-[var(--sidebar-text-muted)] mt-1">Pending QA sign-off before client review.</p>
            </div>
            <span className="text-xs text-[var(--muted)] font-mono whitespace-nowrap">Current</span>
          </div>
        </div>
      )}
    </div>
  );
}
