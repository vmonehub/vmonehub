'use client';

import React, {
    createContext,
    useContext,
    useEffect,
    useRef,
    useState,
    type ReactNode,
} from 'react';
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

export interface ExpenseListFilters {
    type?: string;
    supplierId?: string;
    category?: string;
    paymentMode?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
    page?: number;
    limit?: number;
    paginated?: boolean;
}

export interface ExpensePagination {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
}

export interface ExpenseListSummary {
    totalRecords: number;
    baseAmount: number;
    gstAmount: number;
    grossAmount: number;
    categoriesTracked: number;
    paymentModesTracked: number;
    paymentModeBreakup: Array<{
        paymentMode: string;
        total: number;
        count: number;
    }>;
    topCategory: {
        category: string;
        total: number;
    } | null;
    generalExpenseCount: number;
    supplierExpenseCount: number;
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
    expenseFilters: ExpenseListFilters;
    expensePagination: ExpensePagination;
    expenseSummary: ExpenseListSummary | null;
    loading: boolean;
    addExpense: (data: any) => Promise<void>;
    updateExpense: (id: string, data: any) => Promise<void>;
    deleteExpense: (id: string) => Promise<void>;
    refreshExpenses: (filters?: ExpenseListFilters) => Promise<void>;
    refreshExpenseMaster: () => Promise<void>;
    refreshAvailableExpenseMaster: () => Promise<void>;
    selectExpenseMaster: (masterIds: string[]) => Promise<void>;
    addExpenseMaster: (data: { category: string; description?: string }) => Promise<void>;
    updateExpenseMaster: (id: string, data: { category?: string; description?: string }) => Promise<void>;
    deleteExpenseMaster: (id: string) => Promise<void>;
}

const ExpenseContext = createContext<ExpenseContextType | undefined>(undefined);

const DEFAULT_LIMIT = 12;
const DEFAULT_EXPENSE_FILTERS: ExpenseListFilters = {
    page: 1,
    limit: DEFAULT_LIMIT,
    paginated: true,
};

const DEFAULT_EXPENSE_PAGINATION: ExpensePagination = {
    page: 1,
    limit: DEFAULT_LIMIT,
    total: 0,
    totalPages: 1,
};

export function ExpenseProvider({ children }: { children: ReactNode }) {
    const [expenses, setExpenses] = useState<Expense[]>([]);
    const [expenseMaster, setExpenseMaster] = useState<TenantExpenseMasterItem[]>([]);
    const [availableExpenseMaster, setAvailableExpenseMaster] = useState<GlobalExpenseMasterItem[]>([]);
    const [stats, setStats] = useState<ExpenseStats | null>(null);
    const [advancedInsights, setAdvancedInsights] = useState<ExpenseContextType['advancedInsights']>(null);
    const [expenseFilters, setExpenseFilters] = useState<ExpenseListFilters>(DEFAULT_EXPENSE_FILTERS);
    const [expensePagination, setExpensePagination] = useState<ExpensePagination>(DEFAULT_EXPENSE_PAGINATION);
    const [expenseSummary, setExpenseSummary] = useState<ExpenseListSummary | null>(null);
    const [loading, setLoading] = useState(true);
    const requestIdRef = useRef(0);
    const { showServerError } = useSystemState();
    const { hasCapability, loadingCapabilities } = useTenantCapabilities();
    const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

    const normalizeFilters = (filters: ExpenseListFilters = {}): ExpenseListFilters => {
        const merged: ExpenseListFilters = {
            ...DEFAULT_EXPENSE_FILTERS,
            ...filters,
        };

        const page = Number.parseInt(String(merged.page ?? DEFAULT_EXPENSE_FILTERS.page), 10);
        const limit = Number.parseInt(String(merged.limit ?? DEFAULT_LIMIT), 10);

        return {
            ...merged,
            search: String(merged.search || '').trim() || undefined,
            type: String(merged.type || '').trim() || undefined,
            supplierId: String(merged.supplierId || '').trim() || undefined,
            category: String(merged.category || '').trim() || undefined,
            paymentMode: String(merged.paymentMode || '').trim() || undefined,
            startDate: String(merged.startDate || '').trim() || undefined,
            endDate: String(merged.endDate || '').trim() || undefined,
            page: Number.isFinite(page) && page > 0 ? page : DEFAULT_EXPENSE_FILTERS.page,
            limit: Number.isFinite(limit) && limit > 0 ? limit : DEFAULT_LIMIT,
            paginated: merged.paginated !== false,
        };
    };

    const buildExpenseQuery = (filters: ExpenseListFilters) => {
        const params = new URLSearchParams();

        if (filters.type) params.set('type', filters.type);
        if (filters.supplierId) params.set('supplierId', filters.supplierId);
        if (filters.category) params.set('category', filters.category);
        if (filters.paymentMode) params.set('paymentMode', filters.paymentMode);
        if (filters.search) params.set('search', filters.search);
        if (filters.startDate) params.set('startDate', filters.startDate);
        if (filters.endDate) params.set('endDate', filters.endDate);
        if (filters.page) params.set('page', String(filters.page));
        if (filters.limit) params.set('limit', String(filters.limit));
        if (filters.paginated) params.set('paginated', 'true');

        return params.toString();
    };

    const fetchExpenses = async (filters: ExpenseListFilters = {}) => {
        if (loadingCapabilities) return;
        if (!hasCapability('expenses_basic')) {
            setExpenses([]);
            setStats(null);
            setExpenseSummary(null);
            setExpensePagination(DEFAULT_EXPENSE_PAGINATION);
            setLoading(false);
            return;
        }

        const nextFilters = normalizeFilters({ ...expenseFilters, ...filters });
        setExpenseFilters(nextFilters);
        setLoading(true);
        const requestId = requestIdRef.current + 1;
        requestIdRef.current = requestId;

        try {
            const token = localStorage.getItem('token');
            if (!token) {
                if (requestId === requestIdRef.current) {
                    setLoading(false);
                }
                return;
            }

            const query = buildExpenseQuery(nextFilters);
            const res = await fetch(`${API_URL}/expenses?${query}`, {
                headers: { Authorization: `Bearer ${token}` },
            });

            if (requestId !== requestIdRef.current) {
                return;
            }

            if (res.ok) {
                const data = await res.json();

                if (Array.isArray(data)) {
                    setExpenses(data);
                    setExpensePagination({
                        page: 1,
                        limit: data.length || nextFilters.limit || DEFAULT_LIMIT,
                        total: data.length,
                        totalPages: 1,
                    });
                    setExpenseSummary(null);
                } else {
                    const list = Array.isArray(data?.items) ? data.items : [];
                    setExpenses(list);
                    setExpensePagination({
                        page: Number(data?.pagination?.page || nextFilters.page || 1),
                        limit: Number(data?.pagination?.limit || nextFilters.limit || DEFAULT_LIMIT),
                        total: Number(data?.pagination?.total || list.length),
                        totalPages: Number(data?.pagination?.totalPages || 1),
                    });
                    setExpenseSummary(data?.summary || null);
                }
            } else if (res.status === 500) {
                showServerError('Failed to fetch expenses from server.');
            }
        } catch (error) {
            console.error('Failed to fetch expenses', error);
            if (!navigator.onLine) {
                // NetworkState will be shown by SystemStateProvider automatically
            } else {
                showServerError();
            }
        } finally {
            if (requestId === requestIdRef.current) {
                setLoading(false);
            }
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
                headers: { Authorization: `Bearer ${token}` },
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
                headers: { Authorization: `Bearer ${token}` },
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
                headers: { Authorization: `Bearer ${token}` },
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
                headers: { Authorization: `Bearer ${token}` },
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
        if (!loadingCapabilities && hasCapability('expenses_basic')) {
            void fetchExpenses(DEFAULT_EXPENSE_FILTERS);
            void fetchExpenseMaster();
            void fetchAvailableExpenseMaster();
            void fetchStats();
            if (hasCapability('expenses_advanced')) {
                void fetchAdvancedInsights();
            }
            return;
        }

        if (!loadingCapabilities) {
            setLoading(false);
        }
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
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify(data),
            });

            if (res.ok) {
                await fetchExpenses({ ...expenseFilters, page: 1 });
                await fetchExpenseMaster();
                await fetchStats();
                if (hasCapability('expenses_advanced')) {
                    await fetchAdvancedInsights();
                }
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
                headers: { Authorization: `Bearer ${token}` },
            });

            if (res.ok) {
                await fetchExpenses(expenseFilters);
                await fetchStats();
                if (hasCapability('expenses_advanced')) {
                    await fetchAdvancedInsights();
                }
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
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify(data),
            });

            if (res.ok) {
                await fetchExpenses(expenseFilters);
                await fetchExpenseMaster();
                await fetchStats();
                if (hasCapability('expenses_advanced')) {
                    await fetchAdvancedInsights();
                }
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
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ masterIds }),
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
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify(data),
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
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify(data),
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
                headers: { Authorization: `Bearer ${token}` },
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
        <ExpenseContext.Provider
            value={{
                expenses,
                expenseMaster,
                availableExpenseMaster,
                stats,
                advancedInsights,
                expenseFilters,
                expensePagination,
                expenseSummary,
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
            }}
        >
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
