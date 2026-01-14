import React, { ButtonHTMLAttributes } from 'react';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: 'fresh' | 'cosmos';
    fullWidth?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
    variant = 'fresh',
    fullWidth = false,
    children,
    className = '',
    ...props
}) => {
    const baseClass = variant === 'fresh' ? 'btn-primary-fresh' : 'btn-primary-cosmos';
    const widthClass = fullWidth ? 'w-full' : '';

    return (
        <button
            className={`${baseClass} ${widthClass} ${className} flex items-center justify-center gap-2 active:scale-95 transition-transform`}
            {...props}
        >
            {children}
        </button>
    );
};
