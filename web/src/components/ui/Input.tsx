import React, { InputHTMLAttributes } from 'react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
    label?: string;
    variant?: 'fresh' | 'cosmos';
}

export const Input: React.FC<InputProps> = ({
    label,
    variant = 'fresh',
    className = '',
    ...props
}) => {
    const inputClass = variant === 'fresh' ? 'input-fresh' : 'input-cosmos';
    const labelClass = variant === 'cosmos' ? 'text-slate-300' : 'text-gray-600';

    return (
        <div className="flex flex-col gap-1 w-full">
            {label && <span className={`text-sm font-medium ${labelClass}`}>{label}</span>}
            <input
                className={`${inputClass} ${className}`}
                {...props}
            />
        </div>
    );
};
