'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback, useMemo } from 'react';
import { useSystemState } from './SystemStateContext';
import { useShop } from './ShopContext';
import { useTenantCapabilities } from './TenantCapabilitiesContext';

interface Supplier {
    id: string;
    name: string;
    phone: string | null;
    email: string | null;
    gstin: string | null;
    address: string | null;
    pan?: string | null;
    stateCode?: string | null;
    stateName?: string | null;
    contactPerson?: string | null;
    bankName?: string | null;
    accountNumber?: string | null;
    ifscCode?: string | null;
    paymentDays?: number | null;
    isActive?: boolean;
    createdAt: string;
}

interface SupplierContextType {
    suppliers: Supplier[];
    loading: boolean;
    error: string | null;
    addSupplier: (data: Omit<Supplier, 'id' | 'createdAt'>) => Promise<void>;
    addBulkSuppliers: (suppliers: Omit<Supplier, 'id' | 'createdAt'>[]) => Promise<void>;
    updateSupplier: (id: string, data: Partial<Supplier>) => Promise<void>;
    deleteSupplier: (id: string) => Promise<void>;
    deleteBulkSuppliers: (ids: string[]) => Promise<void>;
    refreshSuppliers: () => Promise<void>;
}

const SupplierContext = createContext<SupplierContextType | undefined>(undefined);

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export function SupplierProvider({ children }: { children: ReactNode }) {
    const [suppliers, setSuppliers] = useState<Supplier[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const { showServerError } = useSystemState();
    const { shopDetails } = useShop();
    const { hasCapability, loadingCapabilities } = useTenantCapabilities();

    const isTrialExpired = useMemo(() => Boolean(
        shopDetails?.isTrial &&
        shopDetails?.trialEndDate &&
        new Date(shopDetails.trialEndDate).getTime() < new Date().getTime()
    ), [shopDetails?.isTrial, shopDetails?.trialEndDate]);

    const getToken = () => localStorage.getItem('token');

    const fetchSuppliers = useCallback(async () => {
        if (loadingCapabilities) return;
        if (!hasCapability('contacts_basic')) {
            setSuppliers([]);
            setError(null);
            setLoading(false);
            return;
        }

        if (isTrialExpired) {
            setSuppliers([]);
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
            const res = await fetch(`${API_URL}/suppliers`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (res.ok) {
                const data = await res.json();
                setSuppliers(data);
                setError(null);
            } else {
                const errorData = await res.json().catch(() => ({}));
                if (res.status === 401) {
                    // Token expired or invalid - redirect to login
                    localStorage.removeItem('token');
                    window.location.href = '/auth/login';
                } else if (res.status === 500) {
                    setSuppliers([]);
                    setError("Unable to load suppliers right now. Please try again.");
                } else {
                    console.warn('Failed to fetch suppliers:', res.status, errorData);
                    setError("Failed to load suppliers. Please try again.");
                }
            }
        } catch (e) {
            console.warn('Network error fetching suppliers', e);
            setError("Unable to connect to supplier service.");
        } finally {
            setLoading(false);
        }
    }, [hasCapability, isTrialExpired, loadingCapabilities, showServerError]);

    useEffect(() => {
        // Initial fetch
        fetchSuppliers();

        // Optional: Re-fetch on potential token changes if needed
        // Since we don't have a formal auth context that exposes the token, 
        // we rely on children components calling refresh if they suspect a change,
        // or the initial mount of the portal layout which happens after login.
    }, [fetchSuppliers]);

    const addSupplier = async (data: any) => {
        if (!hasCapability('contacts_basic')) {
            showServerError('Contacts module is not enabled for your plan.');
            return;
        }
        try {
            const token = localStorage.getItem('token');
            const res = await fetch(`${API_URL}/suppliers`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(data)
            });

            if (res.ok) {
                await fetchSuppliers();
            }
        } catch (error) {
            console.error('Failed to add supplier', error);
        }
    };

    const addBulkSuppliers = async (newSuppliers: any[]) => {
        if (!hasCapability('contacts_bulk_import')) {
            showServerError('Bulk import requires Contacts Pro Pack.');
            return;
        }
        try {
            const token = localStorage.getItem('token');
            const res = await fetch(`${API_URL}/suppliers/bulk`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(newSuppliers)
            });
            if (res.ok) {
                await fetchSuppliers();
            }
        } catch (error) {
            console.error('Bulk add failed', error);
        }
    };

    const updateSupplier = async (id: string, data: any) => {
        if (!hasCapability('contacts_basic')) {
            showServerError('Contacts module is not enabled for your plan.');
            return;
        }
        try {
            const token = localStorage.getItem('token');
            const res = await fetch(`${API_URL}/suppliers/${id}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(data)
            });

            if (res.ok) {
                await fetchSuppliers();
            }
        } catch (error) {
            console.error('Failed to update supplier', error);
        }
    };

    const deleteSupplier = async (id: string) => {
        if (!hasCapability('contacts_basic')) {
            showServerError('Contacts module is not enabled for your plan.');
            return;
        }
        try {
            const token = localStorage.getItem('token');
            const res = await fetch(`${API_URL}/suppliers/${id}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (res.ok) {
                setSuppliers(prev => prev.filter(s => s.id !== id));
            }
        } catch (error) {
            console.error('Failed to delete supplier', error);
        }
    };

    const deleteBulkSuppliers = async (ids: string[]) => {
        if (!hasCapability('contacts_basic')) {
            showServerError('Contacts module is not enabled for your plan.');
            return;
        }
        try {
            const token = localStorage.getItem('token');
            const res = await fetch(`${API_URL}/suppliers/bulk-delete`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ ids })
            });
            if (res.ok) {
                setSuppliers(prev => prev.filter(s => !ids.includes(s.id)));
            }
        } catch (e) {
            console.error(e);
        }
    };

    return (
        <SupplierContext.Provider value={{
            suppliers,
            loading,
            error,
            addSupplier,
            addBulkSuppliers,
            updateSupplier,
            deleteSupplier,
            deleteBulkSuppliers,
            refreshSuppliers: fetchSuppliers
        }}>
            {children}
        </SupplierContext.Provider>
    );
}

export function useSuppliers() {
    const context = useContext(SupplierContext);
    if (context === undefined) {
        throw new Error('useSuppliers must be used within a SupplierProvider');
    }
    return context;
}
