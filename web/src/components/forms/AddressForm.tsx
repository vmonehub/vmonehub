'use client';
import { useState } from 'react';

interface AddressData {
    street: string;
    city: string; // Used as District
    state: string;
    stateCode: string;
    pincode: string;
    region?: 'RURAL' | 'SEMI_URBAN' | 'URBAN';
}

interface AddressFormProps {
    value: AddressData;
    onChange: (field: keyof AddressData, value: any) => void;
    showGSTIN?: boolean;
    gstin?: string;
    onGSTChange?: (value: string) => void;
    gstError?: string;
}

export default function AddressForm({ value, onChange, showGSTIN, gstin, onGSTChange, gstError }: AddressFormProps) {
    const [loadingPincode, setLoadingPincode] = useState(false);
    const [pincodeError, setPincodeError] = useState('');

    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

    const handlePincodeChange = async (code: string) => {
        onChange('pincode', code);
        setPincodeError('');

        if (code.length === 6) {
            setLoadingPincode(true);
            try {
                const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
                const headers: any = {};
                if (token) headers['Authorization'] = `Bearer ${token}`

                const res = await fetch(`${API_URL}/master/pincode/${code}`, { headers });

                if (res.ok) {
                    const data = await res.json();
                    if (data) {
                        onChange('state', data.stateName);
                        onChange('city', data.district);

                        // Use backend provided GST State Code
                        if (data.gstStateCode) {
                            onChange('stateCode', data.gstStateCode);
                        } else {
                            // Fallback if backend hasn't populated code for this state yet
                            // console.warn('No GST State Code found for', data.stateName);
                        }

                    } else {
                        setPincodeError('Pincode not found. Please enter manually.');
                    }
                } else {
                    // Swallow 401 if public, or handle specific errors
                    if (res.status === 404) setPincodeError('Pincode not found');
                    else setPincodeError('Unable to fetch pincode details');
                }
            } catch (err) {
                console.error(err);
                setPincodeError('Error fetching pincode');
            } finally {
                setLoadingPincode(false);
            }
        }
    };

    return (
        <div className="space-y-4 p-5 rounded-xl border mt-4 bg-slate-50/50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800">
            <h3 className="text-xs uppercase font-bold border-b pb-2 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-800">
                Address Details
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                {/* Pincode Field - PRIMARY */}
                <div className="space-y-2">
                    <label className="text-sm font-semibold text-slate-600 dark:text-slate-300">Pincode *</label>
                    <div className="relative">
                        <input
                            value={value.pincode}
                            onChange={(e) => handlePincodeChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
                            className={`w-full border rounded px-3 py-2.5 outline-none focus:ring-2 transition-all font-mono tracking-widest
                                ${pincodeError ? 'border-red-500 focus:ring-red-500' : 'border-slate-300 dark:border-slate-700 focus:ring-emerald-500'}
                                bg-white dark:bg-slate-800 text-slate-900 dark:text-white`}
                            placeholder="600001"
                            maxLength={6}
                        />
                        {loadingPincode && (
                            <div className="absolute right-3 top-3 h-4 w-4 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
                        )}
                    </div>
                    {pincodeError && <p className="text-xs text-red-500 mt-1">{pincodeError}</p>}
                </div>

                {/* State Field - Read Only */}
                <div className="space-y-2">
                    <label className="text-sm font-semibold text-slate-600 dark:text-slate-300">State *</label>
                    <input
                        value={value.state}
                        readOnly
                        className="w-full border border-slate-200 dark:border-slate-700 rounded px-3 py-2.5 bg-slate-100 dark:bg-slate-900/50 text-slate-700 dark:text-slate-400 cursor-not-allowed font-medium"
                        placeholder="Auto-filled via Pincode"
                    />
                </div>

                {/* District/City Field - Read Only */}
                <div className="space-y-2">
                    <label className="text-sm font-semibold text-slate-600 dark:text-slate-300">District / City *</label>
                    <input
                        value={value.city}
                        readOnly
                        className="w-full border border-slate-200 dark:border-slate-700 rounded px-3 py-2.5 bg-slate-100 dark:bg-slate-900/50 text-slate-700 dark:text-slate-400 cursor-not-allowed font-medium"
                        placeholder="Auto-filled via Pincode"
                    />
                </div>

                {/* Street Address */}
                <div className="space-y-2 md:col-span-2">
                    <label className="text-sm font-semibold text-slate-600 dark:text-slate-300">Street Address *</label>
                    <input
                        value={value.street}
                        onChange={(e) => onChange('street', e.target.value)}
                        className="w-full border border-slate-300 dark:border-slate-700 rounded px-3 py-2.5 outline-none focus:ring-2 focus:ring-emerald-500 transition-all bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                        placeholder="Building No, Street Name, Area"
                    />
                </div>

                {/* GSTIN Field (Optional based on prop) */}
                {showGSTIN && onGSTChange && (
                    <div className="space-y-2 md:col-span-2">
                        <label className="text-sm font-semibold text-slate-600 dark:text-slate-300">GSTIN *</label>
                        <input
                            value={gstin}
                            onChange={(e) => onGSTChange(e.target.value.toUpperCase())}
                            className={`w-full border rounded px-3 py-2.5 outline-none focus:ring-2 transition-all font-mono 
                                        ${gstError ? 'border-red-500 focus:ring-red-500' : 'border-slate-300 dark:border-slate-700 focus:ring-emerald-500'}
                                        bg-white dark:bg-slate-800 text-slate-900 dark:text-white`}
                            maxLength={15}
                            placeholder="33AAAAA0000A1Z5"
                        />
                        {gstError && <p className="text-red-500 text-xs font-bold mt-1 uppercase">{gstError}</p>}
                    </div>
                )}
            </div>
        </div>
    );
}
