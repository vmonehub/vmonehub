'use client';
import React, { createContext, useContext, useState, useEffect } from 'react';

interface ShopDetails {
    name: string;
    phone: string;
    email: string;
    address: string;
    city: string;
    gstin: string;
}

// ... existing code ...

const DEFAULT_SHOP: ShopDetails = {
    name: "Krishna Provision Store",
    phone: "+91 98765 43210",
    email: "contact@krishnastores.com",
    address: "12, Gandhi Road, T. Nagar",
    city: "Chennai - 600017",
    gstin: "33AAAAA0000A1Z5"
};

const ShopContext = createContext<ShopContextType | undefined>(undefined);

export function ShopProvider({ children }: { children: React.ReactNode }) {
    const [shopDetails, setShopDetails] = useState<ShopDetails>(DEFAULT_SHOP);

    // Load from LocalStorage on mount
    useEffect(() => {
        const saved = localStorage.getItem('vmark_shop_details');
        if (saved) {
            try {
                setShopDetails(JSON.parse(saved));
            } catch (e) {
                console.error("Failed to parse shop details", e);
            }
        }
    }, []);

    const updateShopDetails = (newDetails: Partial<ShopDetails>) => {
        setShopDetails(prev => {
            const updated = { ...prev, ...newDetails };
            localStorage.setItem('vmark_shop_details', JSON.stringify(updated));
            return updated;
        });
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
