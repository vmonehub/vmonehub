'use client';
import { useEffect, useState } from 'react';

interface IndianState {
    id: string;
    name: string;
    code: string;
    gstCode: string;
}

interface StateDropdownProps {
    value: string; // GST code
    onChange: (stateCode: string, stateName: string) => void;
    className?: string;
    required?: boolean;
}

export function StateDropdown({ value, onChange, className = '', required = false }: StateDropdownProps) {
    const [states, setStates] = useState<IndianState[]>([]);
    const [loading, setLoading] = useState(true);

    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

    useEffect(() => {
        const token = localStorage.getItem('token');
        const headers: HeadersInit = token ? { 'Authorization': `Bearer ${token}` } : {};

        fetch(`${API_URL}/sales-public/states`, { headers })
            .then(res => res.json())
            .then(data => {
                // Ensure data is an array
                if (Array.isArray(data)) {
                    setStates(data);
                } else {
                    console.error('Expected array of states, got:', data);
                    setStates([]);
                }
                setLoading(false);
            })
            .catch(err => {
                console.error('Failed to fetch states:', err);
                setStates([]);
                setLoading(false);
            });
    }, []);

    const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const selectedCode = e.target.value;
        const selectedState = states.find(s => s.gstCode === selectedCode);
        if (selectedState) {
            onChange(selectedCode, selectedState.name);
        }
    };

    if (loading) {
        return (
            <select
                disabled
                className={`w-full border rounded px-3 py-2.5 ${className}`}
                style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-muted)' }}
            >
                <option>Loading states...</option>
            </select>
        );
    }

    if (states.length === 0) {
        return (
            <select
                disabled
                className={`w-full border rounded px-3 py-2.5 ${className}`}
                style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-muted)' }}
            >
                <option>No states available</option>
            </select>
        );
    }

    return (
        <select
            value={value}
            onChange={handleChange}
            required={required}
            className={`w-full border rounded px-3 py-2.5 focus:ring-2 focus:ring-emerald-500 outline-none transition-all ${className}`}
            style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-primary)' }}
        >
            <option value="">Select State</option>
            {states.map(state => (
                <option key={state.gstCode} value={state.gstCode}>
                    {state.name} ({state.gstCode})
                </option>
            ))}
        </select>
    );
}
