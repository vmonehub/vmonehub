'use client';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

export default function SalesExecutiveDetailsPage() {
    const params = useParams();
    const router = useRouter();
    const id = params.id as string;
    const [executive, setExecutive] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

    useEffect(() => {
        if (id) fetchDetails();
    }, [id]);

    const fetchDetails = async () => {
        try {
            const res = await fetch(`${API_URL}/sales/${id}/dashboard`);
            if (res.ok) {
                const data = await res.json();
                setExecutive(data);
            } else {
                alert("Failed to fetch details");
            }
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    if (loading) return <div className="text-white p-8">Loading...</div>;
    if (!executive) return <div className="text-white p-8">Executive not found</div>;

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h1 className="text-2xl font-bold text-white">{executive.name}</h1>
                <Button variant="cosmos" onClick={() => router.back()}>Back</Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <GlassCard variant="cosmos">
                    <h3 className="text-slate-400 text-sm uppercase">Total Earnings</h3>
                    <p className="text-3xl font-bold text-emerald-400">₹ {Number(executive.totalEarnings).toLocaleString()}</p>
                </GlassCard>
                <GlassCard variant="cosmos">
                    <h3 className="text-slate-400 text-sm uppercase">Pending Payout</h3>
                    <p className="text-3xl font-bold text-amber-400">₹ {Number(executive.pendingPayout).toLocaleString()}</p>
                    <button className="text-xs text-indigo-400 mt-2 hover:text-indigo-300">Request Payout</button>
                </GlassCard>
                <GlassCard variant="cosmos">
                    <h3 className="text-slate-400 text-sm uppercase">Status</h3>
                    <p className="text-xl font-bold text-white">{executive.status}</p>
                </GlassCard>
            </div>

            <h2 className="text-xl font-bold text-white mt-8 mb-4">Commission History</h2>
            <div className="bg-slate-900/50 rounded-lg overflow-hidden border border-slate-800">
                <table className="w-full text-sm text-left text-slate-400">
                    <thead className="bg-slate-900 text-slate-200 uppercase text-xs">
                        <tr>
                            <th className="px-6 py-3">Date</th>
                            <th className="px-6 py-3">Description</th>
                            <th className="px-6 py-3">Amount</th>
                            <th className="px-6 py-3">Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        {executive.commissions?.length > 0 ? executive.commissions.map((c: any) => (
                            <tr key={c.id} className="border-b border-slate-800 hover:bg-slate-800/50">
                                <td className="px-6 py-4">{new Date(c.createdAt).toLocaleDateString()}</td>
                                <td className="px-6 py-4">{c.description || '-'}</td>
                                <td className="px-6 py-4 font-bold text-emerald-400">+ ₹{c.amount}</td>
                                <td className="px-6 py-4">
                                    <span className={`px-2 py-1 rounded text-xs ${c.status === 'APPROVED' ? 'bg-emerald-900/30 text-emerald-400' : 'bg-amber-900/30 text-amber-400'}`}>
                                        {c.status}
                                    </span>
                                </td>
                            </tr>
                        )) : (
                            <tr>
                                <td colSpan={4} className="px-6 py-8 text-center italic">No commissions yet</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
