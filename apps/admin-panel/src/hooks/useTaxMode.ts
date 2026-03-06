import { useShop } from '@/context/ShopContext';

export type EffectiveTaxMode = 'GST' | 'NON_GST';
export type NonGstBillingMode = 'CUSTOMER_OPTIONAL' | 'CUSTOMER_DISABLED';

const normalizeTaxMode = (value: unknown): EffectiveTaxMode =>
    String(value || '').trim().toUpperCase() === 'NON_GST' ? 'NON_GST' : 'GST';

const normalizeNonGstBillingMode = (value: unknown): NonGstBillingMode =>
    String(value || '').trim().toUpperCase() === 'CUSTOMER_DISABLED'
        ? 'CUSTOMER_DISABLED'
        : 'CUSTOMER_OPTIONAL';

export function useTaxMode() {
    const { shopDetails } = useShop();

    const taxMode = normalizeTaxMode(shopDetails.taxMode);
    const nonGstBillingMode = normalizeNonGstBillingMode(
        shopDetails.nonGstBillingMode,
    );

    return {
        taxMode,
        nonGstBillingMode,
        isGstMode: taxMode === 'GST',
        isNonGstMode: taxMode === 'NON_GST',
        isCustomerSelectionDisabled:
            taxMode === 'NON_GST' && nonGstBillingMode === 'CUSTOMER_DISABLED',
    };
}
