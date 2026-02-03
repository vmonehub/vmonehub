import React from 'react';

export interface Column<T> {
    header: string;
    accessorKey?: keyof T;
    render?: (row: T) => React.ReactNode;
    className?: string;
}

interface GlassTableProps<T> {
    columns: Column<T>[];
    data: T[];
    variant?: 'fresh' | 'cosmos';
    responsive?: boolean; // Enable mobile card view
}

export function GlassTable<T extends object>({ columns, data, variant = 'fresh', responsive = false }: GlassTableProps<T>) {
    const isCosmos = variant === 'cosmos';
    const headerClass = isCosmos ? 'border-slate-700' : 'border-gray-200';
    const rowBorder = isCosmos ? 'border-slate-800' : 'border-gray-100';
    const rowHover = isCosmos ? 'hover:bg-white/5' : 'hover:bg-gray-50/50';

    if (responsive) {
        return (
            <>
                {/* Mobile Card View */}
                <div className="block md:hidden space-y-3">
                    {data.map((row, rowIdx) => (
                        <div
                            key={rowIdx}
                            className={`p-4 rounded-lg border ${rowBorder} ${rowHover} transition-colors`}
                            style={{
                                borderColor: 'var(--card-border)',
                                backgroundColor: 'var(--card-bg)'
                            }}
                        >
                            {columns.map((col, colIdx) => {
                                // Skip empty header columns (like checkboxes)
                                if (!col.header) {
                                    return (
                                        <div key={colIdx} className="mb-2">
                                            {col.render ? col.render(row) : (col.accessorKey !== undefined ? String(row[col.accessorKey]) : '')}
                                        </div>
                                    );
                                }
                                return (
                                    <div key={colIdx} className="flex justify-between items-center py-2 border-b last:border-0" style={{ borderColor: 'var(--card-border)' }}>
                                        <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                                            {col.header}
                                        </span>
                                        <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                                            {col.render ? col.render(row) : (col.accessorKey !== undefined ? String(row[col.accessorKey]) : '')}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    ))}
                </div>

                {/* Desktop Table View */}
                <div className="hidden md:block overflow-x-auto rounded-lg">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className={`text-xs uppercase tracking-wider font-semibold border-b ${headerClass}`} style={{ color: 'var(--text-muted)' }}>
                                {columns.map((col, idx) => (
                                    <th key={idx} className={`pb-3 px-4 ${col.className || ''}`}>{col.header}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className={`text-sm`} style={{ color: 'var(--text-secondary)' }}>
                            {data.map((row, rowIdx) => (
                                <tr key={rowIdx} className={`border-b last:border-0 transition-colors ${rowBorder} ${rowHover}`} style={{ borderColor: 'var(--card-border)' }}>
                                    {columns.map((col, colIdx) => (
                                        <td key={colIdx} className={`py-4 px-4 ${col.className || ''}`}>
                                            {col.render ? col.render(row) : (col.accessorKey !== undefined ? String(row[col.accessorKey]) : '')}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </>
        );
    }

    // Default table view with horizontal scroll
    return (
        <div className="overflow-x-auto rounded-lg">
            <table className="w-full text-left border-collapse min-w-[640px]">
                <thead>
                    <tr className={`text-xs uppercase tracking-wider font-semibold border-b ${headerClass}`} style={{ color: 'var(--text-muted)' }}>
                        {columns.map((col, idx) => (
                            <th key={idx} className={`pb-3 px-4 ${col.className || ''}`}>{col.header}</th>
                        ))}
                    </tr>
                </thead>
                <tbody className={`text-sm`} style={{ color: 'var(--text-secondary)' }}>
                    {data.map((row, rowIdx) => (
                        <tr key={rowIdx} className={`border-b last:border-0 transition-colors ${rowBorder} ${rowHover}`} style={{ borderColor: 'var(--card-border)' }}>
                            {columns.map((col, colIdx) => (
                                <td key={colIdx} className={`py-4 px-4 ${col.className || ''}`}>
                                    {col.render ? col.render(row) : (col.accessorKey !== undefined ? String(row[col.accessorKey]) : '')}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
