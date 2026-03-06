'use client';
import React from 'react';
import { Card } from './Card';
import { Button } from './Button';
import { ChevronLeft, ChevronRight, MoreHorizontal } from 'lucide-react';

export interface Column<T> {
    header: string;
    accessorKey: keyof T | ((row: T) => React.ReactNode);
    cell?: (row: T) => React.ReactNode;
    className?: string; // For desktop width/alignment control
}

interface TableProps<T> {
    data: T[];
    columns: Column<T>[];
    keyField: keyof T;
    isLoading?: boolean;
    pagination?: {
        currentPage: number;
        totalPages: number;
        onPageChange: (page: number) => void;
    };
    actions?: (row: T) => React.ReactNode;
    onRowClick?: (row: T) => void;
    emptyMessage?: string;
}

export function Table<T extends Record<string, any>>({
    data,
    columns,
    keyField,
    isLoading = false,
    pagination,
    actions,
    onRowClick,
    emptyMessage = 'No data found'
}: TableProps<T>) {

    if (isLoading) {
        return (
            <div className="w-full space-y-4">
                {[...Array(5)].map((_, i) => (
                    <div key={i} className="h-16 w-full animate-pulse bg-[var(--bg-tertiary)] rounded-lg" />
                ))}
            </div>
        );
    }

    if (data.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center py-12 text-[var(--text-secondary)]">
                <div className="bg-[var(--bg-tertiary)] p-4 rounded-full mb-4">
                    <MoreHorizontal size={32} className="opacity-50" />
                </div>
                <p className="body-large font-medium">{emptyMessage}</p>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            {/* DESKTOP VIEW (> 768px) */}
            <div className="hidden md:block overflow-x-auto rounded-xl border border-[var(--border-primary)] bg-[var(--bg-primary)] shadow-sm">
                <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="bg-[var(--bg-secondary)] border-b border-[var(--border-primary)]">
                            {columns.map((col, i) => (
                                <th
                                    key={i}
                                    className={`px-6 py-4 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] ${col.className || ''}`}
                                >
                                    {col.header}
                                </th>
                            ))}
                            {actions && <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] text-right">Actions</th>}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-primary)]">
                        {data.map((row) => (
                            <tr
                                key={String(row[keyField])}
                                onClick={() => onRowClick?.(row)}
                                className={`
                  bg-[var(--bg-primary)] hover:bg-[var(--bg-secondary)] transition-colors duration-150 group
                  ${onRowClick ? 'cursor-pointer' : ''}
                `}
                            >
                                {columns.map((col, i) => {
                                    let content: React.ReactNode;
                                    if (col.cell) {
                                        content = col.cell(row);
                                    } else if (typeof col.accessorKey === 'function') {
                                        content = col.accessorKey(row);
                                    } else {
                                        content = row[col.accessorKey as string];
                                    }

                                    return (
                                        <td key={i} className="px-6 py-4 text-sm text-[var(--text-primary)]">
                                            {content}
                                        </td>
                                    );
                                })}
                                {actions && (
                                    <td className="px-6 py-4 text-right">
                                        <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                            {actions(row)}
                                        </div>
                                    </td>
                                )}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* MOBILE VIEW (< 768px) */}
            <div className="md:hidden space-y-3">
                {data.map((row) => (
                    <Card
                        key={String(row[keyField])}
                        className="flex flex-col gap-3"
                        onClick={() => onRowClick?.(row)}
                    >
                        {columns.map((col, i) => {
                            // Skip first column if it's treated as a header/title for the card (optional logic)
                            // For now, render all

                            let content: React.ReactNode;
                            if (col.cell) {
                                content = col.cell(row);
                            } else if (typeof col.accessorKey === 'function') {
                                content = col.accessorKey(row);
                            } else {
                                content = row[col.accessorKey as string];
                            }

                            return (
                                <div key={i} className="flex justify-between items-start gap-4">
                                    <span className="text-xs font-medium text-[var(--text-secondary)] uppercase mt-1 min-w-[30%]">
                                        {col.header}
                                    </span>
                                    <div className="text-sm font-medium text-[var(--text-primary)] text-right flex-1">
                                        {content}
                                    </div>
                                </div>
                            );
                        })}

                        {actions && (
                            <div className="flex justify-end gap-2 pt-3 mt-1 border-t border-[var(--border-primary)]">
                                {actions(row)}
                            </div>
                        )}
                    </Card>
                ))}
            </div>

            {/* PAGINATION */}
            {pagination && pagination.totalPages > 1 && (
                <div className="flex items-center justify-between pt-4">
                    <p className="text-sm text-[var(--text-secondary)]">
                        Page {pagination.currentPage} of {pagination.totalPages}
                    </p>
                    <div className="flex gap-2">
                        <Button
                            variant="secondary"
                            size="sm"
                            disabled={pagination.currentPage <= 1}
                            onClick={() => pagination.onPageChange(pagination.currentPage - 1)}
                            leftIcon={<ChevronLeft size={16} />}
                            aria-label="Previous Page"
                        />
                        <Button
                            variant="secondary"
                            size="sm"
                            disabled={pagination.currentPage >= pagination.totalPages}
                            onClick={() => pagination.onPageChange(pagination.currentPage + 1)}
                            leftIcon={<ChevronRight size={16} />}
                            aria-label="Next Page"
                        />
                    </div>
                </div>
            )}
        </div>
    );
}
