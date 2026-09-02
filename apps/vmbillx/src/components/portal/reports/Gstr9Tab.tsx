'use client';

import React, { useState } from 'react';
import { Landmark, FileText, UploadCloud, CheckCircle2, ShieldCheck, Info, Calendar } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export default function Gstr9Tab({ reportData, loading }: { reportData: any, loading: boolean }) {
    const currentYear = new Date().getMonth() >= 3 ? new Date().getFullYear() : new Date().getFullYear() - 1;
    const defaultFY = `${currentYear}-${currentYear + 1}`;
    
    const [year, setYear] = useState(defaultFY);

    const exportToJson = () => {
        if (!reportData) return;
        
        const exportData = {
            gstin: "YOUR_GSTIN",
            fp: year.replace('-', ''),
            outward_supplies: {
                b2b: reportData.outwardSupplies?.b2b,
                b2c: reportData.outwardSupplies?.b2c,
                exp: reportData.outwardSupplies?.exports,
                total_taxable: reportData.outwardSupplies?.totalTurnover,
                total_tax: reportData.outwardSupplies?.totalTax
            },
            itc_availed: {
                cgst: reportData.itcClaimed?.cgst,
                sgst: reportData.itcClaimed?.sgst,
                igst: reportData.itcClaimed?.igst,
                total: reportData.itcClaimed?.total
            }
        };

        const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `GSTR9_${year}_Export.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const fmt = (val: number) => `₹${Number(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    if (!reportData && !loading) {
        return (
            <div className="rounded-lg border border-gray-200 bg-white p-12 text-center">
                <h3 className="text-sm font-semibold text-gray-900 mb-1">No GSTR-9 Data Available</h3>
                <p className="text-[12px] text-gray-500">Selected fiscal year has no consolidated annual records.</p>
            </div>
        );
    }

    if (loading || !reportData) {
        return (
            <div className="flex min-h-[360px] items-center justify-center">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-gray-200 border-t-blue-600" />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Annual Header */}
            <div className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-md bg-teal-50 text-teal-600">
                        <Landmark size={18} />
                    </div>
                    <div>
                        <h2 className="text-sm font-semibold text-gray-900">GSTR-9 Annual Return Builder</h2>
                        <p className="text-[12px] text-gray-500">Consolidated fiscal year summaries for outward supplies and input tax credit</p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1 bg-white border border-gray-200 rounded-md h-9 px-2.5 shadow-sm text-[12px] text-gray-700">
                        <Calendar size={14} className="text-gray-400 mr-1" />
                        <select 
                            value={year} 
                            onChange={(e) => setYear(e.target.value)}
                            className="bg-transparent border-none text-[12px] font-medium outline-none cursor-pointer text-gray-800"
                        >
                            <option value="2025-2026">FY 2025-2026</option>
                            <option value="2024-2025">FY 2024-2025</option>
                            <option value="2023-2024">FY 2023-2024</option>
                        </select>
                    </div>
                    <Button 
                        onClick={exportToJson}
                        variant="fresh"
                        size="sm"
                        className="h-9 !bg-blue-600 text-white hover:!bg-blue-700 shadow-sm"
                        leftIcon={<UploadCloud size={14} />}
                    >
                        Export Annual JSON
                    </Button>
                </div>
            </div>

            {/* KPI Grid */}
            <section aria-label="GSTR-9 Metrics" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="flex min-h-[110px] flex-col justify-between rounded-lg border border-gray-200 bg-white p-4">
                    <span className="text-[13px] font-medium text-gray-600">Gross Turnover</span>
                    <p className="text-[22px] font-semibold leading-6 tabular-nums text-gray-900 font-sans">{fmt(reportData.outwardSupplies?.totalTurnover)}</p>
                    <p className="text-[12px] text-gray-500">B2B + B2C Revenue</p>
                </div>
                <div className="flex min-h-[110px] flex-col justify-between rounded-lg border border-gray-200 bg-white p-4">
                    <span className="text-[13px] font-medium text-gray-600">Annual ITC Claimed</span>
                    <p className="text-[22px] font-semibold leading-6 tabular-nums text-green-700 font-sans">{fmt(reportData.itcClaimed?.total)}</p>
                    <p className="text-[12px] text-gray-500">Eligible Input Credits</p>
                </div>
                <div className="flex min-h-[110px] flex-col justify-between rounded-lg border border-gray-200 bg-white p-4">
                    <span className="text-[13px] font-medium text-gray-600">Total Tax Liability</span>
                    <p className="text-[22px] font-semibold leading-6 tabular-nums text-gray-900 font-sans">{fmt(reportData.liability?.totalPayable)}</p>
                    <p className="text-[12px] text-gray-500">Gross Output Tax</p>
                </div>
                <div className="flex min-h-[110px] flex-col justify-between rounded-lg border border-gray-200 bg-white p-4">
                    <span className="text-[13px] font-medium text-gray-600">Net Cash Payable</span>
                    <p className="text-[22px] font-semibold leading-6 tabular-nums text-amber-700 font-sans">{fmt(reportData.liability?.netCashPayable)}</p>
                    <p className="text-[12px] text-gray-500">Adjusted for ITC</p>
                </div>
            </section>

            <div className="grid lg:grid-cols-2 gap-6">
                {/* Outward Supplies Breakdown */}
                <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
                    <div className="p-4 border-b border-gray-100 bg-gray-50/50">
                        <h3 className="text-sm font-semibold text-gray-900">Outward Supplies (Part II)</h3>
                    </div>
                    <div className="p-4 divide-y divide-gray-100 text-[13px]">
                        {[
                            { label: "B2B Supplies (Table 4B)", val: reportData.outwardSupplies?.b2b },
                            { label: "B2C Supplies (Table 4A)", val: reportData.outwardSupplies?.b2c },
                            { label: "Zero Rated / Exports (Table 4C)", val: reportData.outwardSupplies?.exports }
                        ].map((row, i) => (
                            <div key={i} className="flex justify-between py-2.5">
                                <span className="text-gray-600">{row.label}</span>
                                <span className="font-semibold text-gray-900 tabular-nums">{fmt(row.val)}</span>
                            </div>
                        ))}
                        <div className="flex justify-between pt-3 font-semibold text-teal-800">
                            <span>Annual Taxable Turnover</span>
                            <span className="text-[15px] tabular-nums">{fmt(reportData.outwardSupplies?.totalTurnover)}</span>
                        </div>
                    </div>
                </div>

                {/* ITC Breakdown */}
                <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
                    <div className="p-4 border-b border-gray-100 bg-gray-50/50">
                        <h3 className="text-sm font-semibold text-gray-900">ITC Availed (Part III)</h3>
                    </div>
                    <div className="p-4 divide-y divide-gray-100 text-[13px]">
                        {[
                            { label: "Central Tax (CGST)", val: reportData.itcClaimed?.cgst },
                            { label: "State Tax (SGST)", val: reportData.itcClaimed?.sgst },
                            { label: "Integrated Tax (IGST)", val: reportData.itcClaimed?.igst }
                        ].map((row, i) => (
                            <div key={i} className="flex justify-between py-2.5">
                                <span className="text-gray-600">{row.label}</span>
                                <span className="font-semibold text-gray-900 tabular-nums">{fmt(row.val)}</span>
                            </div>
                        ))}
                        <div className="flex justify-between pt-3 font-semibold text-green-800">
                            <span>Total Annual ITC Claimed</span>
                            <span className="text-[15px] tabular-nums">{fmt(reportData.itcClaimed?.total)}</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Compliance Info */}
            <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 text-[12px] text-gray-600 flex items-start gap-3">
                <Info size={16} className="text-teal-600 mt-0.5 shrink-0" />
                <p>
                    Businesses with annual turnover exceeding ₹2 Crores are required to file GSTR-9. Verify all outward supplies and tax credit balances against GSTR-1 and GSTR-3B filings before uploading to the GST portal.
                </p>
            </div>
        </div>
    );
}
