'use client';
import { useState } from 'react';
import { resolveStateCodeFromStateName } from '@/utils/gstState';

interface AddressData {
    street: string;
    city: string; // Used as District
    state: string;
    stateCode: string;
    pincode: string;
    locality?: string;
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
    const [localities, setLocalities] = useState<string[]>([]);

    const handlePincodeChange = async (code: string) => {
        const cleanCode = code.replace(/\D/g, '').slice(0, 6);
        onChange('pincode', cleanCode);
        setPincodeError('');

        if (cleanCode.length === 6) {
            setLoadingPincode(true);

            try {
                const res = await fetch(`https://api.postalpincode.in/pincode/${cleanCode}`, {
                    cache: 'no-store',
                });
                if (!res.ok) {
                    throw new Error(`Postal API failed (${res.status})`);
                }
                const data = await res.json();

                if (data && data.length > 0 && data[0].Status === 'Success') {
                    const postOffices = data[0].PostOffice;
                    if (postOffices && postOffices.length > 0) {
                        const details = postOffices[0];
                        onChange('state', details.State.toUpperCase());
                        onChange('city', details.District.toUpperCase());
                        const mappedStateCode = resolveStateCodeFromStateName(details.State);
                        if (mappedStateCode) {
                            onChange('stateCode', mappedStateCode);
                        }

                        // Extract unique localities
                        const areas = Array.from(new Set(postOffices.map((po: any) => po.Name))).sort() as string[];
                        setLocalities(areas);

                        // If only one locality, auto-select it
                        if (areas.length === 1) {
                            onChange('locality', areas[0]);
                        } else {
                            onChange('locality', '');
                        }

                        setPincodeError('');
                    }
                } else {
                    setPincodeError('No records found. Please enter manually.');
                    onChange('state', '');
                    onChange('city', '');
                    onChange('stateCode', '');
                    setLocalities([]);
                }
            } catch {
                setPincodeError('Unable to fetch pincode details now. Please enter manually.');
                setLocalities([]);
            } finally {
                setLoadingPincode(false);
            }
        }
    };

    return (
        <div className="space-y-4 p-5 rounded-xl border mt-4 bg-[var(--card-bg)] border-[var(--card-border)] shadow-sm">
            <h3 className="text-xs uppercase font-bold border-b pb-2 text-[var(--text-muted)] border-[var(--card-border)]">
                Address Details
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                {/* Pincode Field - PRIMARY */}
                <div className="space-y-2">
                    <label className="text-sm font-semibold text-[var(--text-secondary)]">Pincode *</label>
                    <div className="relative">
                        <input
                            value={value.pincode}
                            onChange={(e) => handlePincodeChange(e.target.value)}
                            className={`w-full border rounded px-3 py-2.5 outline-none focus:ring-2 transition-all font-mono tracking-widest
                                ${pincodeError ? 'border-red-500 focus:ring-red-500' : 'border-[var(--input-border)] focus:ring-[var(--primary)]'}
                                bg-[var(--input-bg)] text-[var(--text-primary)]`}
                            placeholder="600001"
                            maxLength={6}
                        />
                        {loadingPincode && (
                            <div className="absolute right-3 top-3 h-4 w-4 border-2 border-[var(--primary)] border-t-transparent rounded-full animate-spin"></div>
                        )}
                    </div>
                    {pincodeError && <p className="text-xs text-red-500 mt-1">{pincodeError}</p>}
                </div>

                {/* Locality Field */}
                <div className="space-y-2">
                    <label className="text-sm font-semibold text-[var(--text-secondary)]">Locality *</label>
                    {localities.length > 0 ? (
                        <select
                            value={value.locality || ''}
                            onChange={(e) => onChange('locality', e.target.value)}
                            className="w-full border border-[var(--input-border)] rounded px-3 py-2.5 outline-none focus:ring-2 focus:ring-[var(--primary)] transition-all bg-[var(--input-bg)] text-[var(--text-primary)] font-medium appearance-none"
                        >
                            <option value="">Select Locality</option>
                            {localities.map((loc) => (
                                <option key={loc} value={loc}>{loc}</option>
                            ))}
                        </select>
                    ) : (
                        <input
                            value={value.locality || ''}
                            onChange={(e) => onChange('locality', e.target.value)}
                            className="w-full border border-[var(--input-border)] rounded px-3 py-2.5 outline-none focus:ring-2 focus:ring-[var(--primary)] transition-all bg-[var(--input-bg)] text-[var(--text-primary)] font-medium"
                            placeholder="Locality / Area"
                        />
                    )}
                </div>

                {/* State Field */}
                <div className="space-y-2">
                    <label className="text-sm font-semibold text-[var(--text-secondary)]">State *</label>
                    <input
                        value={value.state}
                        onChange={(e) => onChange('state', e.target.value.toUpperCase())}
                        className="w-full border border-[var(--input-border)] rounded px-3 py-2.5 outline-none focus:ring-2 focus:ring-[var(--primary)] transition-all bg-[var(--input-bg)] text-[var(--text-primary)] font-medium"
                        placeholder="State"
                    />
                </div>

                {/* District/City Field */}
                <div className="space-y-2">
                    <label className="text-sm font-semibold text-[var(--text-secondary)]">District / City *</label>
                    <input
                        value={value.city}
                        onChange={(e) => onChange('city', e.target.value.toUpperCase())}
                        className="w-full border border-[var(--input-border)] rounded px-3 py-2.5 outline-none focus:ring-2 focus:ring-[var(--primary)] transition-all bg-[var(--input-bg)] text-[var(--text-primary)] font-medium"
                        placeholder="District / City"
                    />
                </div>

                {/* Street Address */}
                <div className="space-y-2 md:col-span-2">
                    <label className="text-sm font-semibold text-[var(--text-secondary)]">Street Address *</label>
                    <input
                        value={value.street}
                        onChange={(e) => onChange('street', e.target.value)}
                        className="w-full border border-[var(--input-border)] rounded px-3 py-2.5 outline-none focus:ring-2 focus:ring-[var(--primary)] transition-all bg-[var(--input-bg)] text-[var(--text-primary)]"
                        placeholder="Building No, Street Name, Area"
                    />
                </div>

                {/* GSTIN Field (Optional based on prop) */}
                {showGSTIN && onGSTChange && (
                    <div className="space-y-2 md:col-span-2">
                        <label className="text-sm font-semibold text-[var(--text-secondary)]">GSTIN *</label>
                        <input
                            value={gstin}
                            onChange={(e) => onGSTChange(e.target.value.toUpperCase())}
                            className={`w-full border rounded px-3 py-2.5 outline-none focus:ring-2 transition-all font-mono 
                                        ${gstError ? 'border-red-500 focus:ring-red-500' : 'border-[var(--input-border)] focus:ring-[var(--primary)]'}
                                        bg-[var(--input-bg)] text-[var(--text-primary)]`}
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
