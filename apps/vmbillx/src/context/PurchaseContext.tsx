'use client';
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useSystemState } from './SystemStateContext';
import { useShop } from './ShopContext';
import { useTenantCapabilities } from './TenantCapabilitiesContext';

export interface PurchaseItem {
    id?: string;
    itemId: string;
    name: string;
    hsnCode?: string;
    qty: number;
    unitPrice: number;
    taxRate: number;
    taxAmount: number;
    total: number;
}

export interface PurchaseInvoice {
    id: string;
    invoiceNo: string;
    supplierId: string;
    supplierName: string;
    supplierGstin?: string;
    supplierGstinSnapshot?: string;
    date: string;
    dueDate: string;
    items: PurchaseItem[];
    subtotal: number;
    taxAmount: number;
    cgst: number;
    sgst: number;
    igst: number;
    rounding: number;
    totalAmount: number;
    status: 'DRAFT' | 'PENDING' | 'PAID' | 'PARTIAL' | 'UNPAID' | 'OVERDUE';
    paidAmount: number;
    paymentMode?: string;
    paymentRef?: string;
    attachmentUrl?: string;
    createdAt: string;
    payments?: {
        id: string;
        amount: number;
        date: string;
        mode: string;
        reference?: string;
    }[];
}

interface PurchaseContextType {
    purchases: PurchaseInvoice[];
    loading: boolean;
    advancedInsights: {
        summary: {
            totalPurchaseValue: number;
            totalPaid: number;
            totalOutstanding: number;
        };
        topSuppliers: Array<{
            supplierId: string;
            supplierName: string;
            totalAmount: number;
            paidAmount: number;
            balanceDue: number;
        }>;
        monthlyTrend: Array<{
            month: string;
            totalAmount: number;
            paidAmount: number;
            balanceDue: number;
        }>;
    } | null;
    addPurchase: (purchase: Partial<PurchaseInvoice>) => Promise<boolean>;
    deletePurchase: (id: string) => Promise<boolean>;
    refreshPurchases: () => Promise<void>;
    getPurchaseById: (id: string) => PurchaseInvoice | undefined;
    updatePurchase: (id: string, data: any) => Promise<boolean>;
    stats: {
        totalPayable: number;
        overdueAmount: number;
        billsDueThisWeek: number;
    };
}

const PurchaseContext = createContext<PurchaseContextType | undefined>(undefined);

const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

const parseApiErrorMessage = (payload: any, fallback: string) => {
    const msg = payload?.message;
    if (typeof msg === 'string' && msg.trim()) return msg;
    if (Array.isArray(msg)) return msg.map((x) => String(x)).join(', ');
    if (msg && typeof msg === 'object' && typeof msg.message === 'string') return msg.message;
    return fallback;
};

export const PurchaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [purchases, setPurchases] = useState<PurchaseInvoice[]>([]);
    const [advancedInsights, setAdvancedInsights] = useState<PurchaseContextType['advancedInsights']>(null);
    const [loading, setLoading] = useState(true);
    const { showServerError } = useSystemState();
    const { shopDetails } = useShop();
    const { hasCapability, loadingCapabilities } = useTenantCapabilities();

    // Memoize isTrialExpired to prevent unnecessary re-calculations
    const isTrialExpired = React.useMemo(() => Boolean(
        shopDetails?.isTrial &&
        shopDetails?.trialEndDate &&
        new Date(shopDetails.trialEndDate).getTime() < new Date().getTime()
    ), [shopDetails?.isTrial, shopDetails?.trialEndDate]);

    const fetchPurchases = useCallback(async () => {
        if (loadingCapabilities) return;
        if (!hasCapability('purchases_basic')) {
            setPurchases([]);
            setLoading(false);
            return;
        }

        if (isTrialExpired) {
            setPurchases([]);
            setLoading(false);
            return;
        }

        const token = localStorage.getItem('token');
        if (!token) {
            setLoading(false);
            return;
        }
        try {
            setLoading(true);
            const res = await fetch(`${API_URL}/purchases`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                // Map backend nested supplier object to flat supplierName for frontend
                const mappedData = data.map((p: { date?: any; dueDate?: any; supplier?: { name?: string; gstin?: string } } & Record<string, unknown>) => {
                    const dateValue = p.date ? new Date(p.date).toISOString() : new Date().toISOString();
                    const dueDateValue = p.dueDate ? new Date(p.dueDate).toISOString() : dateValue;
                    const statusRaw = String(p.status || '').toUpperCase();
                    const status =
                        statusRaw === 'DRAFT' ||
                            statusRaw === 'PENDING' ||
                            statusRaw === 'PAID' ||
                            statusRaw === 'PARTIAL' ||
                            statusRaw === 'UNPAID' ||
                            statusRaw === 'OVERDUE'
                            ? statusRaw
                            : 'UNPAID';

                    return {
                        ...p,
                        date: dateValue,
                        dueDate: dueDateValue,
                        status,
                        supplierName: p.supplier?.name || 'Unknown Supplier',
                        supplierGstin:
                            p.supplier?.gstin ||
                            String((p as Record<string, unknown>).supplierGstinSnapshot || '')
                    };
                });
                setPurchases(mappedData);
            } else {
                const errorData = await res.json().catch(() => ({}));
                if (res.status === 401) {
                    localStorage.removeItem('token');
                    window.location.href = '/auth/login';
                } else if (res.status === 500) {
                    setPurchases([]);
                    showServerError("Unable to load purchase data right now. Please try again.");
                } else {
                    console.warn('Failed to fetch purchases:', res.status, errorData);
                }
            }
        } catch (e) {
            console.warn('Network error fetching purchases', e);
            showServerError("Unable to connect to purchase service.");
        } finally {
            setLoading(false);
        }
    }, [hasCapability, isTrialExpired, loadingCapabilities, showServerError]);

    const fetchAdvancedInsights = useCallback(async () => {
        if (loadingCapabilities || !hasCapability('purchases_advanced')) {
            setAdvancedInsights(null);
            return;
        }

        const token = localStorage.getItem('token');
        if (!token) {
            setAdvancedInsights(null);
            return;
        }

        try {
            const res = await fetch(`${API_URL}/purchases/advanced/insights`, {
                headers: { 'Authorization': `Bearer ${token}` },
            });
            if (res.ok) {
                const data = await res.json();
                setAdvancedInsights(data);
            } else {
                setAdvancedInsights(null);
            }
        } catch {
            setAdvancedInsights(null);
        }
    }, [hasCapability, loadingCapabilities]);

    useEffect(() => {
        if (!loadingCapabilities && hasCapability('purchases_basic') && !isTrialExpired) {
            fetchPurchases();
            if (hasCapability('purchases_advanced')) {
                fetchAdvancedInsights();
            }
        }
    }, [loadingCapabilities, hasCapability, isTrialExpired]);

    // Helper: Decode JWT to get tenantId
    const getTenantId = () => {
        const token = localStorage.getItem('token');
        if (!token) return null;
        try {
            const base64Url = token.split('.')[1];
            const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
            const jsonPayload = decodeURIComponent(atob(base64).split('').map((c) => {
                return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
            }).join(''));
            return JSON.parse(jsonPayload).tenantId;
        } catch {
            return null;
        }
    };

    const addPurchase = async (purchase: Partial<PurchaseInvoice>) => {
        if (!hasCapability('purchases_basic')) {
            showServerError('Purchases module is not enabled for your plan.');
            return false;
        }
        if (isTrialExpired) {
            showServerError("Trial expired. Upgrade your plan to add purchases.");
            return false;
        }
        const token = localStorage.getItem('token');
        const tenantId = getTenantId();

        if (!tenantId) {
            console.error("Tenant ID not found in token");
            showServerError("Authentication Error. Please login again.");
            return false;
        }

        try {
            const res = await fetch(`${API_URL}/purchases`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ ...purchase, tenantId })
            });
            if (res.ok) {
                await fetchPurchases();
                return true;
            }
            const errorPayload = await res.json().catch(() => ({}));
            if (res.status === 401) {
                localStorage.removeItem('token');
                window.location.href = '/auth/login';
            } else if (res.status === 500) {
                showServerError("Unable to save purchase right now. Please try again.");
            } else {
                showServerError(parseApiErrorMessage(errorPayload, 'Failed to save purchase.'));
            }
            return false;
        } catch (e) {
            console.warn('Network error adding purchase', e);
            showServerError("Unable to connect to purchase service.");
            return false;
        }
    };

    const deletePurchase = async (id: string) => {
        if (!hasCapability('purchases_basic')) {
            showServerError('Purchases module is not enabled for your plan.');
            return false;
        }
        if (isTrialExpired) {
            showServerError("Trial expired. Upgrade your plan to modify purchases.");
            return false;
        }
        const token = localStorage.getItem('token');
        try {
            const res = await fetch(`${API_URL}/purchases/${id}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                setPurchases(prev => prev.filter(p => p.id !== id));
                return true;
            }
            if (res.status === 401) {
                localStorage.removeItem('token');
                window.location.href = '/auth/login';
            } else if (res.status === 500) {
                showServerError("Unable to delete purchase right now. Please try again.");
            }
            return false;
        } catch (e) {
            console.warn('Network error deleting purchase', e);
            showServerError("Unable to connect to purchase service.");
            return false;
        }
    };

    const updatePurchase = async (id: string, data: any) => {
        if (!hasCapability('purchases_basic')) {
            showServerError('Purchases module is not enabled for your plan.');
            return false;
        }
        if (isTrialExpired) {
            showServerError("Trial expired.");
            return false;
        }
        const token = localStorage.getItem('token');
        const tenantId = getTenantId();
        try {
            const res = await fetch(`${API_URL}/purchases/${id}`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ ...data, tenantId })
            });
            if (res.ok) {
                await fetchPurchases(); // Refresh list to get updated status/balance
                return true;
            }
            const errorPayload = await res.json().catch(() => ({}));
            showServerError(parseApiErrorMessage(errorPayload, "Failed to update purchase."));
            return false;
        } catch (e) {
            console.error('Network error updating purchase', e);
            showServerError("Unable to connect to service.");
            return false;
        }
    };

    const stats = React.useMemo(() => {
        const now = new Date();
        const startOfToday = new Date(now);
        startOfToday.setHours(0, 0, 0, 0);
        const endOfNextWeek = new Date(startOfToday);
        endOfNextWeek.setDate(startOfToday.getDate() + 7);
        endOfNextWeek.setHours(23, 59, 59, 999);

        return purchases.reduce((acc, p) => {
            const outstanding = p.totalAmount - p.paidAmount;
            acc.totalPayable += outstanding;

            const dueDate = new Date(p.dueDate);
            if (outstanding > 0 && dueDate < now) {
                acc.overdueAmount += outstanding;
            }

            if (outstanding > 0 && dueDate >= startOfToday && dueDate <= endOfNextWeek) {
                acc.billsDueThisWeek += 1;
            }

            return acc;
        }, { totalPayable: 0, overdueAmount: 0, billsDueThisWeek: 0 });
    }, [purchases]);

    return (
        <PurchaseContext.Provider value={{
            purchases,
            loading,
            advancedInsights,
            addPurchase,
            deletePurchase,
            updatePurchase,
            refreshPurchases: fetchPurchases,
            getPurchaseById: (id) => purchases.find(p => p.id === id),
            stats
        }}>
            {children}
        </PurchaseContext.Provider>
    );
};

export const usePurchases = () => {
    const context = useContext(PurchaseContext);
    if (!context) throw new Error('usePurchases must be used within PurchaseProvider');
    return context;
};
