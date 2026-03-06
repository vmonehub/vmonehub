import React from 'react';
import { FolderSearch } from 'lucide-react';

interface EmptyStateProps {
    title?: string;
    message?: string;
    image?: string;
    icon?: React.ReactNode;
    action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
    title = "No Records Found",
    message = "There are no entries to display.",
    image,
    icon,
    action
}) => {
    return (
        <div className="flex flex-col items-center justify-center p-8 text-center animate-fade-in">
            {icon ? (
                <div className="mb-4 text-[var(--text-muted)] opacity-70 bg-[var(--bg-secondary)] p-5 rounded-full border border-[var(--card-border)] shadow-sm">
                    {icon}
                </div>
            ) : image && image !== '/assets/empty.svg' ? (
                <img src={image} alt={title} className="w-32 h-32 mb-4 object-contain opacity-80" />
            ) : (
                <div className="mb-4 text-[var(--text-muted)] opacity-70 bg-[var(--bg-secondary)] p-5 rounded-full border border-[var(--card-border)] shadow-sm">
                    <FolderSearch size={56} strokeWidth={1.2} />
                </div>
            )}
            <h3 className="text-lg font-bold text-[var(--text-primary)]">{title}</h3>
            <p className="text-sm mt-2 text-[var(--text-muted)] max-w-sm">{message}</p>
            {action && <div className="mt-6 w-full max-w-sm mx-auto">{action}</div>}
        </div>
    );
};

export default EmptyState;
