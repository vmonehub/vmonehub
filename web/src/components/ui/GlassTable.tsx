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
}

export function GlassTable<T extends object>({ columns, data, variant = 'fresh' }: GlassTableProps<T>) {
    const isCosmos = variant === 'cosmos';
    const headerClass = isCosmos ? 'text-slate-400 border-slate-700' : 'text-gray-400 border-gray-200';
    const rowBorder = isCosmos ? 'border-slate-800' : 'border-gray-100';
    const rowHover = isCosmos ? 'hover:bg-white/5' : 'hover:bg-gray-50/50';
    const textClass = isCosmos ? 'text-slate-200' : 'text-gray-700';

    return (
        <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
                <thead>
                    <tr className={`text-xs uppercase tracking-wider font-semibold border-b ${headerClass}`}>
                        {columns.map((col, idx) => (
                            <th key={idx} className={`pb-3 px-4 ${col.className || ''}`}>{col.header}</th>
                        ))}
                    </tr>
                </thead>
                <tbody className={`text-sm ${textClass}`}>
                    {data.map((row, rowIdx) => (
                        <tr key={rowIdx} className={`border-b last:border-0 transition-colors ${rowBorder} ${rowHover}`}>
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
