import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

interface ComboboxProps {
    options: { value: string | number; label: string; searchTexts?: string[] }[];
    value: string | number | undefined;
    onChange: (value: string) => void;
    placeholder?: string;
    className?: string;
    displayValue?: boolean; // If true, shows value instead of label when selected
    allowCustom?: boolean; // If true, allows adding a custom item
}

export const Combobox: React.FC<ComboboxProps> = ({ options, value, onChange, placeholder = 'Select...', className, displayValue = false, allowCustom = false }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [search, setSearch] = useState('');
    const [dropdownPos, setDropdownPos] = useState<{ top: number; left: number; width: number } | null>(null);
    const wrapperRef = useRef<HTMLDivElement>(null);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const optionsListRef = useRef<HTMLDivElement>(null);

    const searchText = search.trim().toLowerCase();
    let filteredOptions = options.filter(opt => {
        const label = String(opt.label ?? '').toLowerCase();
        const optionValue = String(opt.value ?? '').toLowerCase();
        const extras = (opt.searchTexts || []).map(s => String(s || '').toLowerCase());
        
        return label.includes(searchText) || 
               optionValue.includes(searchText) ||
               extras.some(s => s.includes(searchText));
    });

    if (allowCustom && search.trim()) {
        const isExactMatch = options.some(opt => String(opt.label ?? '').toLowerCase() === searchText);
        if (!isExactMatch) {
            filteredOptions.push({
                value: `CUSTOM::${search.trim()}`,
                label: `+ Add "${search.trim()}" as manual item`,
            });
        }
    }

    const selectedOption = options.find(opt => String(opt.value) === String(value ?? ''));

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            const target = event.target as Node;
            const clickedInsideTrigger = wrapperRef.current?.contains(target);
            const clickedInsideDropdown = dropdownRef.current?.contains(target);
            if (!clickedInsideTrigger && !clickedInsideDropdown) {
                setIsOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    useEffect(() => {
        const updatePosition = () => {
            if (!wrapperRef.current) return;
            const rect = wrapperRef.current.getBoundingClientRect();
            setDropdownPos({
                top: rect.bottom + 4,
                left: rect.left,
                width: rect.width
            });
        };

        if (isOpen) {
            updatePosition();
            window.addEventListener('resize', updatePosition);
            window.addEventListener('scroll', updatePosition, true);
            return () => {
                window.removeEventListener('resize', updatePosition);
                window.removeEventListener('scroll', updatePosition, true);
            };
        }
    }, [isOpen]);

    return (
        <div className={`relative ${className} ${isOpen ? 'z-[2500]' : ''}`} ref={wrapperRef}>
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
            {isOpen && dropdownPos && createPortal((
                <div
                    ref={dropdownRef}
                    className="fixed z-[100000] border rounded-lg shadow-2xl overflow-hidden backdrop-blur-md"
                    style={{
                        top: dropdownPos.top,
                        left: dropdownPos.left,
                        width: dropdownPos.width,
                        backgroundColor: 'var(--card-bg)',
                        borderColor: 'var(--glass-border)',
                        maxHeight: '300px'
                    }}
                    onWheelCapture={(e) => e.stopPropagation()}
                    onTouchMove={(e) => e.stopPropagation()}
                >
                    {/* Search Input */}
                    <div
                        className="p-2 md:p-2 sticky top-0 border-b z-10"
                        style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--glass-border)' }}
                        onWheel={(e) => {
                            if (optionsListRef.current) {
                                optionsListRef.current.scrollTop += e.deltaY;
                            }
                            e.preventDefault();
                            e.stopPropagation();
                        }}
                    >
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
                                        onChange(String(filteredOptions[0].value));
                                        setIsOpen(false);
                                        setSearch('');
                                    }
                                }
                            }}
                        />
                    </div>

                    {/* Options List - Scrollable */}
                    <div
                        ref={optionsListRef}
                        className="overflow-y-auto overscroll-contain"
                        style={{ maxHeight: '240px', WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
                        onWheel={(e) => {
                            const list = e.currentTarget;
                            list.scrollTop += e.deltaY;
                            e.preventDefault();
                            e.stopPropagation();
                        }}
                    >
                        {filteredOptions.length === 0 ? (
                            <div className="p-4 text-sm text-center" style={{ color: 'var(--text-muted)' }}>No results found</div>
                        ) : (
                            filteredOptions.map(opt => (
                                <div
                                    key={String(opt.value)}
                                    className={`px-4 md:px-3 py-3 md:py-2 text-sm cursor-pointer truncate transition-colors tap-target ${String(value ?? '') === String(opt.value) ? 'font-medium' : ''}`}
                                    style={{
                                        backgroundColor: String(value ?? '') === String(opt.value) ? 'var(--primary-light)' : 'transparent',
                                        color: String(value ?? '') === String(opt.value) ? 'var(--primary)' : 'var(--text-primary)'
                                    }}
                                    onMouseEnter={(e) => {
                                        if (String(value ?? '') !== String(opt.value)) e.currentTarget.style.backgroundColor = 'var(--hover-overlay)';
                                    }}
                                    onMouseLeave={(e) => {
                                        if (String(value ?? '') !== String(opt.value)) e.currentTarget.style.backgroundColor = 'transparent';
                                    }}
                                    title={opt.label}
                                    onClick={() => {
                                        onChange(String(opt.value));
                                        setIsOpen(false);
                                        setSearch('');
                                    }}
                                >
                                    {opt.label}
                                </div>
                            ))
                        )}
                    </div>
                </div>
            ), document.body)}
        </div>
    );
};
