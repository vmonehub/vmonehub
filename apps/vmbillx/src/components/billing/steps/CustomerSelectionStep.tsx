import React, { useState, Fragment, useEffect } from 'react';
import { Customer } from '../types';
import { Button } from '@/components/ui/Button';
import { Switch } from '@/components/ui/Switch';
import { PortalModal } from '@/components/ui/PortalModal';
import { useCustomers } from '@/context/CustomerContext';
import { useShop } from '@/context/ShopContext';
import { ArrowRight, Search, User, RotateCcw, ClipboardList, Plus } from 'lucide-react';
import {
    getStateLabelFromCode,
    normalizeStateCode,
    resolveBuyerPlaceOfSupply,
    resolveDefaultPlaceOfSupply,
    resolveStateCodeFromStateName,
} from '@/utils/gstState';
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
    const isGstMode = billingTaxMode === 'GST';
    const isCustomerSelectionDisabled = !isGstMode && nonGstSubMode === 'WITHOUT_CUSTOMER';

    const { shopDetails } = useShop();
    const { customers: existingCustomers, loading, addCustomer, refreshCustomers } = useCustomers();
    const defaultPlaceOfSupply = resolveDefaultPlaceOfSupply(shopDetails);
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

    const resolveCustomerPlaceOfSupply = (payload: Partial<Customer>) => {
        const stateCode =
            normalizeStateCode(payload.stateCode || '')
            || resolveStateCodeFromStateName(payload.stateName || '');
        if (stateCode) {
            return getStateLabelFromCode(stateCode);
        }
        return resolveBuyerPlaceOfSupply(
            payload.gstin || '',
            payload.placeOfSupply || defaultPlaceOfSupply,
            shopDetails,
        );
    };

    const buildEmptyCustomer = (): Customer => ({
        name: '',
        phone: '',
        email: '',
        billingAddress: '',
        gstin: '',
        sameAsBilling: true,
        requirePhoneForBill: true,
        transportMode: 'Road',
        placeOfSupply: defaultPlaceOfSupply,
    });

    const handleSelectCustomer = (selected: any) => {
        if (isCustomerSelectionDisabled) return;
        const mappedCustomer: Customer = {
            ...selected,
            billingAddress: selected.billing || selected.billingAddress || '',
            shippingAddress: selected.delivery || selected.shippingAddress || '',
            isWalkin: false,
            requirePhoneForBill: customer.requirePhoneForBill ?? true,
            sameAsBilling: !selected.delivery || selected.delivery === selected.billing,
            transportMode: selected.transportMode || 'Road',
            placeOfSupply: resolveCustomerPlaceOfSupply(selected),
        };
        onCustomerChange(mappedCustomer);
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
            placeOfSupply: defaultPlaceOfSupply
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
                placeOfSupply: resolveCustomerPlaceOfSupply(customerData)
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

        // Auto-populate Place of Supply from customer state/GSTIN.
        if (isGstMode && (field === 'gstin' || field === 'stateCode')) {
            updates.placeOfSupply = resolveCustomerPlaceOfSupply({
                ...customer,
                ...updates,
            });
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

    useEffect(() => {
        if (!isGstMode) return;
        const resolvedPos = resolveCustomerPlaceOfSupply(customer);
        if (!resolvedPos) return;
        if (customer.placeOfSupply === resolvedPos) return;
        onCustomerChange({
            ...customer,
            placeOfSupply: resolvedPos,
        });
    }, [
        customer,
        isGstMode,
        onCustomerChange,
        resolveCustomerPlaceOfSupply,
    ]);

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

    const resolvedCustomerPlaceOfSupply = resolveCustomerPlaceOfSupply(customer);
    const inputClassName =
        'w-full h-11 rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] px-3.5 text-sm text-[var(--text-primary)] outline-none transition-all focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20';
    const textAreaClassName =
        'w-full rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] outline-none transition-all focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 resize-none';
    const modalLabelClass =
        'block text-[10px] font-black uppercase tracking-[0.14em] text-[var(--text-muted)]';
    const modalInputClass =
        'w-full h-11 rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] px-3.5 text-sm text-[var(--text-primary)] outline-none transition-all focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20';
    const modalTextAreaClass =
        'w-full rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] outline-none transition-all focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 resize-none';

    return (
        <Fragment>
            <div className="flex h-full flex-col bg-[var(--bg-primary)]">
                <div className="flex min-h-0 flex-1 flex-col xl:flex-row overflow-y-auto xl:overflow-hidden">
                    <div className="w-full xl:w-[360px] shrink-0 border-b xl:border-b-0 xl:border-r border-[var(--card-border)] bg-[var(--bg-secondary)]/70 backdrop-blur-sm">
                        <div className="flex h-full flex-col gap-4 p-4 md:p-5">
                            <div className="rounded-2xl border border-[var(--card-border)] bg-gradient-to-br from-[var(--card-bg)] to-[var(--bg-primary)] p-4 shadow-sm">
                                <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[var(--text-muted)]">
                                    Customer Lookup
                                </p>
                                <h2 className="mt-1 text-xl font-black text-[var(--text-primary)]">
                                    Select Customer
                                </h2>
                                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                                    Pick a client to verify billing details quickly.
                                </p>
                            </div>

                            {isRuntimeTaxModeEnabled && (
                                <div className="space-y-3 rounded-2xl border border-[var(--card-border)] bg-[var(--card-bg)] p-3.5 shadow-sm">
                                    <div className="flex items-center justify-between gap-3">
                                        <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                                            Billing Mode
                                        </span>
                                        <div className="inline-flex rounded-lg border border-[var(--card-border)] bg-[var(--bg-secondary)] p-0.5">
                                            <button
                                                onClick={() => onBillingTaxModeChange('GST')}
                                                className={`px-3 py-1 text-[10px] font-extrabold uppercase rounded-md transition-all ${billingTaxMode === 'GST'
                                                    ? 'bg-[var(--primary)] text-white shadow-sm'
                                                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                                                    }`}
                                            >
                                                GST
                                            </button>
                                            <button
                                                onClick={() => onBillingTaxModeChange('NON_GST')}
                                                className={`px-3 py-1 text-[10px] font-extrabold uppercase rounded-md transition-all ${billingTaxMode === 'NON_GST'
                                                    ? 'bg-[var(--primary)] text-white shadow-sm'
                                                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                                                    }`}
                                            >
                                                Non-GST
                                            </button>
                                        </div>
                                    </div>

                                    {billingTaxMode === 'NON_GST' && (
                                        <div className="flex items-center justify-between gap-3 border-t border-[var(--card-border)] pt-3">
                                            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                                                Customer Info
                                            </span>
                                            <div className="inline-flex rounded-lg border border-[var(--card-border)] bg-[var(--bg-secondary)] p-0.5">
                                                <button
                                                    onClick={() => onNonGstSubModeChange('WITH_CUSTOMER')}
                                                    className={`px-3 py-1 text-[10px] font-extrabold uppercase rounded-md transition-all ${nonGstSubMode === 'WITH_CUSTOMER'
                                                        ? 'bg-[var(--primary)] text-white shadow-sm'
                                                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                                                        }`}
                                                >
                                                    Yes
                                                </button>
                                                <button
                                                    onClick={() => onNonGstSubModeChange('WITHOUT_CUSTOMER')}
                                                    className={`px-3 py-1 text-[10px] font-extrabold uppercase rounded-md transition-all ${nonGstSubMode === 'WITHOUT_CUSTOMER'
                                                        ? 'bg-[var(--primary)] text-white shadow-sm'
                                                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                                                        }`}
                                                >
                                                    No
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}

                            <div className="relative">
                                <Search
                                    size={15}
                                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                                />
                                <input
                                    type="text"
                                    placeholder={isGstMode ? 'Search by name or GSTIN...' : 'Search by name...'}
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className={`${inputClassName} pl-9 ${isEdit ? 'opacity-50 cursor-not-allowed' : ''}`}
                                    disabled={isCustomerSelectionDisabled || isEdit}
                                />
                            </div>

                            <div className="flex items-center justify-between px-1">
                                <h3 className="text-[10px] font-black uppercase tracking-[0.16em] text-[var(--text-muted)]">
                                    Recent & Favorites
                                </h3>
                                <span className="rounded-full border border-[var(--card-border)] bg-[var(--card-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--text-secondary)]">
                                    {filteredCustomers.length}
                                </span>
                            </div>

                            <div className="custom-scrollbar flex-1 min-h-0 space-y-2.5 overflow-y-auto pr-1">
                                <button
                                    onClick={handleWalkinSelect}
                                    className={`w-full rounded-xl border px-3.5 py-3 text-left transition-all ${customer.isWalkin
                                        ? 'border-[var(--primary)] bg-[var(--card-bg)] shadow-sm ring-2 ring-[var(--primary)]/10'
                                        : 'border-[var(--card-border)] bg-[var(--card-bg)]/75 hover:border-[var(--primary)]/40 hover:shadow-sm'
                                        }`}
                                >
                                    <div className="flex items-center gap-3">
                                        <div
                                            className={`h-10 w-10 rounded-xl border flex items-center justify-center ${customer.isWalkin
                                                ? 'border-[var(--primary)] bg-[var(--primary)] text-white'
                                                : 'border-[var(--card-border)] bg-[var(--bg-secondary)] text-[var(--text-muted)]'
                                                }`}
                                        >
                                            <User size={18} />
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-sm font-bold text-[var(--text-primary)]">
                                                Walk-in Customer
                                            </p>
                                            <p className="text-[11px] text-[var(--text-secondary)]">
                                                Fast counter sale
                                            </p>
                                        </div>
                                        {customer.isWalkin && (
                                            <span className="rounded-full bg-[var(--primary)]/10 px-2 py-1 text-[10px] font-bold text-[var(--primary)]">
                                                Active
                                            </span>
                                        )}
                                    </div>
                                </button>

                                {loading && (
                                    <div className="flex items-center justify-center py-8">
                                        <div className="h-6 w-6 animate-spin rounded-full border-2 border-[var(--primary)] border-t-transparent" />
                                    </div>
                                )}

                                {filteredCustomers.map((c, idx) => {
                                    const isSelected = customer.id === c.id && !customer.isWalkin;
                                    return (
                                        <button
                                            key={c.id || `${c.name || 'customer'}-${idx}`}
                                            onClick={() => handleSelectCustomer(c)}
                                            className={`w-full rounded-xl border px-3.5 py-3 text-left transition-all ${isSelected
                                                ? 'border-[var(--primary)] bg-[var(--card-bg)] shadow-sm ring-2 ring-[var(--primary)]/10'
                                                : 'border-[var(--card-border)] bg-[var(--card-bg)]/75 hover:border-[var(--primary)]/40 hover:shadow-sm'
                                                }`}
                                        >
                                            <div className="flex items-center gap-3">
                                                <div
                                                    className={`h-10 w-10 rounded-xl border flex items-center justify-center text-sm font-black ${isSelected
                                                        ? 'border-[var(--primary)] bg-[var(--primary)] text-white'
                                                        : 'border-[var(--card-border)] bg-[var(--bg-secondary)] text-[var(--primary)]'
                                                        }`}
                                                >
                                                    {(c.name || '?').substring(0, 2).toUpperCase()}
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex items-center justify-between gap-2">
                                                        <p className="truncate text-sm font-bold text-[var(--text-primary)]">
                                                            {c.name || 'Unknown'}
                                                        </p>
                                                        {isSelected && (
                                                            <span className="rounded-full bg-[var(--primary)]/10 px-2 py-1 text-[10px] font-bold text-[var(--primary)]">
                                                                Active
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="truncate text-[11px] text-[var(--text-secondary)]">
                                                        {isGstMode
                                                            ? (c.gstin ? `GSTIN: ${c.gstin}` : c.phone || 'No Contact')
                                                            : (c.phone || 'No Contact')}
                                                    </p>
                                                    <div className="mt-1">
                                                        <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-emerald-600">
                                                            {c.registrationType === 'Regular Taxpayer' ? 'REGULAR' : 'UNREG'}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        </button>
                                    );
                                })}

                                {filteredCustomers.length === 0 && !loading && (
                                    <div className="rounded-xl border border-dashed border-[var(--card-border)] bg-[var(--card-bg)]/70 p-6 text-center">
                                        <p className="text-sm font-bold text-[var(--text-primary)]">
                                            No customers found
                                        </p>
                                        <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                                            Try a different search or add a new customer.
                                        </p>
                                    </div>
                                )}
                            </div>

                            {!isCustomerSelectionDisabled && (
                                <Button
                                    fullWidth
                                    onClick={handleAddNew}
                                    className="h-12 rounded-xl border-0 bg-gradient-to-r from-[var(--primary)] via-emerald-600 to-[var(--primary)] text-sm font-black tracking-wide text-white shadow-lg shadow-emerald-700/20 transition-all hover:brightness-110"
                                >
                                    <span className="inline-flex items-center gap-2">
                                        <Plus size={16} />
                                        ADD NEW CUSTOMER
                                    </span>
                                </Button>
                            )}
                        </div>
                    </div>

                    <div className="flex-1 min-h-0 overflow-y-auto bg-[var(--bg-primary)]">
                        <div className="mx-auto w-full max-w-5xl p-4 md:p-6 xl:p-8">
                            <div className="rounded-2xl border border-[var(--card-border)] bg-[var(--card-bg)] shadow-[0_18px_50px_-30px_rgba(15,23,42,0.45)]">
                                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--card-border)] px-4 py-4 md:px-6">
                                    <div className="flex items-start gap-3">
                                        <div className="mt-0.5 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--primary)]/20 bg-[var(--primary)]/10 text-[var(--primary)]">
                                            <ClipboardList size={18} />
                                        </div>
                                        <div>
                                            <h2 className="text-xl font-black text-[var(--text-primary)]">
                                                Verify Billing & Delivery Details
                                            </h2>
                                            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                                                Updates made here apply to this invoice only.
                                            </p>
                                        </div>
                                    </div>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => onCustomerChange(buildEmptyCustomer())}
                                        className="h-9 rounded-lg border border-[var(--card-border)] bg-[var(--bg-secondary)] px-3 text-[11px] font-black tracking-wide text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                                    >
                                        <span className="inline-flex items-center gap-1.5">
                                            <RotateCcw size={13} />
                                            RESET DEFAULTS
                                        </span>
                                    </Button>
                                </div>

                                <div className="space-y-5 px-4 py-5 md:px-6 md:py-6">
                                    {!customer.isWalkin && customer.creditLimit !== undefined && customer.creditLimit > 0 && (
                                        <div
                                            className={`rounded-xl border p-4 ${(
                                                customer.totalOutstanding || 0
                                            ) > customer.creditLimit
                                                ? 'border-red-400/40 bg-red-500/10'
                                                : 'border-emerald-400/40 bg-emerald-500/10'
                                                }`}
                                        >
                                            <div className="flex flex-wrap items-center justify-between gap-3">
                                                <div>
                                                    <h3
                                                        className={`text-sm font-black ${(
                                                            customer.totalOutstanding || 0
                                                        ) > customer.creditLimit
                                                            ? 'text-red-700'
                                                            : 'text-emerald-700'
                                                            }`}
                                                    >
                                                        Credit Status
                                                    </h3>
                                                    <p
                                                        className={`mt-1 text-xs ${(
                                                            customer.totalOutstanding || 0
                                                        ) > customer.creditLimit
                                                            ? 'text-red-700'
                                                            : 'text-emerald-700'
                                                            }`}
                                                    >
                                                        {(customer.totalOutstanding || 0) > customer.creditLimit
                                                            ? `Customer has exceeded credit limit of ₹${customer.creditLimit.toLocaleString('en-IN')}. Current outstanding: ₹${(customer.totalOutstanding || 0).toLocaleString('en-IN')}.`
                                                            : `Customer has used ₹${(customer.totalOutstanding || 0).toLocaleString('en-IN')} of ₹${customer.creditLimit.toLocaleString('en-IN')} credit limit.`}
                                                    </p>
                                                </div>
                                                <span
                                                    className={`rounded-lg border px-3 py-1 text-[11px] font-black uppercase tracking-wide ${(
                                                        customer.totalOutstanding || 0
                                                    ) > customer.creditLimit
                                                        ? 'border-red-300 bg-red-100/70 text-red-700'
                                                        : 'border-emerald-300 bg-emerald-100/70 text-emerald-700'
                                                        }`}
                                                >
                                                    {(customer.totalOutstanding || 0) > customer.creditLimit
                                                        ? 'Limit Exceeded'
                                                        : 'Good Standing'}
                                                </span>
                                            </div>
                                        </div>
                                    )}

                                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                        <div>
                                            <label className="mb-1.5 block text-[10px] font-black uppercase tracking-[0.14em] text-[var(--text-muted)]">
                                                Business Name
                                            </label>
                                            <input
                                                type="text"
                                                value={customer.name}
                                                onChange={(e) => handleFieldChange('name', e.target.value)}
                                                className={inputClassName}
                                            />
                                            {errors.name && (
                                                <p className="mt-1 text-[10px] text-red-500">{errors.name}</p>
                                            )}
                                        </div>

                                        {isGstMode && (
                                            <div>
                                                <label className="mb-1.5 block text-[10px] font-black uppercase tracking-[0.14em] text-[var(--text-muted)]">
                                                    GST Number
                                                </label>
                                                <input
                                                    type="text"
                                                    value={customer.gstin || ''}
                                                    placeholder="Optional (15-character GSTIN)"
                                                    maxLength={15}
                                                    onChange={(e) => handleFieldChange('gstin', e.target.value)}
                                                    onBlur={handleGstinBlur}
                                                    className={`${inputClassName} uppercase ${errors.gstin ? 'border-red-500 focus:border-red-500 focus:ring-red-500/20' : ''
                                                        }`}
                                                />
                                                {errors.gstin && (
                                                    <p className="mt-1 text-[10px] text-red-500">{errors.gstin}</p>
                                                )}
                                            </div>
                                        )}
                                    </div>

                                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                        <div>
                                            <label className="mb-1.5 block text-[10px] font-black uppercase tracking-[0.14em] text-[var(--text-muted)]">
                                                Billing Address
                                            </label>
                                            <textarea
                                                value={customer.billingAddress || ''}
                                                onChange={(e) => handleFieldChange('billingAddress', e.target.value)}
                                                rows={2}
                                                className={textAreaClassName}
                                            />
                                            {errors.billingAddress && (
                                                <p className="mt-1 text-[10px] text-red-500">{errors.billingAddress}</p>
                                            )}
                                        </div>
                                        <div>
                                            <div className="mb-1.5 flex items-center justify-between gap-2">
                                                <label className="block text-[10px] font-black uppercase tracking-[0.14em] text-[var(--text-muted)]">
                                                    Delivery Address
                                                </label>
                                                <div className="inline-flex items-center gap-2">
                                                    <span className="text-[10px] font-semibold text-[var(--text-secondary)]">
                                                        Different?
                                                    </span>
                                                    <Switch
                                                        checked={!customer.sameAsBilling}
                                                        onChange={(checked) => handleFieldChange('sameAsBilling', !checked)}
                                                        ariaLabel="Toggle separate delivery address"
                                                        size="sm"
                                                        className="shrink-0"
                                                    />
                                                </div>
                                            </div>
                                            <textarea
                                                value={customer.shippingAddress || (customer.sameAsBilling ? customer.billingAddress : '') || ''}
                                                onChange={(e) => handleFieldChange('shippingAddress', e.target.value)}
                                                disabled={customer.sameAsBilling}
                                                rows={2}
                                                className={`${textAreaClassName} disabled:cursor-not-allowed disabled:opacity-55`}
                                            />
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                                        <div>
                                            <label className="mb-1.5 block text-[10px] font-black uppercase tracking-[0.14em] text-[var(--text-muted)]">
                                                Transport
                                            </label>
                                            <select
                                                value={customer.transportMode || 'By Road'}
                                                onChange={(e) => handleFieldChange('transportMode', e.target.value)}
                                                className={inputClassName}
                                            >
                                                <option>By Road</option>
                                                <option>By Rail</option>
                                                <option>By Air</option>
                                                <option>By Sea</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className="mb-1.5 block text-[10px] font-black uppercase tracking-[0.14em] text-[var(--text-muted)]">
                                                Place of Supply
                                            </label>
                                            <div className="space-y-1">
                                                <input
                                                    type="text"
                                                    value={resolvedCustomerPlaceOfSupply}
                                                    readOnly
                                                    className={`${inputClassName} text-xs bg-[var(--bg-secondary)]`}
                                                />
                                                <p className="text-[10px] text-[var(--text-muted)]">
                                                    Auto-set from customer GSTIN or state code.
                                                </p>
                                            </div>
                                        </div>
                                        <div>
                                            <label className="mb-1.5 block text-[10px] font-black uppercase tracking-[0.14em] text-[var(--text-muted)]">
                                                PO Number
                                            </label>
                                            <input
                                                type="text"
                                                value={customer.poNumber || ''}
                                                placeholder="Optional"
                                                onChange={(e) => handleFieldChange('poNumber', e.target.value)}
                                                className={inputClassName}
                                            />
                                        </div>
                                        <div>
                                            <label className="mb-1.5 block text-[10px] font-black uppercase tracking-[0.14em] text-[var(--text-muted)]">
                                                PO Date
                                            </label>
                                            <input
                                                type="date"
                                                value={customer.poDate || ''}
                                                onChange={(e) => handleFieldChange('poDate', e.target.value)}
                                                className={inputClassName}
                                            />
                                        </div>
                                    </div>

                                    <div
                                        className={`grid gap-4 border-t border-[var(--card-border)] pt-5 ${shouldCollectRuntimePhone ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'
                                            }`}
                                    >
                                        {shouldCollectRuntimePhone && (
                                            <div className="rounded-xl border border-[var(--card-border)] bg-[var(--bg-secondary)]/60 p-4">
                                                <div className="mb-2 flex items-center justify-between gap-3">
                                                    <label className="text-[10px] font-black uppercase tracking-[0.14em] text-[var(--text-muted)]">
                                                        {customer.isWalkin ? 'Walk-in Mobile' : 'Customer Mobile'}
                                                    </label>
                                                    <div className="inline-flex items-center gap-2">
                                                        <span className="text-[10px] font-semibold text-[var(--text-secondary)]">
                                                            Require phone
                                                        </span>
                                                        <Switch
                                                            checked={requirePhoneForBill}
                                                            onChange={(checked) => handleFieldChange('requirePhoneForBill', checked)}
                                                            ariaLabel="Require phone for billing"
                                                            size="sm"
                                                            className="shrink-0"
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
                                                    className={inputClassName}
                                                />
                                                {!requirePhoneForBill && (
                                                    <p className="mt-1.5 text-[10px] text-[var(--text-secondary)]">
                                                        Phone collection is optional for this bill.
                                                    </p>
                                                )}
                                                {errors.phone && (
                                                    <p className="mt-1 text-[10px] text-red-500">{errors.phone}</p>
                                                )}
                                            </div>
                                        )}

                                        <label
                                            className={`flex min-h-[78px] items-center gap-3 rounded-xl border p-4 transition-all ${isConfirmed
                                                ? 'border-emerald-500 bg-emerald-500/10'
                                                : 'border-[var(--card-border)] bg-[var(--bg-secondary)] hover:border-[var(--primary)]/45'
                                                }`}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={isConfirmed}
                                                onChange={(e) => setIsConfirmed(e.target.checked)}
                                                className="h-5 w-5 shrink-0 rounded border-[var(--card-border)] text-[var(--primary)] focus:ring-[var(--primary)]"
                                            />
                                            <span
                                                className={`text-sm font-bold ${isConfirmed
                                                    ? 'text-emerald-700 dark:text-emerald-400'
                                                    : 'text-[var(--text-secondary)]'
                                                    }`}
                                            >
                                                I confirm all details are verified and correct.
                                            </span>
                                        </label>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {!hideFooter && (
                    <div className="sticky bottom-0 z-10 border-t border-[var(--card-border)] bg-[var(--bg-secondary)]/95 px-4 py-3 backdrop-blur lg:h-20 lg:px-6 lg:py-0">
                        <div className="flex h-full flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                            <div className="flex items-center gap-2 rounded-full border border-[var(--card-border)] bg-[var(--card-bg)] px-3 py-1.5 shadow-sm lg:px-4 lg:py-2">
                                <span className="h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-emerald-500 ring-2 ring-emerald-500/20" />
                                <p className="text-xs font-semibold text-[var(--text-secondary)]">
                                    Customer:{' '}
                                    <span
                                        className={`font-extrabold ${customer.name ? 'text-[var(--primary)]' : 'text-[var(--text-muted)]'
                                            }`}
                                    >
                                        {customer.name || 'None selected'}
                                    </span>
                                </p>
                            </div>

                            <Button
                                variant="cosmos"
                                onClick={handleNext}
                                className="h-12 w-full text-sm font-black tracking-widest shadow-xl shadow-emerald-700/15 transition-all hover:shadow-emerald-700/25 lg:w-auto lg:px-10"
                                rightIcon={<ArrowRight size={18} className="ml-1" />}
                            >
                                CONFIRM & CONTINUE
                            </Button>
                        </div>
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
                <div className="space-y-5 p-5 md:p-6">
                    <div className="rounded-2xl border border-[var(--card-border)] bg-gradient-to-br from-[var(--card-bg)] to-[var(--bg-primary)] p-4 shadow-sm">
                        <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[var(--text-muted)]">
                            Quick Onboarding
                        </p>
                        <h3 className="mt-1 text-lg font-black text-[var(--text-primary)]">
                            Add Customer Profile
                        </h3>
                        <p className="mt-1 text-xs text-[var(--text-secondary)]">
                            Basic details are enough. GSTIN is optional.
                        </p>
                    </div>

                    <div className="space-y-1.5">
                        <label className={modalLabelClass}>Business Name *</label>
                        <input
                            type="text"
                            value={newCustomerName}
                            onChange={(e) => {
                                setNewCustomerName(e.target.value);
                                clearNewCustomerError('name');
                            }}
                            className={`${modalInputClass} ${newCustomerErrors.name ? 'border-red-500 focus:border-red-500 focus:ring-red-500/20' : ''}`}
                            placeholder="Customer or company name"
                        />
                        {newCustomerErrors.name && <p className="text-[10px] text-red-500">{newCustomerErrors.name}</p>}
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <label className={modalLabelClass}>Phone *</label>
                            <input
                                type="tel"
                                value={newCustomerPhone}
                                onChange={(e) => {
                                    setNewCustomerPhone(e.target.value.replace(/\D/g, '').slice(0, 10));
                                    clearNewCustomerError('phone');
                                }}
                                className={`${modalInputClass} ${newCustomerErrors.phone ? 'border-red-500 focus:border-red-500 focus:ring-red-500/20' : ''}`}
                                placeholder="10-digit mobile number"
                            />
                            {newCustomerErrors.phone && <p className="text-[10px] text-red-500">{newCustomerErrors.phone}</p>}
                        </div>
                        <div className="space-y-1.5">
                            <label className={modalLabelClass}>
                                GSTIN <span className="normal-case font-medium text-[var(--text-muted)]">(Optional)</span>
                            </label>
                            <input
                                type="text"
                                value={newCustomerGstin}
                                onChange={(e) => {
                                    setNewCustomerGstin(sanitizeGstinInput(e.target.value));
                                    clearNewCustomerError('gstin');
                                }}
                                className={`${modalInputClass} uppercase ${newCustomerErrors.gstin ? 'border-red-500 focus:border-red-500 focus:ring-red-500/20' : ''}`}
                                placeholder="15-character GSTIN"
                            />
                            {newCustomerErrors.gstin && <p className="text-[10px] text-red-500">{newCustomerErrors.gstin}</p>}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <label className={modalLabelClass}>
                                PAN <span className="normal-case font-medium text-[var(--text-muted)]">(Optional)</span>
                            </label>
                            <input
                                type="text"
                                value={newCustomerPan}
                                onChange={(e) => {
                                    setNewCustomerPan(e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 10));
                                    clearNewCustomerError('pan');
                                }}
                                className={`${modalInputClass} uppercase ${newCustomerErrors.pan ? 'border-red-500 focus:border-red-500 focus:ring-red-500/20' : ''}`}
                                placeholder="10-character PAN"
                            />
                            {newCustomerErrors.pan && <p className="text-[10px] text-red-500">{newCustomerErrors.pan}</p>}
                        </div>
                        <div className="space-y-1.5">
                            <label className={modalLabelClass}>Payment Days</label>
                            <input
                                type="number"
                                min="0"
                                step="1"
                                value={newCustomerPaymentDays}
                                onChange={(e) => {
                                    setNewCustomerPaymentDays(e.target.value);
                                    clearNewCustomerError('paymentDays');
                                }}
                                className={`${modalInputClass} ${newCustomerErrors.paymentDays ? 'border-red-500 focus:border-red-500 focus:ring-red-500/20' : ''}`}
                                placeholder="Example: 30"
                            />
                            {newCustomerErrors.paymentDays && <p className="text-[10px] text-red-500">{newCustomerErrors.paymentDays}</p>}
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <label className={modalLabelClass}>Billing Address *</label>
                        <textarea
                            value={newCustomerBillingAddress}
                            onChange={(e) => {
                                setNewCustomerBillingAddress(e.target.value);
                                clearNewCustomerError('billingAddress');
                            }}
                            rows={2}
                            className={`${modalTextAreaClass} ${newCustomerErrors.billingAddress ? 'border-red-500 focus:border-red-500 focus:ring-red-500/20' : ''}`}
                            placeholder="Enter billing address"
                        />
                        {newCustomerErrors.billingAddress && <p className="text-[10px] text-red-500">{newCustomerErrors.billingAddress}</p>}
                    </div>

                    <div className="space-y-1.5">
                        <label className={modalLabelClass}>
                            Delivery Address <span className="normal-case font-medium text-[var(--text-muted)]">(Optional)</span>
                        </label>
                        <textarea
                            value={newCustomerShippingAddress}
                            onChange={(e) => setNewCustomerShippingAddress(e.target.value)}
                            rows={2}
                            className={modalTextAreaClass}
                            placeholder="Leave blank to use billing address"
                        />
                    </div>

                    <div className="flex flex-col-reverse gap-2 border-t border-[var(--card-border)] pt-4 sm:flex-row sm:justify-end">
                        <Button
                            variant="ghost"
                            onClick={() => setShowAddCustomerModal(false)}
                            disabled={isSavingCustomer}
                            className="h-10 rounded-lg border border-[var(--card-border)] bg-[var(--bg-secondary)] px-5 text-xs font-bold tracking-wide text-[var(--text-secondary)]"
                        >
                            Cancel
                        </Button>
                        <Button
                            variant="primary"
                            onClick={handleCreateCustomer}
                            disabled={isSavingCustomer}
                            className="h-10 rounded-lg px-6 text-xs font-black tracking-wide"
                        >
                            {isSavingCustomer ? 'Saving...' : 'Save Customer'}
                        </Button>
                    </div>
                </div>
            </PortalModal>
        </Fragment>
    );
}
