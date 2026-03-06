'use client';

import React from 'react';

type SkeletonProps = {
    className?: string;
};

export function Skeleton({ className = '' }: SkeletonProps) {
    return (
        <div
            className={`animate-pulse rounded-md ${className}`}
            style={{ backgroundColor: 'var(--hover-overlay)' }}
        />
    );
}

type CardGridSkeletonProps = {
    cards?: number;
};

export function CardGridSkeleton({ cards = 4 }: CardGridSkeletonProps) {
    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
            {Array.from({ length: cards }).map((_, idx) => (
                <div
                    key={idx}
                    className="rounded-xl border p-4 md:p-5"
                    style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}
                >
                    <Skeleton className="h-3 w-1/3 mb-3" />
                    <Skeleton className="h-8 w-2/3 mb-3" />
                    <Skeleton className="h-3 w-1/2" />
                </div>
            ))}
        </div>
    );
}

type TableSkeletonProps = {
    rows?: number;
};

export function TableSkeleton({ rows = 6 }: TableSkeletonProps) {
    return (
        <div className="space-y-3">
            {Array.from({ length: rows }).map((_, idx) => (
                <Skeleton key={idx} className="h-12 w-full" />
            ))}
        </div>
    );
}

