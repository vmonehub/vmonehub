import React, { useState, Fragment, useEffect } from 'react';
import { Customer } from '../types';
import { Button } from '@/components/ui/Button';
import { Switch } from '@/components/ui/Switch';
import { GlassCard } from '@/components/ui/GlassCard';
import { PortalModal } from '@/components/ui/PortalModal';
import { useCustomers } from '@/context/CustomerContext';
import { ArrowRight, Search, User, Check, RotateCcw, ClipboardList, Plus } from 'lucide-react';
import { INDIAN_STATES, getStateFromCode } from '@/data/states';
import { useTaxMode } from '@/hooks/useTaxMode';
import { appNotify } from '@/lib/appDialog';

const INDIAN_PHONE_REGEX = /^[6-9]\d{9}$/;
const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const sanitizeGstinInput = (value: string) => value.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 15);
const getGstinValidationError = (value: string) => {
    if (!value) return '';
    if (!GSTIN_REGEX.test(value)) return 'Enter a valid 15-character GSTIN';
    return '';
};

import { BillingTaxMode, NonGstSubMode } from '../types';

interface CustomerSelectionStepProps {
    customer: Customer;
    onCustomerChange: (customer: Customer) => void;
    onNext: () => void;
    hideFooter?: boolean;
    isEdit?: boolean;
    billingTaxMode: BillingTaxMode;
    nonGstSubMode: NonGstSubMode;
    onBillingTaxModeChange: (mode: BillingTaxMode) => void;
    onNonGstSubModeChange: (mode: NonGstSubMode) => void;
    isRuntimeTaxModeEnabled: boolean;
}

export function CustomerSelectionStep({
    customer,
    onCustomerChange,
    onNext,
    hideFooter = false,
    isEdit = false,
    billingTaxMode,
    nonGstSubMode,
    onBillingTaxModeChange,
    onNonGstSubModeChange,
    isRuntimeTaxModeEnabled
}: CustomerSelectionStepProps) {
    const {
        isGstMode: globalIsGstMode,
        isCustomerSelectionDisabled: globalIsCustomerSelectionDisabledCode,
    } = useTaxMode();

    const isGstMode = billingTaxMode === 'GST';
    const isCustomerSelectionDisabled = !isGstMode && nonGstSubMode === 'WITHOUT_CUSTOMER';

    const { customers: existingCustomers, loading, addCustomer, refreshCustomers } = useCustomers();
    const [searchQuery, setSearchQuery] = useState('');
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [isConfirmed, setIsConfirmed] = useState(false);

    // Add Customer Modal State
    const [showAddCustomerModal, setShowAddCustomerModal] = useState(false);
    const [isSavingCustomer, setIsSavingCustomer] = useState(false);
    const [newCustomerName, setNewCustomerName] = useState('');
    const [newCustomerPhone, setNewCustomerPhone] = useState('');
    const [newCustomerGstin, setNewCustomerGstin] = useState('');
    const [newCustomerPan, setNewCustomerPan] = useState('');
    const [newCustomerPaymentDays, setNewCustomerPaymentDays] = useState('');
    const [newCustomerBillingAddress, setNewCustomerBillingAddress] = useState('');
    const [newCustomerShippingAddress, setNewCustomerShippingAddress] = useState('');
    const [newCustomerErrors, setNewCustomerErrors] = useState<Record<string, string>>({});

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
        if (isCustomerSelectionDisabled) return;
        onCustomerChange({
            ...selected,
            billingAddress: selected.billing || selected.billingAddress || '',
            shippingAddress: selected.delivery || selected.shippingAddress || '',
            isWalkin: false,
            requirePhoneForBill: customer.requirePhoneForBill ?? true,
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
            requirePhoneForBill: customer.requirePhoneForBill ?? true,
            billingAddress: 'Fast Counter Sale',
            sameAsBilling: true,
            transportMode: 'Road',
            placeOfSupply: '33 - Tamil Nadu'
        });
        setIsConfirmed(false);
    };

    const handleAddNew = () => {
        if (isCustomerSelectionDisabled) return;
        setNewCustomerName('');
        setNewCustomerPhone('');
        setNewCustomerGstin('');
        setNewCustomerPan('');
        setNewCustomerPaymentDays('');
        setNewCustomerBillingAddress('');
        setNewCustomerShippingAddress('');
        setNewCustomerErrors({});
        setShowAddCustomerModal(true);
    };

    const clearNewCustomerError = (field: string) => {
        setNewCustomerErrors(prev => {
            if (!prev[field]) return prev;
            const next = { ...prev };
            delete next[field];
            return next;
        });
    };

    const handleCreateCustomer = async () => {
        const normalizedName = newCustomerName.trim();
        const normalizedPhone = newCustomerPhone.replace(/\D/g, '').slice(0, 10);
        const normalizedGstin = sanitizeGstinInput(newCustomerGstin.trim());
        const normalizedPan = newCustomerPan.trim().toUpperCase();
        const paymentDaysNumber = parseInt(newCustomerPaymentDays, 10);
        const normalizedBillingAddress = newCustomerBillingAddress.trim();
        const normalizedShippingAddress = newCustomerShippingAddress.trim();

        const modalErrors: Record<string, string> = {};
        if (!normalizedName) modalErrors.name = 'Business name is required';
        if (!normalizedPhone) {
            modalErrors.phone = 'Phone number is required';
        } else if (!INDIAN_PHONE_REGEX.test(normalizedPhone)) {
            modalErrors.phone = 'Enter a valid 10-digit mobile number';
        }
        if (normalizedGstin && !GSTIN_REGEX.test(normalizedGstin)) {
            modalErrors.gstin = 'Enter a valid 15-character GSTIN';
        }
        const panRegex = /^[A-Z]{5}\d{4}[A-Z]{1}$/;
        if (normalizedPan && !panRegex.test(normalizedPan)) {
            modalErrors.pan = 'Enter a valid 10-character PAN';
        }
        if (newCustomerPaymentDays && (isNaN(paymentDaysNumber) || paymentDaysNumber < 0)) {
            modalErrors.paymentDays = 'Enter a valid number for payment days';
        }
        if (!normalizedBillingAddress) {
            modalErrors.billingAddress = 'Billing address is required';
        }

        if (Object.keys(modalErrors).length > 0) {
            setNewCustomerErrors(modalErrors);
            return;
        }

        setIsSavingCustomer(true);
        try {
            const customerData = {
                name: normalizedName,
                phone: normalizedPhone,
                gstin: normalizedGstin || '',
                pan: normalizedPan || undefined,
                paymentDays: isNaN(paymentDaysNumber) ? undefined : paymentDaysNumber,
                billingAddress: normalizedBillingAddress,
                shippingAddress: normalizedShippingAddress || undefined,
                billing: normalizedBillingAddress,
                delivery: normalizedShippingAddress || undefined,
            };

            await addCustomer(customerData);
            await refreshCustomers();

            // Auto-select the customer
            onCustomerChange({
                id: 'NEW', // It's okay if this is replaced on the next backend render wait
                ...customerData,
                isWalkin: false,
                requirePhoneForBill: customer.requirePhoneForBill ?? true,
                sameAsBilling: !normalizedShippingAddress || normalizedShippingAddress === normalizedBillingAddress,
                transportMode: 'Road',
                placeOfSupply: '33 - Tamil Nadu'
            });

            setShowAddCustomerModal(false);
            setIsConfirmed(false);
        } catch (e) {
            console.error(e);
            alert('Failed to save customer');
        } finally {
            setIsSavingCustomer(false);
        }
    };

    const handleFieldChange = (field: keyof Customer, value: any) => {
        const normalizedValue =
            field === 'gstin' && typeof value === 'string'
                ? sanitizeGstinInput(value)
                : value;

        const updates: Partial<Customer> = { [field]: normalizedValue };

        // Auto-populate Place of Supply from GSTIN
        if (isGstMode && field === 'gstin' && typeof normalizedValue === 'string' && normalizedValue.length >= 2) {
            const stateCode = normalizedValue.substring(0, 2);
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

        if (field === 'requirePhoneForBill' && value === false && errors.phone) {
            setErrors(prev => {
                const newErrs = { ...prev };
                delete newErrs.phone;
                return newErrs;
            });
        }
    };

    const handleGstinBlur = () => {
        if (!isGstMode) return;
        const normalizedGstin = sanitizeGstinInput(String(customer.gstin || ''));
        const gstinError = getGstinValidationError(normalizedGstin);

        setErrors(prev => {
            if (!gstinError && !prev.gstin) return prev;
            const nextErrors = { ...prev };
            if (gstinError) {
                nextErrors.gstin = gstinError;
            } else {
                delete nextErrors.gstin;
            }
            return nextErrors;
        });
    };

    const shouldCollectRuntimePhone =
        Boolean(customer.isWalkin) || (!customer.id && Boolean(customer.name?.trim()));
    const requirePhoneForBill = customer.requirePhoneForBill !== false;

    useEffect(() => {
        if (!isCustomerSelectionDisabled) return;
        if (customer.isWalkin) return;
        handleWalkinSelect();
    }, [isCustomerSelectionDisabled]);

    const handleNext = () => {
        const newErrors: Record<string, string> = {};
        const normalizedPhone = String(customer.phone || '').replace(/\D/g, '').slice(0, 10);

        if (!customer.name) newErrors.name = 'Required';

        if (isGstMode) {
            const normalizedGstin = sanitizeGstinInput(String(customer.gstin || '').trim());
            const gstinError = getGstinValidationError(normalizedGstin);
            if (gstinError) newErrors.gstin = gstinError;
        }

        if (shouldCollectRuntimePhone && requirePhoneForBill && !normalizedPhone) {
            newErrors.phone = 'Phone is required for this bill';
        }
        if (normalizedPhone && !/^[6-9]\d{9}$/.test(normalizedPhone)) {
            newErrors.phone = 'Enter a valid 10-digit mobile number';
        }
        if (!customer.isWalkin && !customer.billingAddress) newErrors.billingAddress = 'Required';

        if (Object.keys(newErrors).length > 0) {
            setErrors(newErrors);
            if (!isConfirmed) {
                appNotify('Please fix highlighted fields and confirm details before continuing.', 'warning');
            }
            return;
        }

        if (!isConfirmed) {
            appNotify('Please confirm that all details are verified before continuing.', 'warning');
            return;
        }

        onNext();
    };

    const states = INDIAN_STATES;

    return (
        <Fragment>
            <div className="flex flex-col h-full bg-[var(--bg-primary)]">
                {/* Main Content Area */}
                <div className="flex flex-col lg:flex-row flex-1 overflow-y-auto lg:overflow-hidden">
                    {/* Left Sidebar - Selection */}
                    <div className="w-full lg:w-80 border-b lg:border-b-0 lg:border-r border-[var(--card-border)] bg-[var(--bg-secondary)] flex flex-col">
                        <div className="p-6">
                            <h2 className="text-xl font-bold text-[var(--text-primary)] mb-1">Select Customer</h2>
                            <p className="text-xs text-[var(--text-secondary)] mb-6">Pick a client to verify billing details.</p>

                            {isRuntimeTaxModeEnabled && (
                                <div className="space-y-4 mb-6 p-4 rounded-2xl bg-[var(--bg-primary)] border border-[var(--card-border)] shadow-sm animate-in fade-in slide-in-from-top-4 duration-500">
                                    <div className="space-y-2">
                                        <div className="flex items-center justify-between">
                                            <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest">Billing Mode</span>
                                            <div className="flex p-0.5 bg-[var(--bg-secondary)] rounded-lg border border-[var(--card-border)]">
                                                <button
                                                    onClick={() => onBillingTaxModeChange('GST')}
                                                    className={`px-3 py-1 text-[9px] font-bold uppercase rounded-md transition-all ${billingTaxMode === 'GST' ? 'bg-[var(--primary)] text-white shadow-sm' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'}`}
                                                >
                                                    GST
                                                </button>
                                                <button
                                                    onClick={() => onBillingTaxModeChange('NON_GST')}
                                                    className={`px-3 py-1 text-[9px] font-bold uppercase rounded-md transition-all ${billingTaxMode === 'NON_GST' ? 'bg-[var(--primary)] text-white shadow-sm' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'}`}
                                                >
                                                    Non-GST
                                                </button>
                                            </div>
                                        </div>

                                        {billingTaxMode === 'NON_GST' && (
                                            <div className="flex items-center justify-between pt-2 border-t border-[var(--card-border)] animate-in fade-in slide-in-from-top-2">
                                                <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest">Customer info</span>
                                                <div className="flex p-0.5 bg-[var(--bg-secondary)] rounded-lg border border-[var(--card-border)]">
                                                    <button
                                                        onClick={() => onNonGstSubModeChange('WITH_CUSTOMER')}
                                                        className={`px-3 py-1 text-[9px] font-bold uppercase rounded-md transition-all ${nonGstSubMode === 'WITH_CUSTOMER' ? 'bg-[var(--primary)] text-white shadow-sm' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'}`}
                                                    >
                                                        Yes
                                                    </button>
                                                    <button
                                                        onClick={() => onNonGstSubModeChange('WITHOUT_CUSTOMER')}
                                                        className={`px-3 py-1 text-[9px] font-bold uppercase rounded-md transition-all ${nonGstSubMode === 'WITHOUT_CUSTOMER' ? 'bg-[var(--primary)] text-white shadow-sm' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'}`}
                                                    >
                                                        No
                                                    </button>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            <div className="relative mb-6">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]">🔍</span>
                                <input
                                    type="text"
                                    placeholder={isGstMode ? 'Search by name or GSTIN...' : 'Search by name...'}
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className={`w-full pl-9 pr-3 py-2.5 rounded-xl text-sm outline-none border border-[var(--card-border)] bg-[var(--input-bg)] text-[var(--text-primary)] transition-all focus:ring-2 focus:ring-[var(--primary)] ${isEdit ? 'opacity-50 cursor-not-allowed' : ''}`}
                                    disabled={isCustomerSelectionDisabled || isEdit}
                                />
                            </div>

                            <h3 className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest mb-4">Recent & Favorites</h3>

                            <div className="space-y-3 overflow-y-auto max-h-60 lg:max-h-[calc(100vh-350px)] pr-2 custom-scrollbar">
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
                                                    {isGstMode
                                                        ? (c.gstin ? `GSTIN: ${c.gstin}` : c.phone || 'No Contact')
                                                        : (c.phone || 'No Contact')}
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

                                {/* Add New Premium Button */}
                                {!isCustomerSelectionDisabled && (
                                    <Button
                                        fullWidth
                                        onClick={handleAddNew}
                                        className="py-5 mt-2 transition-all duration-300 transform active:scale-[0.98]
                                    bg-gradient-to-r from-[var(--primary)] to-emerald-600 hover:from-emerald-600 hover:to-[var(--primary)] 
                                    text-white font-extrabold shadow-lg hover:shadow-emerald-500/25 border-0 rounded-xl"
                                    >
                                        <div className="flex items-center justify-center gap-2">
                                            <div className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center backdrop-blur-sm">
                                                <span className="text-white text-lg font-bold leading-none">+</span>
                                            </div>
                                            <span className="tracking-wide text-sm">ADD NEW CUSTOMER</span>
                                        </div>
                                    </Button>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Right Form - Verify Details */}
                    <div className="flex-1 p-4 lg:p-8 overflow-y-auto bg-[var(--bg-primary)]">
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
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-8 items-start">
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

                                    {isGstMode && (
                                        <div>
                                            <label className="block text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider mb-2">GST Number</label>
                                            <input
                                                type="text"
                                                value={customer.gstin || ''}
                                                placeholder="Optional (15-character GSTIN)"
                                                maxLength={15}
                                                onChange={(e) => handleFieldChange('gstin', e.target.value)}
                                                onBlur={handleGstinBlur}
                                                className={`w-full px-4 py-3 rounded-xl border bg-[var(--card-bg)] text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-[var(--primary)] uppercase ${errors.gstin ? 'border-red-500' : 'border-[var(--card-border)]'}`}
                                            />
                                            {errors.gstin && <p className="text-[10px] text-red-500 mt-1">{errors.gstin}</p>}
                                        </div>
                                    )}
                                </div>

                                {/* Line 2: Billing & Delivery Addresses */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-6 items-start">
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
                                        <div className="flex items-center justify-between gap-2 mb-1.5">
                                            <label className="block text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider">Delivery Address</label>
                                            <div className="ml-auto inline-flex items-center gap-1.5 whitespace-nowrap leading-none shrink-0">
                                                <span className="text-[10px] font-bold text-[var(--text-secondary)]">Different?</span>
                                                <Switch
                                                    checked={!customer.sameAsBilling}
                                                    onChange={(checked) => handleFieldChange('sameAsBilling', !checked)}
                                                    ariaLabel="Toggle separate delivery address"
                                                    size="sm"
                                                    className="align-middle"
                                                />
                                            </div>
                                        </div>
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
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 items-start">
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
                                        <label className="block text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider mb-1.5">Place of Supply</label>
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
                            </div>

                            {/* Runtime Phone & Verification Row */}
                            <div className={`mt-6 flex flex-col md:flex-row gap-4 border-t border-[var(--card-border)] pt-5 ${shouldCollectRuntimePhone ? 'items-stretch' : 'items-center justify-end'}`}>
                                {shouldCollectRuntimePhone && (
                                    <div className="w-full md:w-1/2 p-3 rounded-xl bg-blue-50/30 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-900/20 flex flex-col justify-center">
                                        <div className="flex items-center justify-between gap-3 mb-2 flex-nowrap">
                                            <label className="text-[10px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider whitespace-nowrap">
                                                {customer.isWalkin ? 'Walk-in Mobile:' : 'Customer Mobile:'}
                                            </label>
                                            <div className="ml-auto inline-flex items-center gap-1.5 whitespace-nowrap leading-none shrink-0">
                                                <span className="text-[10px] font-semibold text-blue-700 dark:text-blue-300">Require phone</span>
                                                <Switch
                                                    checked={requirePhoneForBill}
                                                    onChange={(checked) => handleFieldChange('requirePhoneForBill', checked)}
                                                    ariaLabel="Require phone for billing"
                                                    size="sm"
                                                    className="align-middle"
                                                />
                                            </div>
                                        </div>
                                        <input
                                            type="tel"
                                            value={customer.phone || ''}
                                            onChange={(e) => {
                                                const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                                                handleFieldChange('phone', val);
                                            }}
                                            placeholder="10-digit mobile number"
                                            className="w-full px-3 py-2.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-[var(--card-bg)] text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                                        />
                                        {!requirePhoneForBill && (
                                            <p className="text-[10px] text-blue-600 dark:text-blue-300 mt-1.5">
                                                Phone collection is optional for this bill.
                                            </p>
                                        )}
                                        {errors.phone && <p className="text-[10px] text-red-500 mt-1">{errors.phone}</p>}
                                    </div>
                                )}

                                <div className={`w-full flex ${shouldCollectRuntimePhone ? 'md:w-1/2 items-stretch' : 'justify-end'}`}>
                                    <label className={`flex flex-1 items-center gap-3 cursor-pointer group p-4 rounded-xl transition-all border ${isConfirmed ? 'bg-emerald-50/50 dark:bg-emerald-900/10 border-emerald-500' : 'bg-[var(--bg-secondary)] border-[var(--card-border)] hover:border-[var(--primary)]'}`}>
                                        <input
                                            type="checkbox"
                                            checked={isConfirmed}
                                            onChange={(e) => setIsConfirmed(e.target.checked)}
                                            className="w-5 h-5 rounded border-[var(--card-border)] text-[var(--primary)] focus:ring-[var(--primary)] shrink-0"
                                        />
                                        <span className={`text-sm font-bold transition-colors ${isConfirmed ? 'text-emerald-700 dark:text-emerald-400' : 'text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]'}`}>
                                            I confirm all details are verified & correct.
                                        </span>
                                    </label>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Sticky Footer */}
                {!hideFooter && (
                    <div className="sticky bottom-0 z-10 border-t border-[var(--card-border)] bg-[var(--bg-secondary)] px-4 lg:px-6 py-3 lg:py-0 lg:h-20 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2 shadow-[0_-10px_25px_rgba(0,0,0,0.05)]">
                        {/* Status indicator — compact on mobile, pill on desktop */}
                        <div className="flex items-center gap-2 lg:gap-3 lg:px-4 lg:py-2 lg:bg-[var(--card-bg)] lg:border lg:border-[var(--card-border)] lg:rounded-full lg:shadow-sm">
                            <div className="w-2 h-2 lg:w-2.5 lg:h-2.5 rounded-full bg-emerald-500 animate-pulse ring-2 ring-emerald-500/20 shrink-0"></div>
                            <p className="text-xs font-semibold text-[var(--text-secondary)]">
                                Customer: <span className={`font-extrabold ${customer.name ? 'text-[var(--primary)]' : 'text-[var(--text-muted)]'}`}>
                                    {customer.name || 'None selected'}
                                </span>
                            </p>
                        </div>

                        {/* Action button — full-width on mobile, auto on desktop */}
                        <Button
                            variant="cosmos"
                            onClick={handleNext}
                            className="w-full lg:w-auto lg:px-10 h-12 shadow-xl shadow-emerald-500/10 hover:shadow-emerald-500/20 transform active:scale-[0.98] transition-all font-black text-sm tracking-widest"
                            rightIcon={<ArrowRight size={18} className="ml-1" />}
                        >
                            CONFIRM & CONTINUE
                        </Button>
                    </div>
                )}
            </div>

            {/* Add Customer Modal */}
            <PortalModal
                isOpen={showAddCustomerModal}
                onClose={() => !isSavingCustomer && setShowAddCustomerModal(false)}
                title="Add New Customer"
                size="md"
            >
                <div className="p-6 space-y-4">
                    <div className="space-y-1">
                        <label className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">Business Name *</label>
                        <input
                            type="text"
                            value={newCustomerName}
                            onChange={(e) => {
                                setNewCustomerName(e.target.value);
                                clearNewCustomerError('name');
                            }}
                            className="w-full px-4 py-2.5 rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-[var(--primary)] text-sm"
                            placeholder="Customer or Company Name"
                        />
                        {newCustomerErrors.name && <p className="text-[10px] text-red-500">{newCustomerErrors.name}</p>}
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                            <label className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">Phone *</label>
                            <input
                                type="tel"
                                value={newCustomerPhone}
                                onChange={(e) => {
                                    setNewCustomerPhone(e.target.value.replace(/\D/g, '').slice(0, 10));
                                    clearNewCustomerError('phone');
                                }}
                                className="w-full px-4 py-2.5 rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-[var(--primary)] text-sm"
                                placeholder="10 Digit Mobile"
                            />
                            {newCustomerErrors.phone && <p className="text-[10px] text-red-500">{newCustomerErrors.phone}</p>}
                        </div>
                        <div className="space-y-1">
                            <label className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">GSTIN <span className="text-[var(--text-muted)] font-normal normal-case">(Optional)</span></label>
                            <input
                                type="text"
                                value={newCustomerGstin}
                                onChange={(e) => {
                                    setNewCustomerGstin(sanitizeGstinInput(e.target.value));
                                    clearNewCustomerError('gstin');
                                }}
                                className="w-full px-4 py-2.5 rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-[var(--primary)] text-sm uppercase"
                                placeholder="15 Digit GSTIN (Optional)"
                            />
                            {newCustomerErrors.gstin && <p className="text-[10px] text-red-500">{newCustomerErrors.gstin}</p>}
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                            <label className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">PAN <span className="text-[var(--text-muted)] font-normal normal-case">(Optional)</span></label>
                            <input
                                type="text"
                                value={newCustomerPan}
                                onChange={(e) => {
                                    setNewCustomerPan(e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 10));
                                    clearNewCustomerError('pan');
                                }}
                                className="w-full px-4 py-2.5 rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-[var(--primary)] text-sm uppercase"
                                placeholder="10 Digit PAN"
                            />
                            {newCustomerErrors.pan && <p className="text-[10px] text-red-500">{newCustomerErrors.pan}</p>}
                        </div>
                        <div className="space-y-1">
                            <label className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">Payment Days</label>
                            <input
                                type="number"
                                min="0"
                                step="1"
                                value={newCustomerPaymentDays}
                                onChange={(e) => {
                                    setNewCustomerPaymentDays(e.target.value);
                                    clearNewCustomerError('paymentDays');
                                }}
                                className="w-full px-4 py-2.5 rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-[var(--primary)] text-sm"
                                placeholder="E.g. 30"
                            />
                            {newCustomerErrors.paymentDays && <p className="text-[10px] text-red-500">{newCustomerErrors.paymentDays}</p>}
                        </div>
                    </div>

                    <div className="space-y-1">
                        <label className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">Billing Address *</label>
                        <textarea
                            value={newCustomerBillingAddress}
                            onChange={(e) => {
                                setNewCustomerBillingAddress(e.target.value);
                                clearNewCustomerError('billingAddress');
                            }}
                            rows={2}
                            className="w-full px-4 py-2.5 rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-[var(--primary)] text-sm resize-none"
                            placeholder="Full Billing Address"
                        />
                        {newCustomerErrors.billingAddress && <p className="text-[10px] text-red-500">{newCustomerErrors.billingAddress}</p>}
                    </div>

                    <div className="space-y-1">
                        <label className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">Delivery Address (Optional)</label>
                        <textarea
                            value={newCustomerShippingAddress}
                            onChange={(e) => setNewCustomerShippingAddress(e.target.value)}
                            rows={2}
                            className="w-full px-4 py-2.5 rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-[var(--primary)] text-sm resize-none"
                            placeholder="Same as Billing if left empty"
                        />
                    </div>

                    <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-[var(--card-border)]">
                        <Button
                            variant="ghost"
                            onClick={() => setShowAddCustomerModal(false)}
                            disabled={isSavingCustomer}
                        >
                            Cancel
                        </Button>
                        <Button
                            variant="primary"
                            onClick={handleCreateCustomer}
                            disabled={isSavingCustomer}
                            className="px-8"
                        >
                            {isSavingCustomer ? 'Saving...' : 'Save Customer'}
                        </Button>
                    </div>
                </div>
            </PortalModal>
        </Fragment>
    );
}

const EMPTY_CUSTOMER: Customer = {
    name: '',
    phone: '',
    email: '',
    billingAddress: '',
    gstin: '',
    sameAsBilling: true,
    requirePhoneForBill: true,
    transportMode: 'Road',
    placeOfSupply: '33 - Tamil Nadu'
};
