'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { useSystemState } from './SystemStateContext';
import { useShop } from './ShopContext';
import { useTenantCapabilities } from './TenantCapabilitiesContext';

export interface Customer {
    id: string; // Changed to string for UUID
    name: string;
    phone: string;
    customerCode?: string;
    email?: string;
    billing?: string;
    delivery?: string;
    gstin?: string;
    pan?: string;
    stateCode?: string;
    stateName?: string;
    creditLimit?: number | string;
    paymentDays?: number | string;
    defaultBillDiscountType?: 'NONE' | 'PERCENT' | 'AMOUNT';
    defaultBillDiscountValue?: number | string;
    isActive?: boolean;
    totalOutstanding?: number;
    totalCreditBalance?: number;
    ledgerAdvanceBalance?: number;
    totalUsableCredits?: number;
    totalAvailableCredit?: number;
    nextDueDate?: string;
    contactPerson?: string;
    bankName?: string;
    accountNumber?: string;
    ifscCode?: string;
    registrationType?: string;
}

interface CustomerContextType {
    customers: Customer[];
    error: string | null;
    addCustomer: (customer: Omit<Customer, 'id'>) => Promise<void>;
    updateCustomer: (id: string, customer: Omit<Customer, 'id'>) => Promise<void>;
    addBulkCustomers: (customers: Omit<Customer, 'id'>[]) => Promise<{ createdCount: number; reusedCount: number; totalProcessed: number }>;
    deleteCustomer: (id: string) => Promise<void>;
    deleteBulkCustomers: (ids: string[]) => Promise<void>;
    refreshCustomers: () => Promise<void>;
    loading: boolean;
}

const CustomerContext = createContext<CustomerContextType | undefined>(undefined);

const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

export function CustomerProvider({ children }: { children: ReactNode }) {
    const [customers, setCustomers] = useState<Customer[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const { showServerError } = useSystemState();
    const { shopDetails } = useShop();
    const { hasCapability, loadingCapabilities } = useTenantCapabilities();

    const isTrialExpired = React.useMemo(() => Boolean(
        shopDetails?.isTrial &&
        shopDetails?.trialEndDate &&
        new Date(shopDetails.trialEndDate).getTime() < new Date().getTime()
    ), [shopDetails?.isTrial, shopDetails?.trialEndDate]);

    const getToken = () => localStorage.getItem('token');

    const fetchCustomers = useCallback(async () => {
        if (loadingCapabilities) return;
        if (!hasCapability('contacts_basic')) {
            setCustomers([]);
            setError(null);
            setLoading(false);
            return;
        }

        if (isTrialExpired) {
            setCustomers([]);
            setError(null);
            setLoading(false);
            return;
        }

        const token = getToken();
        if (!token) {
            setError(null);
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            setError(null);
            const res = await fetch(`${API_URL}/customers`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                setCustomers(await res.json());
                setError(null);
            } else {
                const errorData = await res.json().catch(() => ({}));
                if (res.status === 401) {
                    // Token expired or invalid - redirect to login
                    localStorage.removeItem('token');
                    window.location.href = '/auth/login';
                } else if (res.status === 500) {
                    setCustomers([]);
                    setError("Unable to load customers right now. Please try again.");
                } else {
                    console.warn('Failed to fetch customers:', res.status, errorData);
                    setError("Failed to load customers. Please try again.");
                }
            }
        } catch (e) {
            console.warn('Network error fetching customers', e);
            setError("Unable to connect to customer service.");
        } finally {
            setLoading(false);
        }
    }, [hasCapability, isTrialExpired, loadingCapabilities, showServerError]);

    useEffect(() => {
        if (!loadingCapabilities && hasCapability('contacts_basic') && !isTrialExpired) {
            fetchCustomers();
        }
    }, [loadingCapabilities, hasCapability, isTrialExpired]);

    const addCustomer = async (newCustomer: Omit<Customer, 'id'>) => {
        if (!hasCapability('contacts_basic')) {
            showServerError('Contacts module is not enabled for your plan.');
            return;
        }
        if (isTrialExpired) {
            showServerError('Trial expired. Upgrade your plan to add customers.');
            return;
        }
        const token = getToken();
        if (!token) { alert("Please login again"); return; }

        try {
            const res = await fetch(`${API_URL}/customers`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(newCustomer)
            });
            if (res.ok) {
                const saved = await res.json();
                setCustomers(prev => [saved, ...prev]);
            } else {
                alert("Failed to save customer");
            }
        } catch (e) {
            console.error(e);
            alert("Error saving customer");
        }
    };

    const updateCustomer = async (id: string, updatedCustomer: Omit<Customer, 'id'>) => {
        if (!hasCapability('contacts_basic')) {
            showServerError('Contacts module is not enabled for your plan.');
            return;
        }
        if (isTrialExpired) {
            showServerError('Trial expired. Upgrade your plan to modify customer records.');
            return;
        }
        const token = getToken();
        if (!token) { alert("Please login again"); return; }

        try {
            const res = await fetch(`${API_URL}/customers/${id}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(updatedCustomer)
            });
            if (res.ok) {
                const saved = await res.json();
                setCustomers(prev => prev.map(customer => customer.id === id ? saved : customer));
            } else {
                alert("Failed to update customer");
            }
        } catch (e) {
            console.error(e);
            alert("Error updating customer");
        }
    };

    const addBulkCustomers = async (newCustomers: Omit<Customer, 'id'>[]) => {
        if (!hasCapability('contacts_bulk_import')) {
            showServerError('Bulk import requires Contacts Pro Pack.');
            throw new Error('Bulk import requires Contacts Pro Pack.');
        }
        if (isTrialExpired) {
            showServerError('Trial expired. Upgrade your plan to import customers.');
            throw new Error('Trial expired. Upgrade your plan to import customers.');
        }
        const token = getToken();
        if (!token) throw new Error('Please login again');

        const res = await fetch(`${API_URL}/customers/bulk`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(newCustomers)
        });
        if (!res.ok) {
            const raw = await res.text();
            throw new Error(raw || `Failed to import customers (HTTP ${res.status})`);
        }

        const summary = await res.json();
        await fetchCustomers();
        return {
            createdCount: Number(summary?.createdCount || 0),
            reusedCount: Number(summary?.reusedCount || 0),
            totalProcessed: Number(summary?.totalProcessed || newCustomers.length),
        };
    };

    const deleteCustomer = async (id: string) => {
        if (!hasCapability('contacts_basic')) {
            showServerError('Contacts module is not enabled for your plan.');
            return;
        }
        if (isTrialExpired) {
            showServerError('Trial expired. Upgrade your plan to modify customer records.');
            return;
        }
        const token = getToken();
        try {
            const res = await fetch(`${API_URL}/customers/${id}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                setCustomers(prev => prev.filter(c => c.id !== id));
            }
        } catch (e) {
            console.error(e);
        }
    };
    const deleteBulkCustomers = async (ids: string[]) => {
        if (!hasCapability('contacts_basic')) {
            showServerError('Contacts module is not enabled for your plan.');
            return;
        }
        if (isTrialExpired) {
            showServerError('Trial expired. Upgrade your plan to modify customer records.');
            return;
        }
        const token = getToken();
        if (!token) return;

        try {
            const res = await fetch(`${API_URL}/customers/bulk-delete`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ ids })
            });
            if (res.ok) {
                setCustomers(prev => prev.filter(c => !ids.includes(c.id)));
            } else {
                alert("Failed to delete customers");
            }
        } catch (e) {
            console.error(e);
            alert("Error deleting customers");
        }
    };


    return (
        <CustomerContext.Provider value={{
            customers,
            error,
            addCustomer,
            updateCustomer,
            addBulkCustomers,
            deleteCustomer,
            deleteBulkCustomers,
            loading,
            refreshCustomers: fetchCustomers
        }}>
            {children}
        </CustomerContext.Provider>
    );
}

export function useCustomers() {
    const context = useContext(CustomerContext);
    if (context === undefined) {
        throw new Error('useCustomers must be used within a CustomerProvider');
    }
    return context;
}
