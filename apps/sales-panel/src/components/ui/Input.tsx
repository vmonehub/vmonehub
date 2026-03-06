'use client';
import React, { forwardRef } from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
    label?: string;
    error?: string;
    helperText?: string;
    leftIcon?: React.ReactNode;
    rightIcon?: React.ReactNode;
    fullWidth?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
    (
        {
            label,
            error,
            helperText,
            leftIcon,
            rightIcon,
            fullWidth = false,
            className = '',
            ...props
        },
        ref
    ) => {
        const hasError = !!error;

        return (
            <div className={`${fullWidth ? 'w-full' : ''}`}>
                {label && (
                    <label className="block body-small font-medium mb-2 text-[var(--text-primary)]">
                        {label}
                    </label>
                )}

                <div className="relative">
                    {leftIcon && (
                        <div className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)]">
                            {leftIcon}
                        </div>
                    )}

                    <input
                        ref={ref}
                        className={`
              w-full h-11 px-4
              ${leftIcon ? 'pl-10' : ''}
              ${rightIcon ? 'pr-10' : ''}
              rounded-lg
              bg-[var(--input-bg)]
              border ${hasError ? 'border-[var(--danger)]' : 'border-[var(--input-border)]'}
              text-[var(--text-primary)]
              placeholder:text-[var(--text-tertiary)]
              transition-colors duration-200
              focus:outline-none focus:ring-2 
              ${hasError ? 'focus:ring-[var(--danger)]' : 'focus:ring-[var(--input-focus)]'}
              focus:border-transparent
              disabled:opacity-50 disabled:cursor-not-allowed
              ${className}
            `}
                        {...props}
                    />

                    {rightIcon && (
                        <div className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)]">
                            {rightIcon}
                        </div>
                    )}
                </div>

                {(error || helperText) && (
                    <p className={`caption mt-2 ${hasError ? 'text-[var(--danger)]' : 'text-[var(--text-secondary)]'}`}>
                        {error || helperText}
                    </p>
                )}
            </div>
        );
    }
);

Input.displayName = 'Input';

// TextArea Component
interface TextAreaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
    label?: string;
    error?: string;
    helperText?: string;
    fullWidth?: boolean;
}

export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(
    (
        {
            label,
            error,
            helperText,
            fullWidth = false,
            className = '',
            ...props
        },
        ref
    ) => {
        const hasError = !!error;

        return (
            <div className={`${fullWidth ? 'w-full' : ''}`}>
                {label && (
                    <label className="block body-small font-medium mb-2 text-[var(--text-primary)]">
                        {label}
                    </label>
                )}

                <textarea
                    ref={ref}
                    className={`
            w-full px-4 py-3 min-h-[100px]
            rounded-lg
            bg-[var(--input-bg)]
            border ${hasError ? 'border-[var(--danger)]' : 'border-[var(--input-border)]'}
            text-[var(--text-primary)]
            placeholder:text-[var(--text-tertiary)]
            transition-colors duration-200
            focus:outline-none focus:ring-2
            ${hasError ? 'focus:ring-[var(--danger)]' : 'focus:ring-[var(--input-focus)]'}
            focus:border-transparent
            disabled:opacity-50 disabled:cursor-not-allowed
            resize-vertical
            ${className}
          `}
                    {...props}
                />

                {(error || helperText) && (
                    <p className={`caption mt-2 ${hasError ? 'text-[var(--danger)]' : 'text-[var(--text-secondary)]'}`}>
                        {error || helperText}
                    </p>
                )}
            </div>
        );
    }
);

TextArea.displayName = 'TextArea';

// Select Component
interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
    label?: string;
    error?: string;
    helperText?: string;
    fullWidth?: boolean;
    options: Array<{ value: string; label: string }>;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
    (
        {
            label,
            error,
            helperText,
            fullWidth = false,
            options,
            className = '',
            ...props
        },
        ref
    ) => {
        const hasError = !!error;

        return (
            <div className={`${fullWidth ? 'w-full' : ''}`}>
                {label && (
                    <label className="block body-small font-medium mb-2 text-[var(--text-primary)]">
                        {label}
                    </label>
                )}

                <div className="relative">
                    <select
                        ref={ref}
                        className={`
              w-full h-11 px-4 pr-10
              rounded-lg
              bg-[var(--input-bg)]
              border ${hasError ? 'border-[var(--danger)]' : 'border-[var(--input-border)]'}
              text-[var(--text-primary)]
              transition-colors duration-200
              focus:outline-none focus:ring-2
              ${hasError ? 'focus:ring-[var(--danger)]' : 'focus:ring-[var(--input-focus)]'}
              focus:border-transparent
              disabled:opacity-50 disabled:cursor-not-allowed
              appearance-none
              ${className}
            `}
                        {...props}
                    >
                        {options.map((option) => (
                            <option key={option.value} value={option.value}>
                                {option.label}
                            </option>
                        ))}
                    </select>

                    {/* Custom arrow icon */}
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-[var(--text-tertiary)]">
                        <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                            <path d="M5 7.5L10 12.5L15 7.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                    </div>
                </div>

                {(error || helperText) && (
                    <p className={`caption mt-2 ${hasError ? 'text-[var(--danger)]' : 'text-[var(--text-secondary)]'}`}>
                        {error || helperText}
                    </p>
                )}
            </div>
        );
    }
);

Select.displayName = 'Select';
