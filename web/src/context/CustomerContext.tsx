'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';

export interface Customer {
    id: string; // Changed to string for UUID
    name: string;
    phone: string;
    email?: string;
    address?: string;
    gstin?: string;
}

interface CustomerContextType {
    customers: Customer[];
    addCustomer: (customer: Omit<Customer, 'id'>) => Promise<void>;
    addBulkCustomers: (customers: Omit<Customer, 'id'>[]) => Promise<void>;
    deleteCustomer: (id: string) => Promise<void>;
    deleteBulkCustomers: (ids: string[]) => Promise<void>;
    loading: boolean;
}

const CustomerContext = createContext<CustomerContextType | undefined>(undefined);

export function CustomerProvider({ children }: { children: ReactNode }) {
    const [customers, setCustomers] = useState<Customer[]>([]);
    const [loading, setLoading] = useState(true);
    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

    const getToken = () => localStorage.getItem('token');

    const fetchCustomers = async () => {
        const token = getToken();
        if (!token) return;

        try {
            const res = await fetch(`${API_URL}/customers`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                setCustomers(await res.json());
            }
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCustomers();
    }, []);

    const addCustomer = async (newCustomer: Omit<Customer, 'id'>) => {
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

    const addBulkCustomers = async (newCustomers: Omit<Customer, 'id'>[]) => {
        const token = getToken();
        if (!token) return;

        try {
            const res = await fetch(`${API_URL}/customers/bulk`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(newCustomers)
            });
            if (res.ok) {
                fetchCustomers();
            }
        } catch (e) {
            console.error(e);
        }
    };

    const deleteCustomer = async (id: string) => {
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
        <CustomerContext.Provider value={{ customers, addCustomer, addBulkCustomers, deleteCustomer, deleteBulkCustomers, loading }}>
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
