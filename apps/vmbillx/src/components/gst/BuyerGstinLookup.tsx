'use client';

import React, { useState } from 'react';
import { Search, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { extractStateCodeFromGstin, getStateLabelFromCode } from '@/utils/gstState';

interface BuyerGstinLookupProps {
    value: string;
    onChange: (data: { gstin: string, stateCode: string, pos: string, name?: string }) => void;
}

export default function BuyerGstinLookup({ value, onChange }: BuyerGstinLookupProps) {
    const [isSearching, setIsSearching] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleLookup = async (gstin: string) => {
        if (gstin.length !== 15) return;
        
        setIsSearching(true);
        setError(null);
        try {
            // In a real app, this would call an external API or our own local cache
            // For now, we auto-extract the state code and simulate success
            const stateCode = extractStateCodeFromGstin(gstin);
            const pos = stateCode ? getStateLabelFromCode(stateCode) : "";
            
            setTimeout(() => {
                onChange({ gstin, stateCode: stateCode || "", pos });
                setIsSearching(false);
            }, 800);
        } catch (e) {
            setError("Invalid GSTIN or Lookup Failed");
            setIsSearching(false);
        }
    };

    return (
        <div className="relative group">
            <input
                type="text"
                placeholder="27AAAAA0000A1Z5"
                value={value}
                onChange={(e) => {
                    const val = e.target.value.toUpperCase();
                    handleLookup(val);
                }}
                className={`w-full h-14 pl-12 pr-12 bg-background border-2 rounded-2xl font-mono tracking-widest font-black transition-all outline-none ${
                    value.length === 15 
                    ? 'border-emerald-500/50 focus:border-emerald-500' 
                    : 'border-border focus:border-primary'
                }`}
            />
            
            <div className="absolute left-4 top-1/2 -translate-y-1/2 text-muted">
                {isSearching ? <Loader2 size={20} className="animate-spin text-primary" /> : <Search size={20} />}
            </div>

            <div className="absolute right-4 top-1/2 -translate-y-1/2">
                {value.length === 15 && !isSearching && <CheckCircle2 size={22} className="text-emerald-500" />}
                {error && <AlertCircle size={22} className="text-rose-500" />}
            </div>

            {value.length > 0 && value.length < 15 && !isSearching && (
                 <div className="absolute top-full left-1 mt-2 text-caption font-bold text-amber-500 uppercase tracking-widest animate-pulse">
                     Waiting for 15 characters...
                 </div>
            )}
        </div>
    );
}
