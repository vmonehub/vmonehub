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
    const cardClass = variant === 'fresh' ? 'glass-card-fresh' : 'glass-card-cosmos';

    return (
        <div className={`${cardClass} ${className} p-6`} {...props}>
            {children}
        </div>
    );
};
