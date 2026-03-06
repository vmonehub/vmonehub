import React from 'react';

type SalesStatus = 'ACTIVE' | 'INACTIVE' | 'REMOVED';

interface SalesStatusBadgeProps {
    status: SalesStatus;
}

const SalesStatusBadge: React.FC<SalesStatusBadgeProps> = ({ status }) => {
    const config = {
        ACTIVE: {
            color: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
            icon: '●',
            label: 'Active'
        },
        INACTIVE: {
            color: 'bg-red-500/20 text-red-400 border-red-500/30',
            icon: '●',
            label: 'Inactive'
        },
        REMOVED: {
            color: 'bg-red-600/20 text-red-500 border-red-600/30',
            icon: '✕',
            label: 'Removed'
        }
    };

    const { color, icon, label } = config[status];

    return (
        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium border ${color}`}>
            <span className="text-xs">{icon}</span>
            {label}
        </span>
    );
};

export default SalesStatusBadge;
