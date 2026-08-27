'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useAdminApp, AdminAppTarget } from '@/context/AdminAppContext';
import { useTheme } from '@/context/ThemeContext';
import { ChevronDown, Globe, LayoutDashboard, CheckSquare, AppWindow } from 'lucide-react';

export const AdminAppSwitcher = () => {
    const { activeApp, setActiveApp, availableProducts } = useAdminApp();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const options = [
        { id: 'GLOBAL', label: 'All Apps / Global', icon: <Globe size={14} /> },
        ...(availableProducts || []).map(prod => ({
            id: prod.code,
            label: prod.label,
            icon: prod.code === 'VMBILLX' ? <LayoutDashboard size={14} /> : 
                  prod.code === 'VMTASKX' ? <CheckSquare size={14} /> : 
                  <AppWindow size={14} />
        }))
    ];

    const currentOption = options.find((o) => o.id === activeApp) || options[0];

    return (
        <div className="relative" ref={dropdownRef}>
            <button
                onClick={() => setIsOpen(!isOpen)}
                className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 transition-all duration-150 ${isDark
                        ? 'border-[var(--header-border-dark)] bg-slate-800/50 text-[var(--header-text-dark)] hover:bg-slate-800'
                        : 'border-[var(--header-border-light)] bg-slate-50 text-[var(--header-text-light)] hover:bg-slate-100'
                    }`}
            >
                <span className="text-[var(--dashboard-accent)]">{currentOption.icon}</span>
                <span className="text-xs font-semibold">{currentOption.label}</span>
                <ChevronDown size={14} className={`transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </button>

            {isOpen && (
                <div
                    className={`absolute right-0 top-full mt-2 w-48 rounded-xl border p-1 shadow-lg z-[100] ${isDark
                            ? 'border-slate-700 bg-slate-800 text-slate-200'
                            : 'border-slate-200 bg-white text-slate-800'
                        }`}
                >
                    {options.map((option) => (
                        <button
                            key={option.id}
                            onClick={() => {
                                setActiveApp(option.id);
                                setIsOpen(false);
                            }}
                            className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors ${activeApp === option.id
                                    ? isDark
                                        ? 'bg-[var(--dashboard-accent)] text-white'
                                        : 'bg-[var(--dashboard-accent)] text-white'
                                    : isDark
                                        ? 'hover:bg-slate-700'
                                        : 'hover:bg-slate-100'
                                }`}
                        >
                            {option.icon}
                            {option.label}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};
