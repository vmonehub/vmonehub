'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

type CapabilitySource = 'plan' | 'addon' | 'override' | 'none';

interface TenantCapabilitiesState {
    features: Record<string, boolean>;
    sources: Record<string, CapabilitySource>;
    limits: {
        userLimit: number;
        branchLimit: number;
        invoiceLimit: number;
        caLimit: number;
    };
    quotas: {
        einvoice: number;
        eway: number;
    };
    usage: {
        einvoice: number;
        eway: number;
    };
    plan: {
        id?: string | null;
        name?: string | null;
        code?: string | null;
    };
    pricing: {
        yearlyBasePrice: number;
        termYears: number;
        discountPercent: number;
        terms: Array<{ years: number; discountPercent: number }>;
    };
    config?: any;
    capabilityList: string[];
}

interface TenantCapabilitiesContextType {
    capabilities: TenantCapabilitiesState;
    loadingCapabilities: boolean;
    hasCapability: (featureKey: string) => boolean;
    getCapabilitySource: (featureKey: string) => CapabilitySource;
    refreshCapabilities: () => Promise<void>;
}

const DEFAULT_CAPABILITIES: TenantCapabilitiesState = {
    features: {
        contacts_basic: false,
        contacts_advanced: false,
        contacts_bulk_import: false,
        purchases_basic: false,
        purchases_advanced: false,
        expenses_basic: false,
        expenses_advanced: false,
        inventory_basic: false,
        inventory_advanced: false,
        inventory_bulk_import: false,
        reports_basic: false,
        reports_advanced: false,
        billing_basic: false,
        billing_advanced: false,
        einvoice_basic: false,
        einvoice_advanced: false,
        eway_basic: false,
        eway_advanced: false,
    },
    sources: {},
    limits: {
        userLimit: 0,
        branchLimit: 0,
        invoiceLimit: 0,
        caLimit: 0,
    },
    quotas: {
        einvoice: 0,
        eway: 0,
    },
    usage: {
        einvoice: 0,
        eway: 0,
    },
    plan: {
        id: null,
        name: null,
        code: null,
    },
    pricing: {
        yearlyBasePrice: 0,
        termYears: 1,
        discountPercent: 0,
        terms: [],
    },
    capabilityList: [],
};

const FEATURE_ALIAS_MAP: Record<string, string> = {
    basic_customer: 'contacts_basic',
    advanced_supplier: 'contacts_advanced',
    basic_purchase: 'purchases_basic',
    advanced_purchase: 'purchases_advanced',
    expense_management: 'expenses_basic',
    basic_inventory: 'inventory_basic',
    advanced_inventory: 'inventory_advanced',
    basic_reports: 'reports_basic',
    advanced_reports: 'reports_advanced',
};

const IMPLIED_FEATURES: Record<string, string[]> = {
    contacts_advanced: ['contacts_basic', 'contacts_bulk_import'],
    purchases_advanced: ['purchases_basic'],
    expenses_advanced: ['expenses_basic'],
    inventory_advanced: ['inventory_basic', 'inventory_bulk_import'],
    reports_advanced: ['reports_basic'],
    billing_advanced: ['billing_basic'],
    einvoice_advanced: ['einvoice_basic'],
    eway_advanced: ['eway_basic'],
};

const TenantCapabilitiesContext = createContext<TenantCapabilitiesContextType | undefined>(undefined);

const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

function resolveFeatureKey(featureKey: string) {
    const key = String(featureKey || '').trim();
    return FEATURE_ALIAS_MAP[key] || key;
}

function getTenantIdFromToken() {
    const token = localStorage.getItem('token');
    if (!token) return null;
    try {
        const base64Url = token.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const jsonPayload = decodeURIComponent(atob(base64).split('').map((c) => {
            return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
        }).join(''));
        return JSON.parse(jsonPayload).tenantId || null;
    } catch {
        return null;
    }
}

export function TenantCapabilitiesProvider({ children }: { children: React.ReactNode }) {
    const [capabilities, setCapabilities] = useState<TenantCapabilitiesState>(DEFAULT_CAPABILITIES);
    const [loadingCapabilities, setLoadingCapabilities] = useState(true);

    const refreshCapabilities = useCallback(async () => {
        const token = localStorage.getItem('token');
        const tenantId = getTenantIdFromToken();

        if (!token || !tenantId) {
            setCapabilities(DEFAULT_CAPABILITIES);
            setLoadingCapabilities(false);
            return;
        }

        try {
            setLoadingCapabilities(true);
            const res = await fetch(`${API_URL}/subscriptions/${tenantId}/capabilities`, {
                headers: { Authorization: `Bearer ${token}` },
            });

            if (!res.ok) {
                setCapabilities(DEFAULT_CAPABILITIES);
                return;
            }

            const payload = await res.json();
            const mergedFeatures = { ...DEFAULT_CAPABILITIES.features, ...(payload?.features || {}) };
            for (const [advancedKey, impliedKeys] of Object.entries(IMPLIED_FEATURES)) {
                if (!mergedFeatures[advancedKey]) continue;
                for (const impliedKey of impliedKeys) {
                    mergedFeatures[impliedKey] = true;
                }
            }

            setCapabilities({
                features: mergedFeatures,
                sources: payload?.sources || {},
                limits: payload?.limits || DEFAULT_CAPABILITIES.limits,
                quotas: payload?.quotas || DEFAULT_CAPABILITIES.quotas,
                usage: payload?.usage || DEFAULT_CAPABILITIES.usage,
                plan: payload?.plan || DEFAULT_CAPABILITIES.plan,
                pricing: payload?.pricing || DEFAULT_CAPABILITIES.pricing,
                config: payload?.config,
                capabilityList: Array.isArray(payload?.capabilities)
                    ? payload.capabilities
                    : Object.keys(mergedFeatures).filter((key) => mergedFeatures[key]),
            });
        } catch {
            setCapabilities(DEFAULT_CAPABILITIES);
        } finally {
            setLoadingCapabilities(false);
        }
    }, []);

    useEffect(() => {
        refreshCapabilities();
    }, [refreshCapabilities]);

    const hasCapability = useCallback((featureKey: string) => {
        const resolved = resolveFeatureKey(featureKey);
        if (capabilities.features[resolved]) return true;

        const impliedBy = Object.entries(IMPLIED_FEATURES).find(([, implied]) => implied.includes(resolved));
        if (!impliedBy) return false;
        return Boolean(capabilities.features[impliedBy[0]]);
    }, [capabilities.features]);

    const getCapabilitySource = useCallback((featureKey: string): CapabilitySource => {
        const resolved = resolveFeatureKey(featureKey);
        return capabilities.sources[resolved] || 'none';
    }, [capabilities.sources]);

    const value = useMemo(() => ({
        capabilities,
        loadingCapabilities,
        hasCapability,
        getCapabilitySource,
        refreshCapabilities,
    }), [capabilities, loadingCapabilities, hasCapability, getCapabilitySource, refreshCapabilities]);

    return (
        <TenantCapabilitiesContext.Provider value={value}>
            {children}
        </TenantCapabilitiesContext.Provider>
    );
}

export function useTenantCapabilities() {
    const context = useContext(TenantCapabilitiesContext);
    if (!context) {
        throw new Error('useTenantCapabilities must be used within TenantCapabilitiesProvider');
    }
    return context;
}
