'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { PortalModal } from '@/components/ui/PortalModal';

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

    useEffect(() => {
        fetchRemovedExecutives();
    }, []);

    const fetchRemovedExecutives = async () => {
        try {
            const res = await fetch(`${API_URL}/sales/executives/removed`);
            const data = await res.json();
            setExecutives(data);
        } catch (error) {
            console.error('Failed to fetch removed executives:', error);
        } finally {
            setLoading(false);
        }
    };

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('en-IN', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    };

    if (loading) {
        return (
            <div className="flex justify-center items-center h-64">
                <div className="text-slate-400">Loading...</div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-red-400 to-orange-400">
                        Removed Sales Executives Archive
                    </h1>
                    <p className="text-slate-400 mt-1">Historical records of removed sales team members</p>
                </div>
                <Button
                    variant="cosmos"
                    type="button"
                    onClick={() => router.push('/admin/sales-execs')}
                    className="bg-slate-700 hover:bg-slate-600 z-[60]"
                >
                    ← Back to Active
                </Button>
            </div>

            {/* Removed Executives Table */}
            <div className="bg-slate-800 border border-slate-700 rounded-lg overflow-hidden">
                <table className="w-full">
                    <thead className="bg-slate-900/50 border-b border-slate-700">
                        <tr>
                            <th className="px-6 py-3 text-left text-xs font-semibold text-slate-400 uppercase">Name</th>
                            <th className="px-6 py-3 text-left text-xs font-semibold text-slate-400 uppercase">Contact</th>
                            <th className="px-6 py-3 text-right text-xs font-semibold text-slate-400 uppercase">Earnings</th>
                            <th className="px-6 py-3 text-center text-xs font-semibold text-slate-400 uppercase">Stats</th>
                            <th className="px-6 py-3 text-left text-xs font-semibold text-slate-400 uppercase">Removed</th>
                            <th className="px-6 py-3 text-center text-xs font-semibold text-slate-400 uppercase">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-700">
                        {executives.map((exec) => (
                            <tr key={exec.id} className="hover:bg-slate-700/30 transition-colors">
                                <td className="px-6 py-4">
                                    <div className="font-semibold text-white">{exec.name}</div>
                                </td>
                                <td className="px-6 py-4">
                                    <div className="text-sm text-slate-400">
                                        <div>📧 {exec.email}</div>
                                        <div>📱 {exec.phone}</div>
                                    </div>
                                </td>
                                <td className="px-6 py-4 text-right">
                                    <div className="font-bold text-emerald-400">
                                        ₹{Number(exec.totalEarnings).toLocaleString()}
                                    </div>
                                    {exec.pendingPayout > 0 && (
                                        <div className="text-xs text-yellow-400">
                                            Pending: ₹{Number(exec.pendingPayout).toLocaleString()}
                                        </div>
                                    )}
                                </td>
                                <td className="px-6 py-4">
                                    <div className="flex gap-4 justify-center text-sm">
                                        <div className="text-center">
                                            <div className="font-bold text-white">{exec.totalActivations}</div>
                                            <div className="text-xs text-slate-500">Activations</div>
                                        </div>
                                        <div className="text-center">
                                            <div className="font-bold text-white">
                                                ₹{Number(exec.totalCommissions).toLocaleString()}
                                            </div>
                                            <div className="text-xs text-slate-500">Commissions</div>
                                        </div>
                                    </div>
                                </td>
                                <td className="px-6 py-4">
                                    <div className="text-sm">
                                        <div className="text-slate-300">{formatDate(exec.removedAt)}</div>
                                        {exec.removalReason && (
                                            <div className="text-xs text-slate-500 mt-1">
                                                Reason: {exec.removalReason}
                                            </div>
                                        )}
                                    </div>
                                </td>
                                <td className="px-6 py-4 text-center">
                                    <Button
                                        variant="cosmos"
                                        onClick={() => setSelectedExec(exec)}
                                        className="text-sm bg-slate-700 hover:bg-slate-600"
                                    >
                                        View Details
                                    </Button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>

                {executives.length === 0 && (
                    <div className="text-center py-12 text-slate-500">
                        No removed sales executives found.
                    </div>
                )}
            </div>

            {/* Details Modal via Portal */}
            <PortalModal isOpen={!!selectedExec} onClose={() => setSelectedExec(null)}>
                <div className="bg-slate-800 border border-slate-700 rounded-lg p-8 max-w-2xl w-full mx-4 shadow-2xl">
                    <h2 className="text-2xl font-bold text-white mb-6">Executive Details</h2>

                    {selectedExec && (
                        <div className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="text-xs text-slate-500">Name</label>
                                    <div className="text-white font-semibold">{selectedExec.name}</div>
                                </div>
                                <div>
                                    <label className="text-xs text-slate-500">Email</label>
                                    <div className="text-white">{selectedExec.email}</div>
                                </div>
                                <div>
                                    <label className="text-xs text-slate-500">Phone</label>
                                    <div className="text-white">{selectedExec.phone}</div>
                                </div>
                                <div>
                                    <label className="text-xs text-slate-500">Removed Date</label>
                                    <div className="text-white">{formatDate(selectedExec.removedAt)}</div>
                                </div>
                            </div>

                            <div className="border-t border-slate-700 pt-4">
                                <label className="text-xs text-slate-500">Removal Reason</label>
                                <div className="text-white mt-1">{selectedExec.removalReason || 'No reason provided'}</div>
                            </div>

                            <div className="border-t border-slate-700 pt-4 grid grid-cols-4 gap-4">
                                <div>
                                    <label className="text-xs text-slate-500">Total Earnings</label>
                                    <div className="text-2xl font-bold text-emerald-400">
                                        ₹{Number(selectedExec.totalEarnings).toLocaleString()}
                                    </div>
                                </div>
                                <div>
                                    <label className="text-xs text-slate-500">Pending Payout</label>
                                    <div className="text-2xl font-bold text-yellow-400">
                                        ₹{Number(selectedExec.pendingPayout).toLocaleString()}
                                    </div>
                                </div>
                                <div>
                                    <label className="text-xs text-slate-500">Activations</label>
                                    <div className="text-2xl font-bold text-white">{selectedExec.totalActivations}</div>
                                </div>
                                <div>
                                    <label className="text-xs text-slate-500">Commissions</label>
                                    <div className="text-2xl font-bold text-white">
                                        ₹{Number(selectedExec.totalCommissions).toLocaleString()}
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
