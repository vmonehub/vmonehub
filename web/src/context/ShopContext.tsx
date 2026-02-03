'use client';
import React, { createContext, useContext, useState, useEffect } from 'react';

interface ShopDetails {
    name: string;
    phone: string;
    email: string;
    address: string;
    city: string;
    gstin: string;
    lowStockThreshold: string;
    gstMode: 'inclusive' | 'exclusive';
    paperSize: 'thermal' | 'a4' | 'a5';
    isTrial?: boolean;
    trialEndDate?: string;
}

interface ShopContextType {
    shopDetails: ShopDetails;
    updateShopDetails: (newDetails: Partial<ShopDetails>) => void;
}

const DEFAULT_SHOP: ShopDetails = {
    name: "",
    phone: "",
    email: "",
    address: "",
    city: "",
    gstin: "",
    lowStockThreshold: "10", // Default global threshold
    gstMode: 'exclusive', // Default GST calculation mode
    paperSize: 'thermal' // Default invoice paper size
};

const ShopContext = createContext<ShopContextType | undefined>(undefined);

export function ShopProvider({ children }: { children: React.ReactNode }) {
    const [shopDetails, setShopDetails] = useState<ShopDetails>(DEFAULT_SHOP);
    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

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
        } catch (e) {
            return null;
        }
    };

    // Load from Backend & LocalStorage
    useEffect(() => {
        const loadShop = async () => {
            const token = localStorage.getItem('token');
            const tenantId = getTenantId();

            // First load from localStorage for instant UI
            const saved = localStorage.getItem('vmark_shop_details');
            if (saved) {
                try {
                    setShopDetails(JSON.parse(saved));
                } catch (e) { }
            }

            // Sync with backend
            if (token && tenantId) {
                try {
                    const res = await fetch(`${API_URL}/tenants/${tenantId}`, {
                        headers: { 'Authorization': `Bearer ${token}` }
                    });
                    if (res.ok) {
                        const data = await res.json();
                        const merged = {
                            ...DEFAULT_SHOP,
                            name: data.name || "",
                            phone: data.phone || "",
                            email: data.email || "",
                            address: data.street || "",
                            city: data.city || "",
                            gstin: data.gstin || "",
                            lowStockThreshold: data.businessConfig?.lowStockThreshold?.toString() || "10",
                            gstMode: (data.businessConfig?.gstMode as 'inclusive' | 'exclusive') || 'exclusive',
                            paperSize: (data.businessConfig?.paperSize as 'thermal' | 'a4' | 'a5') || 'thermal',
                            isTrial: data.isTrial,
                            trialEndDate: data.trialEndDate
                        };
                        setShopDetails(merged);
                        localStorage.setItem('vmark_shop_details', JSON.stringify(merged));
                    }
                } catch (e) {
                    console.error("Backend sync failed", e);
                }
            }
        };
        loadShop();
    }, []);

    const updateShopDetails = async (newDetails: Partial<ShopDetails>) => {
        const token = localStorage.getItem('token');
        const tenantId = getTenantId();

        setShopDetails(prev => {
            const updated = { ...prev, ...newDetails };
            localStorage.setItem('vmark_shop_details', JSON.stringify(updated));
            return updated;
        });

        // Sync to backend if possible
        if (token && tenantId) {
            try {
                // Update Tenant Record
                await fetch(`${API_URL}/tenants/${tenantId}`, {
                    method: 'PATCH',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        name: newDetails.name,
                        phone: newDetails.phone,
                        email: newDetails.email,
                        street: newDetails.address,
                        city: newDetails.city,
                        businessConfig: {
                            lowStockThreshold: newDetails.lowStockThreshold,
                            gstMode: newDetails.gstMode,
                            paperSize: newDetails.paperSize
                        }
                    })
                });
            } catch (e) {
                console.error("Failed to sync settings to backend", e);
            }
        }
    };

    return (
        <ShopContext.Provider value={{ shopDetails, updateShopDetails }}>
            {children}
        </ShopContext.Provider>
    );
}

export const useShop = () => {
    const context = useContext(ShopContext);
    if (!context) {
        throw new Error('useShop must be used within a ShopProvider');
    }
    return context;
};
