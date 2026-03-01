import React from 'react';

interface EmptyStateProps {
    title?: string;
    message?: string;
    image?: string;
    action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
    title = "No Records Found",
    message = "There are no entries to display.",
    image = "/assets/empty.svg",
    action
}) => {
    return (
        <div className="empty-state">
            <img src={image} alt={title} className="empty-image" />
            <h3>{title}</h3>
            <p>{message}</p>
            {action && <div className="mt-4">{action}</div>}
        </div>
    );
};

export default EmptyState;
