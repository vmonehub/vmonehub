import React from 'react';
import { GlassCard } from '@/components/ui/GlassCard';

interface SettingsSidebarProps {
    activeSection: string;
    setActiveSection: (id: string) => void;
    sections: { id: string; label: string; icon?: string }[];
}

export function SettingsSidebar({ activeSection, setActiveSection, sections }: SettingsSidebarProps) {
    return (
        <GlassCard variant="cosmos" className="h-full p-0 overflow-hidden flex flex-col border border-[var(--card-border)]">
            <div className="p-4 border-b" style={{ borderColor: 'var(--sidebar-border)', backgroundColor: 'var(--sidebar-link-active)' }}>
                <h2 className="text-lg font-bold tracking-wide" style={{ color: 'var(--text-primary)' }}>Settings</h2>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Platform Control Center</p>
            </div>
            <div className="flex-1 overflow-y-auto py-2">
                {sections.map((section) => (
                    <button
                        key={section.id}
                        onClick={() => setActiveSection(section.id)}
                        className={`w-full text-left px-4 py-3 text-sm font-medium transition-all border-l-2 hover:bg-[var(--sidebar-link-hover)]`}
                        style={{
                            backgroundColor: activeSection === section.id ? 'var(--sidebar-link-active)' : 'transparent',
                            borderColor: activeSection === section.id ? 'var(--primary)' : 'transparent',
                            color: activeSection === section.id ? 'var(--primary)' : 'var(--text-secondary)',
                        }}
                    >
                        {section.label}
                    </button>
                ))}
            </div>
        </GlassCard>
    );
}
