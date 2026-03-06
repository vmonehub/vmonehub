'use client';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { GlassCard } from '@/components/ui/GlassCard';
import { PortalModal } from '@/components/ui/PortalModal';
import { Skeleton, TableSkeleton } from '@/components/common/Skeleton';

interface RemovedExecutive {
    id: string;
    originalId: string;
    name: string;
    email: string;
    phone: string;
    totalEarnings: number;
    pendingPayout: number;
    totalActivations: number;
    totalCommissions: number;
    removedAt: string;
    removedBy: string;
    removalReason: string;
}

export default function RemovedSalesExecutivesPage() {
    const router = useRouter();
    const [executives, setExecutives] = useState<RemovedExecutive[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedExec, setSelectedExec] = useState<RemovedExecutive | null>(null);

    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

    const fetchRemovedExecutives = useCallback(async () => {
        try {
            const res = await fetch(`${API_URL}/sales/executives/removed`);
            const data = await res.json();
            setExecutives(data);
        } catch (error) {
            console.error('Failed to fetch removed executives:', error);
        } finally {
            setLoading(false);
        }
    }, [API_URL]);

    useEffect(() => {
        fetchRemovedExecutives();
    }, [fetchRemovedExecutives]);

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('en-IN', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    };

    if (loading) {
        return (
            <div className="space-y-4">
                <Skeleton className="h-9 w-80" />
                <Skeleton className="h-4 w-96 mb-4" />
                <TableSkeleton rows={6} />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-rose-500 to-orange-500">
                        Removed Sales Executives Archive
                    </h1>
                    <p className="admin-section-subtitle mt-1">Historical records of removed sales team members</p>
                </div>
                <Button
                    variant="cosmos"
                    type="button"
                    onClick={() => router.push('/admin/sales-execs')}
                    className="z-[60]"
                >
                    ← Back to Active
                </Button>
            </div>

            {/* Removed Executives Table */}
            <GlassCard className="border border-[var(--card-border)] overflow-hidden p-0">
                <table className="w-full">
                    <thead className="border-b border-[var(--card-border)]">
                        <tr>
                            <th className="px-6 py-3 text-left text-xs font-semibold uppercase text-[var(--text-muted)]">Name</th>
                            <th className="px-6 py-3 text-left text-xs font-semibold uppercase text-[var(--text-muted)]">Contact</th>
                            <th className="px-6 py-3 text-right text-xs font-semibold uppercase text-[var(--text-muted)]">Earnings</th>
                            <th className="px-6 py-3 text-center text-xs font-semibold uppercase text-[var(--text-muted)]">Stats</th>
                            <th className="px-6 py-3 text-left text-xs font-semibold uppercase text-[var(--text-muted)]">Removed</th>
                            <th className="px-6 py-3 text-center text-xs font-semibold uppercase text-[var(--text-muted)]">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--card-border)]">
                        {executives.map((exec) => (
                            <tr key={exec.id} className="hover:bg-[var(--hover-overlay)] transition-colors">
                                <td className="px-6 py-4">
                                    <div className="font-semibold text-[var(--text-primary)]">{exec.name}</div>
                                </td>
                                <td className="px-6 py-4">
                                    <div className="text-sm text-[var(--text-secondary)]">
                                        <div>📧 {exec.email}</div>
                                        <div>📱 {exec.phone}</div>
                                    </div>
                                </td>
                                <td className="px-6 py-4 text-right">
                                    <div className="font-bold text-emerald-400">
                                        ₹{Number(exec.totalEarnings).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </div>
                                    {exec.pendingPayout > 0 && (
                                        <div className="text-xs text-yellow-400">
                                            Pending: ₹{Number(exec.pendingPayout).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </div>
                                    )}
                                </td>
                                <td className="px-6 py-4">
                                    <div className="flex gap-4 justify-center text-sm">
                                        <div className="text-center">
                                            <div className="font-bold text-[var(--text-primary)]">{exec.totalActivations}</div>
                                            <div className="text-xs text-[var(--text-muted)]">Activations</div>
                                        </div>
                                        <div className="text-center">
                                            <div className="font-bold text-[var(--text-primary)]">
                                                ₹{Number(exec.totalCommissions).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </div>
                                            <div className="text-xs text-[var(--text-muted)]">Commissions</div>
                                        </div>
                                    </div>
                                </td>
                                <td className="px-6 py-4">
                                    <div className="text-sm">
                                        <div className="text-[var(--text-secondary)]">{formatDate(exec.removedAt)}</div>
                                        {exec.removalReason && (
                                            <div className="text-xs text-[var(--text-muted)] mt-1">
                                                Reason: {exec.removalReason}
                                            </div>
                                        )}
                                    </div>
                                </td>
                                <td className="px-6 py-4 text-center">
                                    <Button
                                        variant="cosmos"
                                        onClick={() => setSelectedExec(exec)}
                                        className="text-sm"
                                    >
                                        View Details
                                    </Button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>

                {executives.length === 0 && (
                    <div className="text-center py-12 text-[var(--text-muted)]">
                        No removed sales executives found.
                    </div>
                )}
            </GlassCard>

            {/* Details Modal via Portal */}
            <PortalModal isOpen={!!selectedExec} onClose={() => setSelectedExec(null)}>
                <div className="bg-[var(--card-bg)] border border-[var(--card-border)] rounded-lg p-8 max-w-2xl w-full mx-4 shadow-2xl">
                    <h2 className="text-2xl font-bold text-[var(--text-primary)] mb-6">Executive Details</h2>

                    {selectedExec && (
                        <div className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="text-xs text-[var(--text-muted)]">Name</label>
                                    <div className="text-[var(--text-primary)] font-semibold">{selectedExec.name}</div>
                                </div>
                                <div>
                                    <label className="text-xs text-[var(--text-muted)]">Email</label>
                                    <div className="text-[var(--text-primary)]">{selectedExec.email}</div>
                                </div>
                                <div>
                                    <label className="text-xs text-[var(--text-muted)]">Phone</label>
                                    <div className="text-[var(--text-primary)]">{selectedExec.phone}</div>
                                </div>
                                <div>
                                    <label className="text-xs text-[var(--text-muted)]">Removed Date</label>
                                    <div className="text-[var(--text-primary)]">{formatDate(selectedExec.removedAt)}</div>
                                </div>
                            </div>

                            <div className="border-t border-[var(--card-border)] pt-4">
                                <label className="text-xs text-[var(--text-muted)]">Removal Reason</label>
                                <div className="text-[var(--text-primary)] mt-1">{selectedExec.removalReason || 'No reason provided'}</div>
                            </div>

                            <div className="border-t border-[var(--card-border)] pt-4 grid grid-cols-4 gap-4">
                                <div>
                                    <label className="text-xs text-[var(--text-muted)]">Total Earnings</label>
                                    <div className="text-2xl font-bold text-emerald-400">
                                        ₹{Number(selectedExec.totalEarnings).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </div>
                                </div>
                                <div>
                                    <label className="text-xs text-[var(--text-muted)]">Pending Payout</label>
                                    <div className="text-2xl font-bold text-yellow-400">
                                        ₹{Number(selectedExec.pendingPayout).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </div>
                                </div>
                                <div>
                                    <label className="text-xs text-[var(--text-muted)]">Activations</label>
                                    <div className="text-2xl font-bold text-[var(--text-primary)]">{selectedExec.totalActivations}</div>
                                </div>
                                <div>
                                    <label className="text-xs text-[var(--text-muted)]">Commissions</label>
                                    <div className="text-2xl font-bold text-[var(--text-primary)]">
                                        ₹{Number(selectedExec.totalCommissions).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="mt-6 flex justify-end">
                        <Button variant="cosmos" onClick={() => setSelectedExec(null)}>
                            Close
                        </Button>
                    </div>
                </div>
            </PortalModal>
        </div>
    );
}
