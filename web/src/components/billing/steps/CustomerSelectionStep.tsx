'use client';
import React, { useState } from 'react';
import { Customer } from '../types';
import { Button } from '@/components/ui/Button';
import { GlassCard } from '@/components/ui/GlassCard';
import { useCustomers } from '@/context/CustomerContext';
import { ArrowRight, Search, User, Check, RotateCcw, ClipboardList } from 'lucide-react';
import { INDIAN_STATES, getStateFromCode } from '@/data/states';

interface CustomerSelectionStepProps {
    customer: Customer;
    onCustomerChange: (customer: Customer) => void;
    onNext: () => void;
}

export function CustomerSelectionStep({
    customer,
    onCustomerChange,
    onNext
}: CustomerSelectionStepProps) {

    const { customers: existingCustomers, loading } = useCustomers();
    const [searchQuery, setSearchQuery] = useState('');
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [isConfirmed, setIsConfirmed] = useState(false);

    console.log('CustomerSelectionStep Rendering', { existingCustomers, loading });

    const safeCustomers = Array.isArray(existingCustomers) ? existingCustomers : [];

    const filteredCustomers = safeCustomers.filter(c => {
        if (!c) return false;
        try {
            const nameMatch = c.name?.toLowerCase().includes(searchQuery.toLowerCase());
            const phoneMatch = c.phone?.includes(searchQuery);
            const gstMatch = c.gstin?.toLowerCase().includes(searchQuery.toLowerCase());
            return nameMatch || phoneMatch || gstMatch;
        } catch (e) {
            console.error('Error filtering customer:', c, e);
            return false;
        }
    });

    const handleSelectCustomer = (selected: any) => {
        onCustomerChange({
            ...selected,
            billingAddress: selected.billing || selected.billingAddress || '',
            shippingAddress: selected.delivery || selected.shippingAddress || '',
            isWalkin: false,
            sameAsBilling: !selected.delivery || selected.delivery === selected.billing,
            transportMode: selected.transportMode || 'Road',
            placeOfSupply: selected.placeOfSupply || '33 - Tamil Nadu'
        });
        setIsConfirmed(false);
    };

    const handleWalkinSelect = () => {
        onCustomerChange({
            name: 'Walk-in Customer',
            isWalkin: true,
            phone: '',
            billingAddress: 'Fast Counter Sale',
            sameAsBilling: true,
            transportMode: 'Road',
            placeOfSupply: '33 - Tamil Nadu'
        });
        setIsConfirmed(false);
    };

    const handleAddNew = () => {
        onCustomerChange({
            name: '',
            isWalkin: false,
            sameAsBilling: true,
            transportMode: 'Road',
            placeOfSupply: '33 - Tamil Nadu'
        });
        setIsConfirmed(false);
    };

    const handleFieldChange = (field: keyof Customer, value: any) => {
        const updates: Partial<Customer> = { [field]: value };

        // Auto-populate Place of Supply from GSTIN
        if (field === 'gstin' && typeof value === 'string' && value.length >= 2) {
            const stateCode = value.substring(0, 2);
            const matchedState = getStateFromCode(stateCode);
            if (matchedState) {
                updates.placeOfSupply = matchedState;
            }
        }

        onCustomerChange({ ...customer, ...updates });
        if (errors[field]) {
            setErrors(prev => {
                const newErrs = { ...prev };
                delete newErrs[field];
                return newErrs;
            });
        }
    };

    const handleNext = () => {
        const newErrors: Record<string, string> = {};

        if (!customer.name) newErrors.name = 'Required';
        if (customer.isWalkin && !customer.phone) newErrors.phone = 'Required for walk-in';
        if (!customer.isWalkin && !customer.billingAddress) newErrors.billingAddress = 'Required';

        if (!isConfirmed) {
            alert('Please confirm that the details are verified.');
            return;
        }

        if (Object.keys(newErrors).length > 0) {
            setErrors(newErrors);
            return;
        }

        onNext();
    };

    const states = INDIAN_STATES;

    return (
        <div className="flex flex-col h-full bg-[var(--bg-primary)]">
            {/* Main Content Area */}
            <div className="flex flex-1 overflow-hidden min-h-[600px]">
                {/* Left Sidebar - Selection */}
                <div className="w-80 border-r border-[var(--card-border)] bg-[var(--bg-secondary)] flex flex-col">
                    <div className="p-6">
                        <h2 className="text-xl font-bold text-[var(--text-primary)] mb-1">Select Customer</h2>
                        <p className="text-xs text-[var(--text-secondary)] mb-6">Pick a client to verify billing details.</p>

                        <div className="relative mb-6">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]">🔍</span>
                            <input
                                type="text"
                                placeholder="Search by name or GSTIN..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full pl-9 pr-3 py-2.5 rounded-xl text-sm outline-none border border-[var(--card-border)] bg-[var(--input-bg)] text-[var(--text-primary)] transition-all focus:ring-2 focus:ring-[var(--primary)]"
                            />
                        </div>

                        <h3 className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest mb-4">Recent & Favorites</h3>

                        <div className="space-y-3 overflow-y-auto max-h-[calc(100vh-350px)] pr-2 custom-scrollbar">
                            {/* Walk-in Option */}
                            <button
                                onClick={handleWalkinSelect}
                                className={`w-full text-left p-4 rounded-xl border transition-all duration-200 group relative ${customer.isWalkin
                                    ? 'bg-[var(--card-bg)] border-[var(--primary)] shadow-md'
                                    : 'border-[var(--card-border)] hover:bg-[var(--hover-overlay)]'}`}
                            >
                                <div className="flex items-center gap-3">
                                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center text-xl ${customer.isWalkin ? 'bg-[var(--primary)] text-white' : 'bg-[var(--bg-secondary)] text-[var(--text-muted)]'}`}>
                                        <User size={20} />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-bold text-[var(--text-primary)] truncate">Walk-in Customer</p>
                                        <p className="text-[10px] text-[var(--text-secondary)]">Fast counter sale</p>
                                    </div>
                                    {customer.isWalkin && <span className="text-[var(--primary)]">✓</span>}
                                </div>
                            </button>

                            {/* Loading State */}
                            {loading && (
                                <div className="p-8 flex items-center justify-center">
                                    <div className="w-6 h-6 border-2 border-[var(--primary)] border-t-transparent rounded-full animate-spin"></div>
                                </div>
                            )}

                            {/* Existing Customers */}
                            {filteredCustomers.map((c) => (
                                <button
                                    key={c.id || Math.random()}
                                    onClick={() => handleSelectCustomer(c)}
                                    className={`w-full text-left p-4 rounded-xl border transition-all duration-200 group relative ${customer.id === c.id && !customer.isWalkin
                                        ? 'bg-[var(--card-bg)] border-[var(--primary)] shadow-md'
                                        : 'border-[var(--card-border)] hover:bg-[var(--hover-overlay)]'}`}
                                >
                                    <div className="flex items-center gap-3">
                                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center text-sm font-bold ${customer.id === c.id && !customer.isWalkin ? 'bg-[var(--primary)] text-white' : 'bg-emerald-100/20 text-emerald-500'}`}>
                                            {(c.name || '?').substring(0, 2).toUpperCase()}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center justify-between">
                                                <p className="text-sm font-bold text-[var(--text-primary)] truncate">{c.name || 'Unknown'}</p>
                                                {customer.id === c.id && !customer.isWalkin && <span className="text-[var(--primary)]">✓</span>}
                                            </div>
                                            <p className="text-[10px] text-[var(--text-secondary)] truncate">
                                                {c.gstin ? `GSTIN: ${c.gstin}` : c.phone || 'No Contact'}
                                            </p>
                                            <div className="mt-1 flex gap-1">
                                                <span className="text-[8px] px-1.5 py-0.5 rounded-full font-bold uppercase tracking-tighter bg-emerald-100/20 text-emerald-500">
                                                    {c.registrationType === 'Regular Taxpayer' ? 'REGULAR' : 'UNREG'}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                </button>
                            ))}

                            {filteredCustomers.length === 0 && !loading && (
                                <div className="p-8 text-center border border-[var(--card-border)] rounded-xl border-dashed">
                                    <p className="text-2xl mb-2">🤷‍♂️</p>
                                    <p className="text-sm font-medium text-[var(--text-primary)]">No customers found</p>
                                    <p className="text-[10px] text-[var(--text-secondary)] mt-1">Try a different search or add a new one.</p>
                                </div>
                            )}

                            {/* Add New Dashed Button */}
                            <Button
                                variant="ghost"
                                fullWidth
                                onClick={handleAddNew}
                                className="py-6 border-2 border-dashed border-[var(--card-border)] text-[var(--text-muted)] text-sm font-bold hover:border-[var(--primary)] hover:text-[var(--primary)] hover:bg-white transition-all"
                                leftIcon={<span>+</span>}
                            >
                                ADD NEW CUSTOMER
                            </Button>
                        </div>
                    </div>
                </div>

                {/* Right Form - Verify Details */}
                <div className="flex-1 p-8 overflow-y-auto bg-[var(--bg-primary)]">
                    <div className="max-w-4xl mx-auto">
                        <div className="flex items-center justify-between mb-8">
                            <div className="flex items-center gap-3">
                                <span className="text-2xl text-[var(--primary)]">📋</span>
                                <div>
                                    <h2 className="text-xl font-bold text-[var(--text-primary)]">Verify Billing & Delivery Details</h2>
                                    <p className="text-xs text-[var(--text-secondary)]">Updates made here will apply to this invoice only.</p>
                                </div>
                            </div>
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => onCustomerChange(EMPTY_CUSTOMER)}
                                className="text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--card-border)] bg-white h-auto py-1.5"
                            >
                                RESET DEFAULTS
                            </Button>
                        </div>

                        {!customer.isWalkin && customer.creditLimit !== undefined && customer.creditLimit > 0 && (
                            <div className={`mb-6 p-4 rounded-xl border ${(customer.totalOutstanding || 0) > customer.creditLimit
                                    ? 'bg-red-500/10 border-red-500/30'
                                    : 'bg-green-500/10 border-green-500/30'
                                }`}>
                                <div className="flex items-center justify-between">
                                    <div>
                                        <h3 className={`text-sm font-bold ${(customer.totalOutstanding || 0) > customer.creditLimit ? 'text-red-700' : 'text-green-700'
                                            }`}>Credit Status</h3>
                                        <p className={`text-xs mt-1 ${(customer.totalOutstanding || 0) > customer.creditLimit ? 'text-red-600' : 'text-green-600'
                                            }`}>
                                            {(customer.totalOutstanding || 0) > customer.creditLimit
                                                ? `Customer has exceeded their credit limit of ₹${customer.creditLimit.toLocaleString('en-IN')}. Current outstanding: ₹${(customer.totalOutstanding || 0).toLocaleString('en-IN')}.`
                                                : `Customer has used ₹${(customer.totalOutstanding || 0).toLocaleString('en-IN')} of their ₹${customer.creditLimit.toLocaleString('en-IN')} credit limit.`
                                            }
                                        </p>
                                    </div>
                                    <div className={`px-3 py-1.5 rounded-lg text-xs font-black tracking-widest uppercase border ${(customer.totalOutstanding || 0) > customer.creditLimit
                                            ? 'bg-red-100/50 text-red-700 border-red-200'
                                            : 'bg-green-100/50 text-green-700 border-green-200'
                                        }`}>
                                        {(customer.totalOutstanding || 0) > customer.creditLimit ? 'Limit Exceeded' : 'Good Standing'}
                                    </div>
                                </div>
                            </div>
                        )}

                        <div className="space-y-4">
                            {/* Line 1: Business Name & GST */}
                            <div className="grid grid-cols-2 gap-8 items-start">
                                <div>
                                    <label className="block text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider mb-2">Business Name</label>
                                    <input
                                        type="text"
                                        value={customer.name}
                                        onChange={(e) => handleFieldChange('name', e.target.value)}
                                        className="w-full px-4 py-3 rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-[var(--primary)]"
                                    />
                                    {errors.name && <p className="text-[10px] text-red-500 mt-1">{errors.name}</p>}
                                </div>

                                <div>
                                    <label className="block text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider mb-2">GST Number</label>
                                    <input
                                        type="text"
                                        value={customer.gstin || ''}
                                        placeholder="Optional (15 digits)"
                                        onChange={(e) => handleFieldChange('gstin', e.target.value.toUpperCase())}
                                        className="w-full px-4 py-3 rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-[var(--primary)]"
                                    />
                                </div>
                            </div>

                            {/* Line 2: Billing & Delivery Addresses */}
                            <div className="grid grid-cols-2 gap-6 items-start">
                                <div>
                                    <label className="block text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider mb-1.5">Billing Address</label>
                                    <textarea
                                        value={customer.billingAddress || ''}
                                        onChange={(e) => handleFieldChange('billingAddress', e.target.value)}
                                        rows={2}
                                        className="w-full px-4 py-2.5 rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-[var(--primary)] resize-none text-sm"
                                    />
                                    {errors.billingAddress && <p className="text-[10px] text-red-500 mt-1">{errors.billingAddress}</p>}
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider mb-1.5">Delivery Address</label>
                                    <textarea
                                        value={customer.shippingAddress || (customer.sameAsBilling ? customer.billingAddress : '') || ''}
                                        onChange={(e) => handleFieldChange('shippingAddress', e.target.value)}
                                        disabled={customer.sameAsBilling}
                                        rows={2}
                                        className="w-full px-4 py-2.5 rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-[var(--primary)] resize-none disabled:opacity-50 text-sm"
                                    />
                                </div>
                            </div>

                            {/* Line 3: Transport & PO Details */}
                            {/* Logistics & PO Details Line */}
                            <div className="grid grid-cols-4 gap-4 items-start">
                                <div>
                                    <label className="block text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider mb-1.5">Transport</label>
                                    <select
                                        value={customer.transportMode || 'By Road'}
                                        onChange={(e) => handleFieldChange('transportMode', e.target.value)}
                                        className="w-full px-3 py-2.5 rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-[var(--primary)] text-xs"
                                    >
                                        <option>By Road</option>
                                        <option>By Rail</option>
                                        <option>By Air</option>
                                        <option>By Sea</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider mb-1.5">Supply Place</label>
                                    <select
                                        value={customer.placeOfSupply || '33 - Tamil Nadu'}
                                        onChange={(e) => handleFieldChange('placeOfSupply', e.target.value)}
                                        className="w-full px-3 py-2.5 rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-[var(--primary)] text-[10px]"
                                    >
                                        {states.map(s => <option key={s} value={s}>{s}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider mb-1.5">PO Number</label>
                                    <input
                                        type="text"
                                        value={customer.poNumber || ''}
                                        placeholder="Optional"
                                        onChange={(e) => handleFieldChange('poNumber', e.target.value)}
                                        className="w-full px-3 py-2.5 rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-[var(--primary)] text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider mb-1.5">PO Date</label>
                                    <input
                                        type="date"
                                        value={customer.poDate || ''}
                                        onChange={(e) => handleFieldChange('poDate', e.target.value)}
                                        className="w-full px-3 py-2.5 rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-[var(--primary)] text-xs"
                                    />
                                </div>
                            </div>

                            {/* Walk-in Mobile Logic - Repositioned to be less intrusive */}
                            {customer.isWalkin && (
                                <div className="p-3 rounded-xl bg-blue-50/30 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-900/20 flex items-center gap-4">
                                    <label className="text-[10px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider whitespace-nowrap">Walk-in Mobile:</label>
                                    <input
                                        type="tel"
                                        value={customer.phone || ''}
                                        onChange={(e) => {
                                            const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                                            handleFieldChange('phone', val);
                                        }}
                                        placeholder="10-digit mobile number"
                                        className="flex-1 px-3 py-2 rounded-lg border border-blue-200 dark:border-blue-800 bg-[var(--card-bg)] text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                                    />
                                    {errors.phone && <p className="text-[10px] text-red-500">{errors.phone}</p>}
                                </div>
                            )}
                        </div>

                        {/* Toggles & Verification */}
                        {/* Toggles & Verification - Compact Version */}
                        <div className="mt-6 flex flex-wrap gap-4 items-center justify-between border-t border-[var(--card-border)] pt-5">
                            <div className="flex items-center gap-3">
                                <label className="relative inline-flex items-center cursor-pointer scale-90">
                                    <input
                                        type="checkbox"
                                        checked={!customer.sameAsBilling}
                                        onChange={(e) => handleFieldChange('sameAsBilling', !e.target.checked)}
                                        className="sr-only peer"
                                    />
                                    <div className="w-10 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-gray-600 peer-checked:bg-emerald-500"></div>
                                </label>
                                <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">Different Delivery Address?</span>
                            </div>

                            <label className="flex items-center gap-2 cursor-pointer group">
                                <input
                                    type="checkbox"
                                    checked={isConfirmed}
                                    onChange={(e) => setIsConfirmed(e.target.checked)}
                                    className="w-4 h-4 rounded border-[var(--card-border)] text-[var(--primary)] focus:ring-[var(--primary)]"
                                />
                                <span className="text-[11px] font-bold text-[var(--text-secondary)] group-hover:text-[var(--text-primary)] transition-colors">I confirm all details are verified and correct.</span>
                            </label>
                        </div>
                    </div>
                </div>
            </div>

            {/* Sticky Footer */}
            <div className="h-20 border-t border-[var(--card-border)] bg-[var(--bg-secondary)] px-6 flex items-center justify-between shadow-[0_-10px_25px_rgba(0,0,0,0.05)]">
                <div className="flex items-center gap-3 px-4 py-2 bg-[var(--card-bg)] border border-[var(--card-border)] rounded-full shadow-sm">
                    <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse ring-4 ring-emerald-500/10"></div>
                    <p className="text-xs font-bold text-[var(--text-primary)]">
                        Customer Selected: <span className="text-[var(--primary)] font-extrabold">{customer.name || 'None'}</span>
                    </p>
                </div>

                <div className="flex items-center gap-5">
                    <Button
                        variant="cosmos"
                        onClick={handleNext}
                        className="px-10 h-12 shadow-xl shadow-emerald-500/10 hover:shadow-emerald-500/20 transform active:scale-95 transition-all font-black text-sm tracking-widest"
                        rightIcon={<ArrowRight size={18} className="ml-1" />}
                    >
                        CONFIRM & CONTINUE
                    </Button>
                </div>
            </div>
        </div>
    );
}

const EMPTY_CUSTOMER: Customer = {
    name: '',
    phone: '',
    email: '',
    billingAddress: '',
    gstin: '',
    sameAsBilling: true,
    transportMode: 'Road',
    placeOfSupply: '33 - Tamil Nadu'
};
