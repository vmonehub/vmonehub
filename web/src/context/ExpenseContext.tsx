'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useSystemState } from './SystemStateContext';
import { useTenantCapabilities } from './TenantCapabilitiesContext';

export interface Expense {
    id: string;
    type: 'GENERAL' | 'SUPPLIER';
    category: string;
    supplierId: string | null;
    amount: number;
    gstAmount: number | null;
    date: string;
    paymentMode: string;
    referenceNo: string | null;
    description: string | null;
    attachmentUrl: string | null;
    supplier?: {
        name: string;
    };
}

interface ExpenseStats {
    total: number;
    thisMonth: number;
    byCategory: { category: string; _sum: { amount: number } }[];
}

export interface TenantExpenseMasterItem {
    id: string;
    expenseMasterId?: string | null;
    category: string;
    description?: string | null;
}

export interface GlobalExpenseMasterItem {
    id: string;
    category: string;
    description?: string | null;
    selected: boolean;
}

interface ExpenseContextType {
    expenses: Expense[];
    expenseMaster: TenantExpenseMasterItem[];
    availableExpenseMaster: GlobalExpenseMasterItem[];
    stats: ExpenseStats | null;
    advancedInsights: {
        gstInputCredit: number;
        paymentModeBreakup: Array<{ paymentMode: string; total: number }>;
        topCategories: Array<{ category: string; total: number }>;
        monthlyTrend: Array<{ month: string; total: number }>;
    } | null;
    loading: boolean;
    addExpense: (data: any) => Promise<void>;
    updateExpense: (id: string, data: any) => Promise<void>;
    deleteExpense: (id: string) => Promise<void>;
    refreshExpenses: (filters?: any) => Promise<void>;
    refreshExpenseMaster: () => Promise<void>;
    refreshAvailableExpenseMaster: () => Promise<void>;
    selectExpenseMaster: (masterIds: string[]) => Promise<void>;
    addExpenseMaster: (data: { category: string; description?: string }) => Promise<void>;
    updateExpenseMaster: (id: string, data: { category?: string; description?: string }) => Promise<void>;
    deleteExpenseMaster: (id: string) => Promise<void>;
}

const ExpenseContext = createContext<ExpenseContextType | undefined>(undefined);

export function ExpenseProvider({ children }: { children: ReactNode }) {
    const [expenses, setExpenses] = useState<Expense[]>([]);
    const [expenseMaster, setExpenseMaster] = useState<TenantExpenseMasterItem[]>([]);
    const [availableExpenseMaster, setAvailableExpenseMaster] = useState<GlobalExpenseMasterItem[]>([]);
    const [stats, setStats] = useState<ExpenseStats | null>(null);
    const [advancedInsights, setAdvancedInsights] = useState<ExpenseContextType['advancedInsights']>(null);
    const [loading, setLoading] = useState(true);
    const { showServerError } = useSystemState();
    const { hasCapability, loadingCapabilities } = useTenantCapabilities();
    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

    const fetchExpenses = async (filters: any = {}) => {
        if (loadingCapabilities) return;
        if (!hasCapability('expenses_basic')) {
            setExpenses([]);
            setStats(null);
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            const token = localStorage.getItem('token');
            if (!token) return;

            const queryParams = new URLSearchParams(filters).toString();
            const res = await fetch(`${API_URL}/expenses?${queryParams}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (res.ok) {
                const data = await res.json();
                setExpenses(data);
            } else if (res.status === 500) {
                showServerError("Failed to fetch expenses from server.");
            }
        } catch (error) {
            console.error('Failed to fetch expenses', error);
            if (!navigator.onLine) {
                // NetworkState will be shown by SystemStateProvider automatically
            } else {
                showServerError();
            }
        } finally {
            setLoading(false);
        }
    };

    const fetchExpenseMaster = async () => {
        if (loadingCapabilities) return;
        if (!hasCapability('expenses_basic')) {
            setExpenseMaster([]);
            return;
        }
        try {
            const token = localStorage.getItem('token');
            if (!token) return;

            const res = await fetch(`${API_URL}/expenses/master`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setExpenseMaster(Array.isArray(data) ? data : []);
            }
        } catch (error) {
            console.error('Failed to fetch expense master', error);
        }
    };

    const fetchAvailableExpenseMaster = async () => {
        if (loadingCapabilities) return;
        if (!hasCapability('expenses_basic')) {
            setAvailableExpenseMaster([]);
            return;
        }
        try {
            const token = localStorage.getItem('token');
            if (!token) return;

            const res = await fetch(`${API_URL}/expenses/master/available`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setAvailableExpenseMaster(Array.isArray(data) ? data : []);
            }
        } catch (error) {
            console.error('Failed to fetch available expense master', error);
        }
    };

    const fetchStats = async () => {
        if (loadingCapabilities || !hasCapability('expenses_basic')) {
            setStats(null);
            return;
        }
        try {
            const token = localStorage.getItem('token');
            if (!token) return;

            const res = await fetch(`${API_URL}/expenses/stats`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (res.ok) {
                const data = await res.json();
                setStats(data);
            }
        } catch (error) {
            console.error('Failed to fetch expense stats', error);
        }
    };

    const fetchAdvancedInsights = async () => {
        if (loadingCapabilities || !hasCapability('expenses_advanced')) {
            setAdvancedInsights(null);
            return;
        }
        try {
            const token = localStorage.getItem('token');
            if (!token) return;

            const res = await fetch(`${API_URL}/expenses/advanced/insights`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (res.ok) {
                const data = await res.json();
                setAdvancedInsights(data);
            } else {
                setAdvancedInsights(null);
            }
        } catch (error) {
            console.error('Failed to fetch advanced expense insights', error);
            setAdvancedInsights(null);
        }
    };

    useEffect(() => {
        fetchExpenses();
        fetchExpenseMaster();
        fetchAvailableExpenseMaster();
        fetchStats();
        fetchAdvancedInsights();
    }, [loadingCapabilities, hasCapability]);

    const addExpense = async (data: any) => {
        if (!hasCapability('expenses_basic')) {
            showServerError('Expenses module is not enabled for your plan.');
            return;
        }
        try {
            const token = localStorage.getItem('token');
            const res = await fetch(`${API_URL}/expenses`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(data)
            });

            if (res.ok) {
                await fetchExpenses();
                await fetchExpenseMaster();
                await fetchStats();
            }
        } catch (error) {
            console.error('Failed to add expense', error);
        }
    };

    const deleteExpense = async (id: string) => {
        if (!hasCapability('expenses_basic')) {
            showServerError('Expenses module is not enabled for your plan.');
            return;
        }
        try {
            const token = localStorage.getItem('token');
            const res = await fetch(`${API_URL}/expenses/${id}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (res.ok) {
                await fetchExpenses();
                await fetchStats();
            }
        } catch (error) {
            console.error('Failed to delete expense', error);
        }
    };

    const updateExpense = async (id: string, data: any) => {
        if (!hasCapability('expenses_basic')) {
            showServerError('Expenses module is not enabled for your plan.');
            return;
        }
        try {
            const token = localStorage.getItem('token');
            const res = await fetch(`${API_URL}/expenses/${id}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(data)
            });

            if (res.ok) {
                await fetchExpenses();
                await fetchExpenseMaster();
                await fetchStats();
            }
        } catch (error) {
            console.error('Failed to update expense', error);
        }
    };

    const selectExpenseMaster = async (masterIds: string[]) => {
        if (!hasCapability('expenses_basic')) {
            showServerError('Expenses module is not enabled for your plan.');
            return;
        }
        try {
            const token = localStorage.getItem('token');
            const res = await fetch(`${API_URL}/expenses/master/select`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ masterIds })
            });
            if (res.ok) {
                await fetchExpenseMaster();
                await fetchAvailableExpenseMaster();
            }
        } catch (error) {
            console.error('Failed to select expense master entries', error);
        }
    };

    const addExpenseMaster = async (data: { category: string; description?: string }) => {
        if (!hasCapability('expenses_basic')) {
            showServerError('Expenses module is not enabled for your plan.');
            return;
        }
        try {
            const token = localStorage.getItem('token');
            const res = await fetch(`${API_URL}/expenses/master`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(data)
            });
            if (res.ok) {
                await fetchExpenseMaster();
                await fetchAvailableExpenseMaster();
            }
        } catch (error) {
            console.error('Failed to create tenant expense master entry', error);
        }
    };

    const updateExpenseMaster = async (id: string, data: { category?: string; description?: string }) => {
        if (!hasCapability('expenses_basic')) {
            showServerError('Expenses module is not enabled for your plan.');
            return;
        }
        try {
            const token = localStorage.getItem('token');
            const res = await fetch(`${API_URL}/expenses/master/${id}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(data)
            });
            if (res.ok) {
                await fetchExpenseMaster();
                await fetchAvailableExpenseMaster();
            }
        } catch (error) {
            console.error('Failed to update tenant expense master entry', error);
        }
    };

    const deleteExpenseMaster = async (id: string) => {
        if (!hasCapability('expenses_basic')) {
            showServerError('Expenses module is not enabled for your plan.');
            return;
        }
        try {
            const token = localStorage.getItem('token');
            const res = await fetch(`${API_URL}/expenses/master/${id}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                await fetchExpenseMaster();
                await fetchAvailableExpenseMaster();
            }
        } catch (error) {
            console.error('Failed to delete tenant expense master entry', error);
        }
    };

    return (
        <ExpenseContext.Provider value={{
            expenses,
            expenseMaster,
            availableExpenseMaster,
            stats,
            advancedInsights,
            loading,
            addExpense,
            updateExpense,
            deleteExpense,
            refreshExpenses: fetchExpenses,
            refreshExpenseMaster: fetchExpenseMaster,
            refreshAvailableExpenseMaster: fetchAvailableExpenseMaster,
            selectExpenseMaster,
            addExpenseMaster,
            updateExpenseMaster,
            deleteExpenseMaster,
        }}>
            {children}
        </ExpenseContext.Provider>
    );
}

export function useExpenses() {
    const context = useContext(ExpenseContext);
    if (context === undefined) {
        throw new Error('useExpenses must be used within an ExpenseProvider');
    }
    return context;
}
