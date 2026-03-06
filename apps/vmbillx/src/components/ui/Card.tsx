'use client';
import React from 'react';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
    elevated?: boolean;
    padding?: 'none' | 'sm' | 'md' | 'lg';
    hoverable?: boolean;
}

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
    (
        {
            elevated = false,
            padding = 'md',
            hoverable = false,
            children,
            className = '',
            ...props
        },
        ref
    ) => {
        const paddingClasses = {
            none: 'p-0',
            sm: 'p-4',
            md: 'p-5 md:p-6',
            lg: 'p-6 md:p-8'
        };

        const baseClasses = `
      rounded-xl
      transition-all duration-200
      ${paddingClasses[padding]}
      ${className}
    `;

        const styleClasses = elevated
            ? `
          bg-[var(--bg-elevated)]
          shadow-md
          ${hoverable ? 'hover:shadow-lg hover:-translate-y-1 cursor-pointer' : ''}
        `
            : `
          bg-[var(--card-bg)]
          border border-[var(--card-border)]
          ${hoverable ? 'hover:border-[var(--primary)] hover:shadow-sm cursor-pointer hover:bg-[var(--card-hover)]' : ''}
        `;

        return (
            <div
                ref={ref}
                className={`${baseClasses} ${styleClasses}`}
                {...props}
            >
                {children}
            </div>
        );
    }
);

Card.displayName = 'Card';

// Card Header Component
interface CardHeaderProps {
    title: string;
    subtitle?: string;
    action?: React.ReactNode;
    className?: string;
}

export const CardHeader: React.FC<CardHeaderProps> = ({
    title,
    subtitle,
    action,
    className = ''
}) => {
    return (
        <div className={`flex items-start justify-between mb-4 ${className}`}>
            <div>
                <h3 className="heading-3">{title}</h3>
                {subtitle && <p className="body-small mt-1">{subtitle}</p>}
            </div>
            {action && <div>{action}</div>}
        </div>
    );
};

// Card Footer Component
interface CardFooterProps {
    children: React.ReactNode;
    className?: string;
}

export const CardFooter: React.FC<CardFooterProps> = ({
    children,
    className = ''
}) => {
    return (
        <div className={`mt-6 pt-4 border-t border-[var(--border-primary)] ${className}`}>
            {children}
        </div>
    );
};
