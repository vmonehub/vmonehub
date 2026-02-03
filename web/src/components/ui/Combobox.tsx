import React, { useState, useEffect, useRef } from 'react';

interface ComboboxProps {
    options: { value: string; label: string }[];
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    className?: string;
    displayValue?: boolean; // If true, shows value instead of label when selected
}

export const Combobox: React.FC<ComboboxProps> = ({ options, value, onChange, placeholder = 'Select...', className, displayValue = false }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [search, setSearch] = useState('');
    const wrapperRef = useRef<HTMLDivElement>(null);

    const filteredOptions = options.filter(opt =>
        opt.label.toLowerCase().includes(search.toLowerCase()) ||
        opt.value.toLowerCase().includes(search.toLowerCase())
    );

    const selectedOption = options.find(opt => opt.value === value);

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    return (
        <div className={`relative ${className}`} ref={wrapperRef}>
            {/* Trigger Button - Larger tap target on mobile */}
            <div
                className="w-full px-3 md:px-3 py-2.5 md:py-2 border rounded cursor-pointer flex justify-between items-center transition-colors tap-target"
                style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)' }}
                onClick={() => setIsOpen(!isOpen)}
            >
                <span className={`truncate text-sm md:text-base ${!selectedOption ? 'text-[var(--text-muted)]' : 'text-[var(--text-primary)]'}`}>
                    {selectedOption
                        ? (displayValue ? selectedOption.value : selectedOption.label)
                        : placeholder}
                </span>
                <span
                    className={`text-xs opacity-50 shrink-0 ml-2 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                    style={{ color: 'var(--text-primary)' }}
                >
                    ▼
                </span>
            </div>

            {/* Dropdown - Full width on mobile, better positioning */}
            {isOpen && (
                <div
                    className="absolute z-50 w-full mt-1 border rounded-lg shadow-xl max-h-[60vh] md:max-h-60 overflow-auto backdrop-blur-md"
                    style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--glass-border)' }}
                >
                    {/* Search Input */}
                    <div className="p-2 md:p-2 sticky top-0 border-b" style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--glass-border)' }}>
                        <input
                            autoFocus
                            className="w-full px-3 py-2 md:px-2 md:py-1 text-sm border rounded outline-none focus:ring-2 focus:ring-emerald-500"
                            style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-primary)' }}
                            placeholder="Search..."
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            onKeyDown={e => {
                                if (e.key === 'Enter') {
                                    e.preventDefault();
                                    if (filteredOptions.length > 0) {
                                        onChange(filteredOptions[0].value);
                                        setIsOpen(false);
                                        setSearch('');
                                    }
                                }
                            }}
                        />
                    </div>

                    {/* Options List */}
                    {filteredOptions.length === 0 ? (
                        <div className="p-4 text-sm text-center" style={{ color: 'var(--text-muted)' }}>No results found</div>
                    ) : (
                        filteredOptions.map(opt => (
                            <div
                                key={opt.value}
                                className={`px-4 md:px-3 py-3 md:py-2 text-sm cursor-pointer truncate transition-colors tap-target ${value === opt.value ? 'font-medium' : ''}`}
                                style={{
                                    backgroundColor: value === opt.value ? 'var(--primary-light)' : 'transparent',
                                    color: value === opt.value ? 'var(--primary)' : 'var(--text-primary)'
                                }}
                                onMouseEnter={(e) => {
                                    if (value !== opt.value) e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.05)';
                                }}
                                onMouseLeave={(e) => {
                                    if (value !== opt.value) e.currentTarget.style.backgroundColor = 'transparent';
                                }}
                                title={opt.label}
                                onClick={() => {
                                    onChange(opt.value);
                                    setIsOpen(false);
                                    setSearch('');
                                }}
                            >
                                {opt.label}
                            </div>
                        ))
                    )}
                </div>
            )}
        </div>
    );
};
