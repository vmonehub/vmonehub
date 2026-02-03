import React from 'react';

interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
    variant?: 'fresh' | 'cosmos';
    children: React.ReactNode;
}

export const GlassCard: React.FC<GlassCardProps> = ({
    variant = 'fresh',
    children,
    className = '',
    ...props
}) => {
    return (
        <div
            className={`backdrop-blur-lg rounded-xl shadow-lg p-4 md:p-5 lg:p-6 transition-all duration-300 ${className}`}
            style={{
                background: 'var(--card-bg)',
                borderWidth: '1px',
                borderStyle: 'solid',
                borderColor: 'var(--card-border)',
            }}
            {...props}
        >
            {children}
        </div>
    );
};
