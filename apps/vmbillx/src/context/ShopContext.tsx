'use client';
import React, { createContext, useContext, useState, useEffect } from 'react';
import { useSystemState } from './SystemStateContext';
import {
    normalizeGstRate,
    normalizeGstRates,
    resolveDefaultGstRate
} from '@/utils/gstRates';
import {
    normalizePaymentProfile,
    PaymentProfile,
    toLegacyBankDetails,
} from '@/utils/paymentProfile';
import { hasActiveSession } from '@/lib/auth/session';
import { getTokenFromStorage, parseAuthToken } from '@/lib/auth/token';

export interface ComplianceSettings {
    einvoiceMode: 'DISABLED' | 'MANUAL' | 'API';
    ewayMode: 'DISABLED' | 'MANUAL' | 'API';
    provider: 'NIC' | 'GSP' | 'CUSTOM';
    autoGenerateEwayWithIrn: boolean;
    printComplianceBlock: boolean;
}

interface ShopDetails {
    name: string;
    phone: string;
    email: string;
    profileImageUrl?: string;
    brandColor?: string;
    customDomain?: string;
    address: string;
    city: string;
    pincode?: string;
    state?: string;
    stateCode?: string;
    gstin: string;
    defaultTaxMode: 'GST' | 'NON_GST';
    branchTaxModeOverride?: 'GST' | 'NON_GST' | null;
    taxMode: 'GST' | 'NON_GST';
    nonGstBillingMode: 'CUSTOMER_OPTIONAL' | 'CUSTOMER_DISABLED';
    isRuntimeTaxModeEnabled: boolean;
    branchId?: string | null;
    branchName?: string | null;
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
    activeUnits?: string[];
    defaultUnit?: string;
    bankDetails?: {
        bankAccountName?: string;
        bankName: string;
        accountNumber: string;
        ifscCode: string;
        branchName: string;
    };
    paymentProfile?: PaymentProfile;
    showPaymentDays?: boolean;
    billingMode?: 'wizard' | 'onepage';
    jurisdictionCity?: string;
    compliance?: ComplianceSettings;
    printDuplicateCopy?: boolean;
    printTriplicateCopy?: boolean;
    onboardingStatus?: 'PENDING' | 'COMPLETED';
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
    profileImageUrl: "",
    brandColor: "",
    customDomain: "",
    address: "",
    city: "",
    pincode: "",
    state: "",
    stateCode: "",
    gstin: "",
    defaultTaxMode: 'GST',
    branchTaxModeOverride: null,
    taxMode: 'GST',
    nonGstBillingMode: 'CUSTOMER_OPTIONAL',
    isRuntimeTaxModeEnabled: false,
    branchId: null,
    branchName: null,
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
    // Core Configuration
    activeUnits: ['PCS', 'NOS', 'KGS', 'GMS', 'LTR', 'MLT', 'MTR', 'CMT', 'BOX', 'PAC'],
    defaultUnit: 'PCS',
    bankDetails: {
        bankAccountName: '',
        bankName: '',
        accountNumber: '',
        ifscCode: '',
        branchName: ''
    },
    paymentProfile: normalizePaymentProfile(null, ''),
    showPaymentDays: false,
    jurisdictionCity: '',
    compliance: {
        einvoiceMode: 'MANUAL',
        ewayMode: 'MANUAL',
        provider: 'NIC',
        autoGenerateEwayWithIrn: false,
        printComplianceBlock: true,
    },
    printDuplicateCopy: true,
    printTriplicateCopy: true,
};

function normalizeComplianceMode(value: unknown): ComplianceSettings['einvoiceMode'] {
    const normalized = String(value || '').trim().toUpperCase();
    if (normalized === 'DISABLED' || normalized === 'MANUAL' || normalized === 'API') {
        return normalized;
    }
    return 'MANUAL';
}

function normalizeComplianceProvider(value: unknown): ComplianceSettings['provider'] {
    const normalized = String(value || '').trim().toUpperCase();
    if (normalized === 'NIC' || normalized === 'GSP' || normalized === 'CUSTOM') {
        return normalized;
    }
    return 'NIC';
}

function normalizeComplianceSettings(value: unknown): ComplianceSettings {
    const raw = value && typeof value === 'object' ? value as Record<string, unknown> : {};
    return {
        einvoiceMode: normalizeComplianceMode(raw.einvoiceMode),
        ewayMode: normalizeComplianceMode(raw.ewayMode),
        provider: normalizeComplianceProvider(raw.provider),
        autoGenerateEwayWithIrn: Boolean(raw.autoGenerateEwayWithIrn),
        printComplianceBlock:
            raw.printComplianceBlock === undefined
                ? true
                : Boolean(raw.printComplianceBlock),
    };
}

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

const LEGACY_UNIT_MAP: Record<string, string> = {
    'PCS': 'PCS',
    'NOS': 'NOS',
    'KG': 'KGS',
    'GM': 'GMS',
    'LTR': 'LTR',
    'ML': 'MLT',
    'MTR': 'MTR',
    'CM': 'CMT',
    'BOX': 'BOX',
    'PACK': 'PAC'
};

function normalizeUnit(unit: any): string {
    if (!unit) return '';
    const upper = String(unit).toUpperCase();
    return LEGACY_UNIT_MAP[upper] || upper;
}

function normalizeTaxMode(value: unknown): 'GST' | 'NON_GST' {
    const normalized = String(value || '').trim().toUpperCase();
    return normalized === 'NON_GST' ? 'NON_GST' : 'GST';
}

function normalizeNonGstBillingMode(
    value: unknown,
): 'CUSTOMER_OPTIONAL' | 'CUSTOMER_DISABLED' {
    const normalized = String(value || '').trim().toUpperCase();
    return normalized === 'CUSTOMER_DISABLED'
        ? 'CUSTOMER_DISABLED'
        : 'CUSTOMER_OPTIONAL';
}

const ShopContext = createContext<ShopContextType | undefined>(undefined);

class HttpRequestError extends Error {
    statusCode: number;

    constructor(message: string, statusCode: number) {
        super(message);
        this.name = 'HttpRequestError';
        this.statusCode = statusCode;
    }
}

function isNetworkFetchError(error: unknown): boolean {
    if (error instanceof TypeError) return true;
    const message = (error as { message?: string } | undefined)?.message?.toLowerCase() || '';
    return (
        message.includes('failed to fetch') ||
        message.includes('networkerror') ||
        message.includes('load failed')
    );
}

function isClientValidationError(error: unknown): boolean {
    return (
        error instanceof HttpRequestError
        && error.statusCode >= 400
        && error.statusCode < 500
    );
}

export function ShopProvider({ children }: { children: React.ReactNode }) {
    const [shopDetails, setShopDetails] = useState<ShopDetails>(DEFAULT_SHOP);
    const { showServerError } = useSystemState();
    const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';
    const shopStorageKey = (tenantId: string) => `vmark_shop_details:${tenantId}`;

    // Helper: Get tenant/branch context.
    // The JWT only carries tenantIds[] + globalRole. The active tenant selection
    // (activeTenantId, activeBranchId, activeTenantRole) is stored in the user
    // object written to localStorage/sessionStorage at login / tenant-switch.
    const getAuthContext = () => {
        const token = getTokenFromStorage();
        if (!token) return null;
        const parsed = parseAuthToken(token);
        if (!parsed) return null;

        // Try JWT first (legacy / future-proofing), then fall back to user object.
        let tenantId = String(parsed.tenantId || '').trim();
        let branchId = String(parsed.branchId || '').trim() || null;
        let role = String(parsed.role || '').trim() || null;

        if (!tenantId && typeof window !== 'undefined') {
            const userRaw =
                window.sessionStorage.getItem('user') ||
                window.localStorage.getItem('user');
            if (userRaw) {
                try {
                    const user = JSON.parse(userRaw);
                    tenantId = String(user?.activeTenantId || '').trim();
                    branchId = String(user?.activeBranchId || '').trim() || null;
                    role = String(user?.activeTenantRole || '').trim() || null;
                } catch { /* ignore */ }
            }
        }

        if (!tenantId) return null;
        return { tenantId, branchId, role };
    };

    const fetchShopDetails = async () => {
        if (!hasActiveSession()) return;
        const token = getTokenFromStorage();
        const authContext = getAuthContext();
        const tenantId = authContext?.tenantId || null;
        const branchId = authContext?.branchId || null;

        // First load from tenant-scoped localStorage for instant UI.
        // This prevents temporary wrong-name flicker between different tenant accounts.
        if (tenantId) {
            const saved = localStorage.getItem(shopStorageKey(tenantId));
            if (saved) {
                try {
                    const parsed = JSON.parse(saved);
                    if (Array.isArray(parsed.activeUnits)) {
                        parsed.activeUnits = parsed.activeUnits.map(normalizeUnit);
                    }
                    if (parsed.defaultUnit) {
                        parsed.defaultUnit = normalizeUnit(parsed.defaultUnit);
                    }
                    parsed.compliance = normalizeComplianceSettings(parsed.compliance);
                    setShopDetails(parsed);
                } catch (e) { }
            }
        }

        // Sync with backend
        if (token && tenantId) {
            try {
                const branchQuery = branchId ? `?branchId=${encodeURIComponent(branchId)}` : '';
                const res = await fetch(`${API_URL}/tenants/${tenantId}${branchQuery}`, {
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

                    let paymentProfilePayload: unknown = data.paymentProfile;
                    try {
                        const query = branchId
                            ? `?branchId=${encodeURIComponent(branchId)}`
                            : '';
                        const paymentProfileRes = await fetch(
                            `${API_URL}/settings/payment-profile${query}`,
                            {
                                headers: { Authorization: `Bearer ${token}` },
                            },
                        );
                        if (paymentProfileRes.ok) {
                            paymentProfilePayload = await paymentProfileRes.json();
                        }
                    } catch {
                        // Non-blocking: fall back to tenant payload.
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
                    const defaultTaxMode = normalizeTaxMode(
                        data.defaultTaxMode ?? data.businessConfig?.defaultTaxMode
                    );
                    const branchTaxModeOverride =
                        data.branchTaxModeOverride
                            ? normalizeTaxMode(data.branchTaxModeOverride)
                            : null;
                    const effectiveTaxMode = normalizeTaxMode(
                        data.effectiveTaxMode ?? branchTaxModeOverride ?? defaultTaxMode
                    );
                    const nonGstBillingMode = normalizeNonGstBillingMode(
                        data.nonGstBillingMode
                    );
                    const isRuntimeTaxModeEnabled = Boolean(
                        data.isRuntimeTaxModeEnabled
                        ?? data.businessConfig?.isRuntimeTaxModeEnabled
                    );
                    const actorRole = String(authContext?.role || '').toUpperCase();
                    const isTenantUser = actorRole === 'TENANT_USER';
                    const branchContactOverrides = data.selectedBranch?.contactOverrides || null;
                    const resolvedPaymentProfile = normalizePaymentProfile(
                        paymentProfilePayload || data.businessConfig?.payment || {
                            upiId: data.businessConfig?.upiId,
                            upiPayeeName: data.businessConfig?.upiPayeeName || data.name || '',
                            upiQrEnabled: data.businessConfig?.upiQrEnabled,
                            bankDetails: data.businessConfig?.bankDetails,
                        },
                        data.name || '',
                    );
                    const legacyBankDetails = toLegacyBankDetails(
                        resolvedPaymentProfile.bankDetails,
                    );

                    const parsedToken = parseAuthToken(token);
                    const phoneFromToken = String(parsedToken?.phone || '').trim();
                    const emailFromToken = String(parsedToken?.username || '').trim();

                    const merged = {
                        ...DEFAULT_SHOP,
                        name: data.name || "",
                        phone: isTenantUser
                            ? (branchContactOverrides?.phone || "")
                            : (branchContactOverrides?.phone || data.phone || phoneFromToken || ""),
                        email: isTenantUser
                            ? (branchContactOverrides?.email || "")
                            : (branchContactOverrides?.email || data.email || emailFromToken || ""),
                        profileImageUrl: data.profileImageUrl || "",
                        brandColor: data.brandColor || "",
                        customDomain: data.customDomain || "",
                        address: isTenantUser
                            ? (branchContactOverrides?.address || "")
                            : (branchContactOverrides?.address || data.address || data.street || ""),
                        city: data.city || "",
                        pincode: data.pincode || "",
                        state: data.state || "",
                        stateCode: data.stateCode || "",
                        gstin: isTenantUser
                            ? (branchContactOverrides?.gstin || "")
                            : (branchContactOverrides?.gstin || data.gstin || ""),
                        defaultTaxMode,
                        branchTaxModeOverride,
                        taxMode: effectiveTaxMode,
                        nonGstBillingMode,
                        isRuntimeTaxModeEnabled,
                        branchId: data.selectedBranch?.id || branchId || null,
                        branchName: data.selectedBranch?.name || null,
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
                        printDuplicateCopy: data.businessConfig?.printDuplicateCopy !== false,
                        printTriplicateCopy: data.businessConfig?.printTriplicateCopy !== false,
                        activeUnits: Array.isArray(data.businessConfig?.activeUnits)
                            ? data.businessConfig.activeUnits.map(normalizeUnit)
                            : DEFAULT_SHOP.activeUnits,
                        defaultUnit: data.businessConfig?.defaultUnit
                            ? normalizeUnit(data.businessConfig.defaultUnit)
                            : DEFAULT_SHOP.defaultUnit,
                        paymentProfile: resolvedPaymentProfile,
                        bankDetails: {
                            bankAccountName: resolvedPaymentProfile.bankDetails.bankAccountName,
                            bankName: legacyBankDetails.bankName,
                            accountNumber: legacyBankDetails.accountNumber,
                            ifscCode: legacyBankDetails.ifscCode,
                            branchName: legacyBankDetails.branchName,
                        },
                        gstRates,
                        defaultGstRate,
                        defaultGstRateSecondary,
                        customCharges: normalizeCustomCharges(
                            data.businessConfig?.customCharges,
                            defaultGstRate
                        ),
                        isTrial: data.isTrial,
                        trialEndDate: data.trialEndDate,
                        showPaymentDays: Boolean(data.businessConfig?.showPaymentDays),
                        jurisdictionCity: String(data.businessConfig?.jurisdictionCity || '').trim(),
                        compliance: normalizeComplianceSettings(
                            data.businessConfig?.compliance,
                        ),
                        onboardingStatus: data.businessConfig?.onboardingStatus || 'COMPLETED',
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
        const token = getTokenFromStorage();
        const authContext = getAuthContext();
        const tenantId = authContext?.tenantId || null;
        const previousShopDetails = shopDetails;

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
        const normalizedPaymentProfile = normalizePaymentProfile(
            {
                ...(merged.paymentProfile || {}),
                upiPayeeName: merged.paymentProfile?.upiPayeeName || merged.name || '',
                bankDetails: {
                    ...(merged.paymentProfile?.bankDetails || {}),
                    bankAccountName:
                        merged.paymentProfile?.bankDetails?.bankAccountName
                        || merged.bankDetails?.bankAccountName
                        || '',
                    bankName:
                        merged.paymentProfile?.bankDetails?.bankName
                        || merged.bankDetails?.bankName
                        || '',
                    bankAccountNumber:
                        merged.paymentProfile?.bankDetails?.bankAccountNumber
                        || merged.bankDetails?.accountNumber
                        || '',
                    bankIFSC:
                        merged.paymentProfile?.bankDetails?.bankIFSC
                        || merged.bankDetails?.ifscCode
                        || '',
                    bankBranch:
                        merged.paymentProfile?.bankDetails?.bankBranch
                        || merged.bankDetails?.branchName
                        || '',
                },
            },
            merged.name || '',
        );
        const normalizedLegacyBankDetails = toLegacyBankDetails(
            normalizedPaymentProfile.bankDetails,
        );
        const normalizedDefaultTaxMode = normalizeTaxMode(merged.defaultTaxMode);
        const branchTaxModeOverride = merged.branchTaxModeOverride
            ? normalizeTaxMode(merged.branchTaxModeOverride)
            : null;
        const effectiveTaxMode = branchTaxModeOverride || normalizedDefaultTaxMode;

        const normalizedMerged = {
            ...merged,
            profileImageUrl: String(merged.profileImageUrl || '').trim(),
            brandColor: String(merged.brandColor || '').trim(),
            customDomain: String(merged.customDomain || '').trim(),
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
            ),
            defaultTaxMode: normalizedDefaultTaxMode,
            branchTaxModeOverride,
            taxMode: effectiveTaxMode,
            paymentProfile: normalizedPaymentProfile,
            compliance: normalizeComplianceSettings(merged.compliance),
            bankDetails: {
                bankAccountName: normalizedPaymentProfile.bankDetails.bankAccountName,
                ...normalizedLegacyBankDetails,
            },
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
                        profileImageUrl: normalizedMerged.profileImageUrl || null,
                        brandColor: normalizedMerged.brandColor || null,
                        customDomain: normalizedMerged.customDomain || null,
                        street: normalizedMerged.address,
                        city: normalizedMerged.city,
                        pincode: normalizedMerged.pincode,
                        state: normalizedMerged.state,
                        stateCode: normalizedMerged.stateCode,
                        defaultTaxMode: normalizedMerged.defaultTaxMode,
                        isRuntimeTaxModeEnabled: Boolean(normalizedMerged.isRuntimeTaxModeEnabled),
                        businessConfig: {
                            lowStockThreshold: normalizedMerged.lowStockThreshold,
                            gstMode: normalizedMerged.gstMode,
                            defaultTaxMode: normalizedMerged.defaultTaxMode,
                            isRuntimeTaxModeEnabled: Boolean(
                                normalizedMerged.isRuntimeTaxModeEnabled
                            ),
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
                            activeUnits: normalizedMerged.activeUnits,
                            defaultUnit: normalizedMerged.defaultUnit,
                            printDuplicateCopy: normalizedMerged.printDuplicateCopy !== false,
                            printTriplicateCopy: normalizedMerged.printTriplicateCopy !== false,
                            payment: {
                                upiId: normalizedPaymentProfile.upiId,
                                upiPayeeName:
                                    normalizedPaymentProfile.upiPayeeName
                                    || normalizedMerged.name,
                                upiQrEnabled: normalizedPaymentProfile.upiQrEnabled,
                                bankDetails: normalizedPaymentProfile.bankDetails,
                            },
                            upiId: normalizedPaymentProfile.upiId,
                            upiPayeeName:
                                normalizedPaymentProfile.upiPayeeName
                                || normalizedMerged.name,
                            upiQrEnabled: normalizedPaymentProfile.upiQrEnabled,
                            bankDetails: normalizedLegacyBankDetails,
                            customCharges: (normalizedMerged.customCharges || []).slice(0, 5).map(charge => ({
                                id: String(charge.id || ''),
                                name: String(charge.name || '').trim(),
                                amount: parseChargeAmount(charge.amount),
                                gstRate: Number.isFinite(Number(charge.gstRate))
                                    ? Number(charge.gstRate)
                                    : normalizedDefaultGstRate,
                                enabled: Boolean(charge.enabled)
                            })),
                            showPaymentDays: Boolean(normalizedMerged.showPaymentDays),
                            jurisdictionCity: String(normalizedMerged.jurisdictionCity || '').trim() || undefined,
                            compliance: normalizeComplianceSettings(
                                normalizedMerged.compliance,
                            ),
                        }
                    })
                });
                if (!res.ok) {
                    const raw = await res.text();
                    let message = 'Failed to update shop settings.';
                    try {
                        const parsed = raw ? JSON.parse(raw) : {};
                        if (Array.isArray(parsed?.message)) {
                            message = parsed.message.join(', ');
                        } else if (typeof parsed?.message === 'string') {
                            message = parsed.message;
                        } else if (typeof parsed?.error === 'string') {
                            message = parsed.error;
                        }
                    } catch {
                        if (raw) message = raw;
                    }
                    throw new HttpRequestError(message, res.status);
                }
            } catch (error) {
                // Roll back optimistic state so UI reflects persisted backend value.
                setShopDetails(previousShopDetails);
                localStorage.setItem(
                    shopStorageKey(tenantId),
                    JSON.stringify(previousShopDetails),
                );

                const fallbackMessage = 'Failed to update shop settings.';
                const message =
                    error instanceof Error && error.message
                        ? error.message
                        : fallbackMessage;
                const isExpectedValidationError = isClientValidationError(error);
                if (!isExpectedValidationError && !isNetworkFetchError(error)) {
                    console.error('Failed to update shop details:', error);
                }
                if (!isExpectedValidationError) {
                    showServerError(message);
                }
                throw (error instanceof Error ? error : new Error(message));
            }
        }
    };

    // Inject Dynamic Brand Color to CSS Variables
    useEffect(() => {
        if (typeof window !== 'undefined') {
            if (shopDetails.brandColor) {
                document.documentElement.style.setProperty('--primary', shopDetails.brandColor);
                document.documentElement.style.setProperty('--accent', shopDetails.brandColor);
                document.documentElement.style.setProperty('--dashboard-accent', shopDetails.brandColor);
            } else {
                document.documentElement.style.removeProperty('--primary');
                document.documentElement.style.removeProperty('--accent');
                document.documentElement.style.removeProperty('--dashboard-accent');
            }
        }
    }, [shopDetails.brandColor]);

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
