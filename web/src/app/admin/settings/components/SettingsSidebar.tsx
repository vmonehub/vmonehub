import React from 'react';
import { GlassCard } from '@/components/ui/GlassCard';

interface SettingsSidebarProps {
    activeSection: string;
    setActiveSection: (id: string) => void;
    sections: { id: string; label: string; icon?: string }[];
}

export function SettingsSidebar({ activeSection, setActiveSection, sections }: SettingsSidebarProps) {
    return (
        <GlassCard variant="cosmos" className="h-full p-0 overflow-hidden flex flex-col">
            <div className="p-4 border-b border-indigo-500/20 bg-indigo-900/20">
                <h2 className="text-lg font-bold text-white tracking-wide">Settings</h2>
                <p className="text-xs text-slate-400">Platform Control Center</p>
            </div>
            <div className="flex-1 overflow-y-auto py-2">
                {sections.map((section) => (
                    <button
                        key={section.id}
                        onClick={() => setActiveSection(section.id)}
                        className={`w-full text-left px-4 py-3 text-sm font-medium transition-all border-l-2 ${activeSection === section.id
                                ? 'bg-indigo-500/10 border-indigo-400 text-white shadow-[inset_4px_0_0_0_rgba(129,140,248,0.2)]'
                                : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-white/5'
                            }`}
                    >
                        {section.label}
                    </button>
                ))}
            </div>
        </GlassCard>
    );
}
