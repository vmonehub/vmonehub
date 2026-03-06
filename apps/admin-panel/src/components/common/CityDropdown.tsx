'use client';
import { useEffect, useState } from 'react';

interface City {
    id: string;
    name: string;
    regionType: string;
}

interface CityDropdownProps {
    stateCode: string; // GST code of selected state
    value: string;
    onChange: (city: string, regionType?: string) => void;
    className?: string;
    required?: boolean;
}

export function CityDropdown({ stateCode, value, onChange, className = '', required = false }: CityDropdownProps) {
    const [cities, setCities] = useState<City[]>([]);
    const [loading, setLoading] = useState(false);

    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

    useEffect(() => {
        if (!stateCode) {
            setCities([]);
            return;
        }

        setLoading(true);
        const token = localStorage.getItem('token');
        const headers: HeadersInit = token ? { 'Authorization': `Bearer ${token}` } : {};

        fetch(`${API_URL}/sales-public/cities/${stateCode}`, { headers })
            .then(res => res.json())
            .then((data: { cities: City[] }) => {
                setCities(data.cities || []);
                setLoading(false);
            })
            .catch(err => {
                console.error('Failed to fetch cities:', err);
                setCities([]);
                setLoading(false);
            });
    }, [stateCode]);

    const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const selectedCityName = e.target.value;
        const selectedCity = cities.find(c => c.name === selectedCityName);
        onChange(selectedCityName, selectedCity?.regionType);
    };

    if (!stateCode) {
        return (
            <select
                disabled
                className={`w-full border rounded px-3 py-2.5 ${className}`}
                style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-muted)' }}
            >
                <option>Select state first</option>
            </select>
        );
    }

    if (loading) {
        return (
            <select
                disabled
                className={`w-full border rounded px-3 py-2.5 ${className}`}
                style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-muted)' }}
            >
                <option>Loading cities...</option>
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
            <option value="">Select City</option>
            {cities.map(city => (
                <option key={city.id} value={city.name}>
                    {city.name}
                </option>
            ))}
        </select>
    );
}
