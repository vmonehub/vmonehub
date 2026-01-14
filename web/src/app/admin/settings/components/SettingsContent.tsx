import React from 'react';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';

// Types for our JSON-backed settings schema
export type SettingField =
    | { type: 'text' | 'number' | 'email' | 'password' | 'textarea'; key: string; label: string; placeholder?: string; description?: string }
    | { type: 'boolean'; key: string; label: string; description?: string }
    | { type: 'select'; key: string; label: string; options: string[]; description?: string }
    | { type: 'json'; key: string; label: string; description?: string; height?: string };

export interface SectionConfig {
    id: string;
    title: string;
    description: string;
    fields: SettingField[];
}

interface SettingsContentProps {
    config: SectionConfig;
    data: any;
    onSave: (data: any) => void;
}

export function SettingsContent({ config, data, onSave }: SettingsContentProps) {
    return (
        <div className="space-y-6 animate-fade-in">
            <div>
                <h2 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-indigo-400">
                    {config.title}
                </h2>
                <p className="text-slate-400 text-sm mt-1">{config.description}</p>
            </div>

            <GlassCard variant="cosmos" className="space-y-6">
                {config.fields.map((field, idx) => (
                    <div key={field.key} className={idx !== config.fields.length - 1 ? 'border-b border-slate-700/50 pb-6' : ''}>
                        <div className="flex justify-between items-start gap-8">
                            <div className="flex-1">
                                <label className="text-sm font-semibold text-slate-200 block mb-1">
                                    {field.label}
                                </label>
                                {field.description && (
                                    <p className="text-xs text-slate-500 mb-2">{field.description}</p>
                                )}
                            </div>

                            {/* Render Inputs based on type */}
                            <div className="w-1/2">
                                {field.type === 'boolean' && (
                                    <div className="flex justify-end">
                                        <label className="relative inline-flex items-center cursor-pointer">
                                            <input type="checkbox" defaultChecked={data[field.key]} className="sr-only peer" />
                                            <div className="w-11 h-6 bg-slate-700 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-indigo-500 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
                                        </label>
                                    </div>
                                )}

                                {(field.type === 'text' || field.type === 'number' || field.type === 'email') && (
                                    <input
                                        type={field.type}
                                        defaultValue={data[field.key]}
                                        className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-white text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                                        placeholder={field.placeholder}
                                    />
                                )}

                                {field.type === 'select' && (
                                    <select
                                        defaultValue={data[field.key]}
                                        className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-white text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                                    >
                                        {field.options.map(opt => <option key={opt}>{opt}</option>)}
                                    </select>
                                )}

                                {field.type === 'json' && (
                                    <textarea
                                        defaultValue={JSON.stringify(data[field.key], null, 2)}
                                        className={`w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-indigo-300 font-mono text-xs focus:ring-2 focus:ring-indigo-500 outline-none ${field.height || 'h-32'}`}
                                    />
                                )}
                            </div>
                        </div>
                    </div>
                ))}

                <div className="pt-4 flex justify-end gap-3 border-t border-slate-700">
                    <Button variant="cosmos" className="w-auto px-6">Save Changes</Button>
                </div>
            </GlassCard>
        </div>
    );
}
