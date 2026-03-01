'use client';
import React, { createContext, useContext, useState, useEffect } from 'react';
import { useSystemState } from './SystemStateContext';
import {
    normalizeGstRate,
    normalizeGstRates,
    resolveDefaultGstRate
} from '@/utils/gstRates';

interface ShopDetails {
    name: string;
    phone: string;
    email: string;
    address: string;
    city: string;
    pincode?: string;
    state?: string;
    stateCode?: string;
    gstin: string;
    lowStockThreshold: string;
    gstMode: 'inclusive' | 'exclusive';
    paperSize: 'thermal' | 'a4' | 'a5';
    isTrial?: boolean;
    trialEndDate?: string;
    defaultDeliveryCharge?: string;
    defaultHandlingCharge?: string;
    customCharges?: CustomCharge[];
    gstRates: number[];
    defaultGstRate: number;
    defaultGstRateSecondary?: number | null;
    inventoryCostingMethod: 'MOVING_AVERAGE' | 'STANDARD_COST' | 'FIFO' | 'FEFO' | 'BATCH_LOT';
    allowNegativeStock: boolean;
    allowDecimalQty: boolean;
    bankDetails?: {
        bankName: string;
        accountNumber: string;
        ifscCode: string;
        branchName: string;
    };
}

export interface CustomCharge {
    id: string;
    name: string;
    amount: string;
    gstRate: number;
    enabled: boolean;
}

interface ShopContextType {
    shopDetails: ShopDetails;
    updateShopDetails: (newDetails: Partial<ShopDetails>) => Promise<void>;
    fetchShopDetails: () => Promise<void>;
}

const DEFAULT_SHOP: ShopDetails = {
    name: "",
    phone: "",
    email: "",
    address: "",
    city: "",
    pincode: "",
    state: "",
    stateCode: "",
    gstin: "",
    lowStockThreshold: "10", // Default global threshold
    gstMode: 'exclusive', // Default GST calculation mode
    paperSize: 'thermal', // Default invoice paper size
    defaultDeliveryCharge: "0",
    defaultHandlingCharge: "0",
    customCharges: [],
    gstRates: [],
    defaultGstRate: 0,
    defaultGstRateSecondary: null,
    inventoryCostingMethod: 'MOVING_AVERAGE',
    allowNegativeStock: false,
    allowDecimalQty: true,
    bankDetails: {
        bankName: '',
        accountNumber: '',
        ifscCode: '',
        branchName: ''
    }
};

function normalizeInventoryCostingMethod(value: unknown): 'MOVING_AVERAGE' | 'STANDARD_COST' | 'FIFO' | 'FEFO' | 'BATCH_LOT' {
    const normalized = String(value || '')
        .trim()
        .toUpperCase()
        .replace(/[\s-]+/g, '_');
    if (normalized === 'FIFO') return 'FIFO';
    if (normalized === 'FEFO') return 'FEFO';
    if (normalized === 'BATCH_LOT') return 'BATCH_LOT';
    if (normalized === 'STANDARD_COST') return 'STANDARD_COST';
    return 'MOVING_AVERAGE';
}

function parseChargeAmount(value: unknown): string {
    if (typeof value === 'number' && Number.isFinite(value)) {
        return value >= 0 ? value.toFixed(2) : '0';
    }
    const normalized = String(value ?? '')
        .replace(/,/g, '')
        .replace(/[^\d.-]/g, '');
    const parsed = Number(normalized);
    if (!Number.isFinite(parsed) || parsed < 0) return '0';
    return parsed.toFixed(2);
}

function normalizeCustomCharges(
    rawCharges: unknown,
    fallbackGstRate: number,
): CustomCharge[] {
    if (!Array.isArray(rawCharges)) return [];
    return rawCharges.slice(0, 5).map((rawCharge: any, index: number) => {
        const amountSource =
            rawCharge?.amount ??
            rawCharge?.value ??
            rawCharge?.chargeAmount ??
            rawCharge?.charge ??
            rawCharge?.price ??
            0;
        const gstSource =
            rawCharge?.gstRate ??
            rawCharge?.taxRate ??
            rawCharge?.gst ??
            fallbackGstRate;
        const nameSource =
            rawCharge?.name ??
            rawCharge?.label ??
            rawCharge?.title ??
            rawCharge?.description ??
            `Charge ${index + 1}`;
        return {
            id: String(rawCharge?.id || `charge-${index + 1}`),
            name: String(nameSource || `Charge ${index + 1}`),
            amount: parseChargeAmount(amountSource),
            gstRate: Number.isFinite(Number(gstSource))
                ? Number(gstSource)
                : fallbackGstRate,
            enabled: Boolean(rawCharge?.enabled ?? true)
        };
    });
}

const ShopContext = createContext<ShopContextType | undefined>(undefined);

function isNetworkFetchError(error: unknown): boolean {
    if (error instanceof TypeError) return true;
    const message = (error as { message?: string } | undefined)?.message?.toLowerCase() || '';
    return (
        message.includes('failed to fetch') ||
        message.includes('networkerror') ||
        message.includes('load failed')
    );
}

export function ShopProvider({ children }: { children: React.ReactNode }) {
    const [shopDetails, setShopDetails] = useState<ShopDetails>(DEFAULT_SHOP);
    const { showServerError } = useSystemState();
    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
    const shopStorageKey = (tenantId: string) => `vmark_shop_details:${tenantId}`;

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

    const fetchShopDetails = async () => {
        const token = localStorage.getItem('token');
        const tenantId = getTenantId();

        // First load from tenant-scoped localStorage for instant UI.
        // This prevents temporary wrong-name flicker between different tenant accounts.
        if (tenantId) {
            const saved = localStorage.getItem(shopStorageKey(tenantId));
            if (saved) {
                try {
                    setShopDetails(JSON.parse(saved));
                } catch (e) { }
            }
        }

        // Sync with backend
        if (token && tenantId) {
            try {
                const res = await fetch(`${API_URL}/tenants/${tenantId}`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                if (res.ok) {
                    const data = await res.json();

                    if (!data) {
                        console.warn('Tenant not found for ID:', tenantId);
                        // Optional: Logout if tenant is invalid?
                        // localStorage.removeItem('token');
                        // window.location.href = '/auth/login';
                        return;
                    }

                    const gstRates = normalizeGstRates(data.businessConfig?.gstRates);
                    const defaultGstRate = resolveDefaultGstRate(
                        gstRates,
                        data.businessConfig?.defaultGstRate
                    );
                    const parsedSecondary = normalizeGstRate(
                        data.businessConfig?.defaultGstRateSecondary
                    );
                    const defaultGstRateSecondary = parsedSecondary !== null
                        && parsedSecondary !== defaultGstRate
                        && gstRates.includes(parsedSecondary)
                        ? parsedSecondary
                        : null;

                    const merged = {
                        ...DEFAULT_SHOP,
                        name: data.name || "",
                        phone: data.phone || "",
                        email: data.email || "",
                        address: data.street || "",
                        city: data.city || "",
                        pincode: data.pincode || "",
                        state: data.state || "",
                        stateCode: data.stateCode || "",
                        gstin: data.gstin || "",
                        lowStockThreshold: data.businessConfig?.lowStockThreshold?.toString() || "10",
                        gstMode: (data.businessConfig?.gstMode as 'inclusive' | 'exclusive') || 'exclusive',
                        paperSize: (data.businessConfig?.paperSize as 'thermal' | 'a4' | 'a5') || 'thermal',
                        defaultDeliveryCharge: data.businessConfig?.deliveryCharge?.toString() || "0",
                        defaultHandlingCharge: data.businessConfig?.handlingCharge?.toString() || "0",
                        inventoryCostingMethod: normalizeInventoryCostingMethod(
                            data.businessConfig?.inventoryCostingMethod
                        ),
                        allowNegativeStock: Boolean(data.businessConfig?.allowNegativeStock),
                        allowDecimalQty:
                            data.businessConfig?.allowDecimalQty === undefined
                                ? true
                                : Boolean(data.businessConfig?.allowDecimalQty),
                        bankDetails: data.businessConfig?.bankDetails || {
                            bankName: '',
                            accountNumber: '',
                            ifscCode: '',
                            branchName: ''
                        },
                        gstRates,
                        defaultGstRate,
                        defaultGstRateSecondary,
                        customCharges: normalizeCustomCharges(
                            data.businessConfig?.customCharges,
                            defaultGstRate
                        ),
                        isTrial: data.isTrial,
                        trialEndDate: data.trialEndDate
                    };
                    setShopDetails(merged);
                    localStorage.setItem(shopStorageKey(tenantId), JSON.stringify(merged));
                } else {
                    if (res.status === 404) {
                        console.error("Tenant not found (404)");
                    } else {
                        showServerError("Failed to load shop settings.");
                    }
                }
            } catch (error) {
                if (!isNetworkFetchError(error)) {
                    console.error('Failed to fetch shop details:', error);
                }
                showServerError();
            }
        }
    };

    // Load from Backend & LocalStorage
    useEffect(() => {
        fetchShopDetails();
    }, []);

    const updateShopDetails = async (newDetails: Partial<ShopDetails>) => {
        const token = localStorage.getItem('token');
        const tenantId = getTenantId();

        // Calculate merged state immediately based on current state
        const merged = { ...shopDetails, ...newDetails };
        const normalizedGstRates = normalizeGstRates(merged.gstRates);
        const normalizedDefaultGstRate = resolveDefaultGstRate(
            normalizedGstRates,
            merged.defaultGstRate
        );
        const parsedSecondary = normalizeGstRate(merged.defaultGstRateSecondary);
        const normalizedDefaultGstRateSecondary = parsedSecondary !== null
            && parsedSecondary !== normalizedDefaultGstRate
            && normalizedGstRates.includes(parsedSecondary)
            ? parsedSecondary
            : null;
        const normalizedMerged = {
            ...merged,
            gstRates: normalizedGstRates,
            defaultGstRate: normalizedDefaultGstRate,
            defaultGstRateSecondary: normalizedDefaultGstRateSecondary,
            allowNegativeStock: Boolean(merged.allowNegativeStock),
            allowDecimalQty:
                merged.allowDecimalQty === undefined
                    ? true
                    : Boolean(merged.allowDecimalQty),
            inventoryCostingMethod: normalizeInventoryCostingMethod(
                merged.inventoryCostingMethod
            )
        };

        setShopDetails(normalizedMerged);
        if (tenantId) {
            localStorage.setItem(shopStorageKey(tenantId), JSON.stringify(normalizedMerged));
        }

        // Sync to backend if possible
        if (token && tenantId) {
            try {
                // Update Tenant Record
                const res = await fetch(`${API_URL}/tenants/${tenantId}`, {
                    method: 'PATCH',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        name: normalizedMerged.name,
                        phone: normalizedMerged.phone,
                        email: normalizedMerged.email,
                        street: normalizedMerged.address,
                        city: normalizedMerged.city,
                        pincode: normalizedMerged.pincode,
                        state: normalizedMerged.state,
                        stateCode: normalizedMerged.stateCode,
                        businessConfig: {
                            lowStockThreshold: normalizedMerged.lowStockThreshold,
                            gstMode: normalizedMerged.gstMode,
                            paperSize: normalizedMerged.paperSize,
                            deliveryCharge: normalizedMerged.defaultDeliveryCharge,
                            handlingCharge: normalizedMerged.defaultHandlingCharge,
                            gstRates: normalizedGstRates,
                            defaultGstRate: normalizedDefaultGstRate,
                            defaultGstRateSecondary:
                                normalizedDefaultGstRateSecondary,
                            inventoryCostingMethod: normalizedMerged.inventoryCostingMethod,
                            allowNegativeStock: normalizedMerged.allowNegativeStock,
                            allowDecimalQty: normalizedMerged.allowDecimalQty,
                            bankDetails: normalizedMerged.bankDetails,
                            customCharges: (normalizedMerged.customCharges || []).slice(0, 5).map(charge => ({
                                id: String(charge.id || ''),
                                name: String(charge.name || '').trim(),
                                amount: parseChargeAmount(charge.amount),
                                gstRate: Number.isFinite(Number(charge.gstRate))
                                    ? Number(charge.gstRate)
                                    : normalizedDefaultGstRate,
                                enabled: Boolean(charge.enabled)
                            }))
                        }
                    })
                });
                if (res.ok) {
                    // Optionally re-fetch to ensure consistency or update with response data
                    // For now, we assume the local update is sufficient if the API call succeeds
                    // const updatedDetails = await res.json();
                    // setShopDetails(updatedDetails);
                } else {
                    showServerError("Failed to update shop settings.");
                }
            } catch (error) {
                if (!isNetworkFetchError(error)) {
                    console.error('Failed to update shop details:', error);
                }
                showServerError();
            }
        }
    };

    return (
        <ShopContext.Provider value={{ shopDetails, updateShopDetails, fetchShopDetails }}>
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
