'use client';
import React from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'fresh' | 'cosmos' | 'outline';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: ButtonVariant;
    size?: ButtonSize;
    fullWidth?: boolean;
    loading?: boolean;
    leftIcon?: React.ReactNode;
    rightIcon?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
    (
        {
            variant = 'primary',
            size = 'md',
            fullWidth = false,
            loading = false,
            leftIcon,
            rightIcon,
            children,
            className = '',
            disabled,
            ...props
        },
        ref
    ) => {
        const sizeClasses = {
            sm: 'h-9 px-3 text-sm',
            md: 'h-11 px-5 text-base',
            lg: 'h-12 px-6 text-base'
        };

        const baseClasses = `
      inline-flex items-center justify-center gap-2
      font-medium rounded-lg
      transition-all duration-200
      focus:outline-none focus:ring-2 focus:ring-offset-2
      disabled:opacity-70 disabled:cursor-not-allowed
      active:scale-98
      ${sizeClasses[size]}
      ${fullWidth ? 'w-full' : ''}
    `;

        const variantClasses = {
            primary: `
        bg-[var(--primary)] text-white
        hover:bg-[var(--primary-hover)]
        focus:ring-[var(--primary)]
        shadow-sm hover:shadow-md
      `,
            secondary: `
        border-2 border-[var(--primary)] text-[var(--primary)]
        bg-transparent
        hover:bg-[var(--primary)] hover:text-white
        focus:ring-[var(--primary)]
      `,
            ghost: `
        text-[var(--text-primary)]
        hover:bg-[var(--hover-overlay)]
        focus:ring-[var(--border-focus)]
      `,
            danger: `
        bg-[var(--danger)] text-white
        hover:bg-[var(--danger-hover)]
        focus:ring-[var(--danger)]
        shadow-sm hover:shadow-md
      `,
            fresh: `
        bg-[var(--primary)] text-white
        hover:bg-[var(--primary-hover)]
        focus:ring-[var(--primary)]
        shadow-sm hover:shadow
      `,
            cosmos: `
        bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] text-white
        hover:opacity-90
        focus:ring-[var(--primary)]
        shadow-md hover:shadow-lg border-0
      `,
            outline: `
        bg-white text-gray-700
        border border-gray-200
        hover:bg-gray-50
        focus:ring-gray-200
        shadow-sm
      `
        };

        return (
            <button
                ref={ref}
                className={`${baseClasses} ${variantClasses[variant]} ${className}`}
                disabled={disabled || loading}
                {...props}
            >
                {loading && (
                    <svg
                        className="animate-spin h-4 w-4"
                        xmlns="http://www.w3.org/2000/svg"
                        fill="none"
                        viewBox="0 0 24 24"
                    >
                        <circle
                            className="opacity-25"
                            cx="12"
                            cy="12"
                            r="10"
                            stroke="currentColor"
                            strokeWidth="4"
                        />
                        <path
                            className="opacity-75"
                            fill="currentColor"
                            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        />
                    </svg>
                )}
                {!loading && leftIcon && <span>{leftIcon}</span>}
                <span>{children}</span>
                {!loading && rightIcon && <span>{rightIcon}</span>}
            </button>
        );
    }
);

Button.displayName = 'Button';
