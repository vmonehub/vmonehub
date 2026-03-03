import { useState, useCallback, useEffect } from 'react';
import {
    Customer,
    CartItem,
    Product,
    TransportDetails,
    BillingTotals,
    BillingStep,
    PaymentMethod,
    BillingType,
    DiscountType,
    DiscountSource,
} from '../components/billing/types';
import { useShop } from '@/context/ShopContext';
import {
    extractStateCodeFromGstin,
    isInterStateTransaction,
    resolveBuyerPlaceOfSupply,
    resolveDefaultPlaceOfSupply,
} from '@/utils/gstState';

const FALLBACK_PLACE_OF_SUPPLY = '33 - Tamil Nadu';
const roundMoney = (val: number) => Math.round((val + Number.EPSILON) * 100) / 100;

const normalizeDiscountType = (value: unknown): DiscountType => {
    const normalized = String(value || '').trim().toUpperCase();
    if (normalized === 'PERCENT' || normalized === 'AMOUNT') return normalized;
    return 'NONE';
};

const normalizeDiscountValue = (value: unknown, type: DiscountType): number => {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed <= 0) return 0;
    if (type === 'PERCENT') return Math.min(100, parsed);
    if (type === 'AMOUNT') return parsed;
    return 0;
};

const resolveDiscountAmount = (
    baseAmount: number,
    discountType: DiscountType,
    discountValue: number,
): number => {
    if (!Number.isFinite(baseAmount) || baseAmount <= 0) return 0;
    if (!Number.isFinite(discountValue) || discountValue <= 0) return 0;
    if (discountType === 'PERCENT') {
        return Math.min(baseAmount, (baseAmount * Math.min(100, discountValue)) / 100);
    }
    if (discountType === 'AMOUNT') {
        return Math.min(baseAmount, discountValue);
    }
    return 0;
};

const EMPTY_CUSTOMER: Customer = {
    name: '',
    phone: '',
    email: '',
    billingAddress: '',
    gstin: '',
    sameAsBilling: true,
    requirePhoneForBill: true,
    placeOfSupply: '',
    transportMode: 'Road',
};

const EMPTY_TRANSPORT: TransportDetails = {
    poNumber: '',
    poDate: '',
    vehicleNumber: '',
    placeOfSupply: '',
    transportMode: 'Road',
    placeOfDelivery: '',
};

export function useBillingState() {
    const { shopDetails } = useShop();
    const gstMode = shopDetails.gstMode || 'exclusive';
    const defaultPlaceOfSupply = resolveDefaultPlaceOfSupply(shopDetails);

    const [currentStep, setCurrentStep] = useState<BillingStep>(1);
    const [customer, setCustomerState] = useState<Customer>(() => ({
        ...EMPTY_CUSTOMER,
        placeOfSupply: defaultPlaceOfSupply,
    }));
    const [cart, setCart] = useState<CartItem[]>([]);
    const [paymentMode, setPaymentMode] = useState('Cash');
    const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');
    const [partialAmount, setPartialAmount] = useState('');
    const [partialPaymentMode, setPartialPaymentMode] = useState('Cash');
    const [creditsUsed, setCreditsUsedState] = useState(0);
    const [transportDetails, setTransportDetailsState] = useState<TransportDetails>(
        () => ({
            ...EMPTY_TRANSPORT,
            placeOfSupply: defaultPlaceOfSupply,
        }),
    );
    const [invoiceId, setInvoiceId] = useState<string>('DRAFT');
    const [billingType, setBillingType] = useState<BillingType>('Invoice');
    const [tandc, setTandc] = useState(true);
    const [billDiscountType, setBillDiscountTypeState] = useState<DiscountType>('NONE');
    const [billDiscountValue, setBillDiscountValueState] = useState<number>(0);
    const [billDiscountSource, setBillDiscountSourceState] = useState<DiscountSource>('none');
    const [paymentRef, setPaymentRef] = useState('');

    useEffect(() => {
        if (!defaultPlaceOfSupply) return;

        setCustomerState((prev) =>
            extractStateCodeFromGstin(prev.gstin) ||
                (prev.placeOfSupply &&
                    prev.placeOfSupply !== FALLBACK_PLACE_OF_SUPPLY &&
                    prev.placeOfSupply !== defaultPlaceOfSupply)
                ? prev
                : {
                    ...prev,
                    placeOfSupply: defaultPlaceOfSupply,
                },
        );

        setTransportDetailsState((prev) =>
            prev.placeOfSupply &&
                prev.placeOfSupply !== FALLBACK_PLACE_OF_SUPPLY &&
                prev.placeOfSupply !== defaultPlaceOfSupply
                ? prev
                : {
                    ...prev,
                    placeOfSupply: defaultPlaceOfSupply,
                },
        );
    }, [defaultPlaceOfSupply]);

    const addToCart = useCallback(async (product: Product, gstRate: number) => {
        setCart((prev) => {
            const existing = prev.find((p) => p.id === product.id);
            if (existing) {
                return prev.map((p) =>
                    p.id === product.id ? { ...p, qty: p.qty + 1 } : p,
                );
            }
            const defaultItemDiscountType = normalizeDiscountType(product.defaultDiscountType);
            const defaultItemDiscountValue = normalizeDiscountValue(
                product.defaultDiscountValue,
                defaultItemDiscountType,
            );
            return [
                ...prev,
                {
                    ...product,
                    gstRate,
                    qty: Math.max(0, Number(product.initialQty ?? 1) || 0),
                    itemDiscountType:
                        defaultItemDiscountValue > 0 ? defaultItemDiscountType : 'NONE',
                    itemDiscountValue: defaultItemDiscountValue > 0 ? defaultItemDiscountValue : 0,
                    itemDiscountSource: defaultItemDiscountValue > 0 ? 'inventory' : 'none',
                },
            ];
        });
    }, []);

    const updateQty = useCallback((id: string | number, newQty: number) => {
        setCart((prev) =>
            prev.map((item) =>
                item.id === id ? { ...item, qty: Math.max(1, newQty) } : item,
            ),
        );
    }, []);

    const updatePrice = useCallback((id: string | number, newPrice: number) => {
        setCart((prev) =>
            prev.map((item) =>
                item.id === id ? { ...item, price: newPrice } : item,
            ),
        );
    }, []);

    const removeItem = useCallback((id: string | number) => {
        setCart((prev) => prev.filter((item) => item.id !== id));
    }, []);

    const updateItem = useCallback((id: string | number, updates: Partial<CartItem>) => {
        setCart((prev) =>
            prev.map((item) => {
                if (item.id !== id) return item;
                const discountChanged =
                    updates.itemDiscountType !== undefined ||
                    updates.itemDiscountValue !== undefined;
                return {
                    ...item,
                    ...updates,
                    ...(discountChanged ? { itemDiscountSource: 'manual' as const } : {}),
                };
            }),
        );
    }, []);

    const clearCart = useCallback(() => {
        setCart([]);
    }, []);

    const calculateTotals = useCallback((): BillingTotals => {
        let subtotal = 0;
        let totalTax = 0;
        let originalSubtotal = 0;
        let cgst = 0;
        let sgst = 0;
        let igst = 0;
        let itemDiscountAmount = 0;
        let billDiscountAmount = 0;
        let taxableAmount = 0;

        const isInterState = isInterStateTransaction(
            customer?.gstin,
            transportDetails.placeOfSupply,
            shopDetails,
        );
        const normalizedBillDiscountType = normalizeDiscountType(billDiscountType);
        const normalizedBillDiscountValue = normalizeDiscountValue(
            billDiscountValue,
            normalizedBillDiscountType,
        );

        if (gstMode === 'exclusive') {
            cart.forEach((item) => {
                const lineTotal = (Number(item.price) || 0) * (Number(item.qty) || 0);
                originalSubtotal += lineTotal;

                const normalizedItemDiscountType = normalizeDiscountType(item.itemDiscountType);
                const normalizedItemDiscountValue = normalizeDiscountValue(
                    item.itemDiscountValue,
                    normalizedItemDiscountType,
                );
                const lineDiscountAmount = resolveDiscountAmount(
                    lineTotal,
                    normalizedItemDiscountType,
                    normalizedItemDiscountValue,
                );
                const lineSubtotal = lineTotal - lineDiscountAmount;
                const taxAmount = (lineSubtotal * (Number(item.gstRate) || 0)) / 100;

                itemDiscountAmount += lineDiscountAmount;
                subtotal += lineSubtotal;
                totalTax += taxAmount;

                if (isInterState) {
                    igst += taxAmount;
                } else {
                    cgst += taxAmount / 2;
                    sgst += taxAmount / 2;
                }
            });
        } else {
            cart.forEach((item) => {
                const lineTotal = (Number(item.price) || 0) * (Number(item.qty) || 0);
                originalSubtotal += lineTotal;

                const normalizedItemDiscountType = normalizeDiscountType(item.itemDiscountType);
                const normalizedItemDiscountValue = normalizeDiscountValue(
                    item.itemDiscountValue,
                    normalizedItemDiscountType,
                );
                const lineDiscountAmount = resolveDiscountAmount(
                    lineTotal,
                    normalizedItemDiscountType,
                    normalizedItemDiscountValue,
                );
                const discountedLineTotal = lineTotal - lineDiscountAmount;
                const taxAmount =
                    (discountedLineTotal * (Number(item.gstRate) || 0)) /
                    (100 + (Number(item.gstRate) || 0));
                const lineSubtotal = discountedLineTotal - taxAmount;

                itemDiscountAmount += lineDiscountAmount;
                subtotal += lineSubtotal;
                totalTax += taxAmount;

                if (isInterState) {
                    igst += taxAmount;
                } else {
                    cgst += taxAmount / 2;
                    sgst += taxAmount / 2;
                }
            });
        }

        billDiscountAmount = resolveDiscountAmount(
            subtotal,
            normalizedBillDiscountType,
            normalizedBillDiscountValue,
        );
        const billDiscountFactor = subtotal > 0 ? (subtotal - billDiscountAmount) / subtotal : 1;
        taxableAmount = subtotal - billDiscountAmount;
        totalTax *= billDiscountFactor;
        cgst *= billDiscountFactor;
        sgst *= billDiscountFactor;
        igst *= billDiscountFactor;
        const grandTotal = taxableAmount + totalTax;

        const totalDiscountAmount = itemDiscountAmount + billDiscountAmount;
        const effectiveDiscountPercent =
            originalSubtotal > 0 ? (totalDiscountAmount / originalSubtotal) * 100 : 0;

        return {
            subtotal: roundMoney(subtotal),
            taxableAmount: roundMoney(taxableAmount),
            discountPercent: roundMoney(effectiveDiscountPercent),
            discountAmount: roundMoney(totalDiscountAmount),
            itemDiscountAmount: roundMoney(itemDiscountAmount),
            billDiscountType: normalizedBillDiscountType,
            billDiscountValue: roundMoney(normalizedBillDiscountValue),
            billDiscountAmount: roundMoney(billDiscountAmount),
            cgst: roundMoney(cgst),
            sgst: roundMoney(sgst),
            igst: roundMoney(igst),
            totalTax: roundMoney(totalTax),
            grandTotal: roundMoney(grandTotal),
            count: cart.reduce((acc, item) => acc + (Number(item.qty) || 0), 0),
        };
    }, [
        cart,
        billDiscountType,
        billDiscountValue,
        gstMode,
        customer.gstin,
        transportDetails.placeOfSupply,
        shopDetails,
    ]);

    const goToStep = useCallback((step: BillingStep) => {
        setCurrentStep(step);
    }, []);

    const nextStep = useCallback(() => {
        if (currentStep < 3) {
            setCurrentStep((currentStep + 1) as BillingStep);
        }
    }, [currentStep]);

    const prevStep = useCallback(() => {
        if (currentStep > 1) {
            setCurrentStep((currentStep - 1) as BillingStep);
        }
    }, [currentStep]);

    const resetBilling = useCallback(() => {
        setCurrentStep(1);
        setCustomerState({
            ...EMPTY_CUSTOMER,
            placeOfSupply: defaultPlaceOfSupply,
        });
        setCart([]);
        setPaymentMode('Cash');
        setPaymentMethod('Cash');
        setPartialAmount('');
        setPartialPaymentMode('Cash');
        setCreditsUsedState(0);
        setTransportDetailsState({
            ...EMPTY_TRANSPORT,
            placeOfSupply: defaultPlaceOfSupply,
        });
        setInvoiceId('DRAFT');
        setBillingType('Invoice');
        setTandc(true);
        setBillDiscountTypeState('NONE');
        setBillDiscountValueState(0);
        setBillDiscountSourceState('none');
        setPaymentRef('');
    }, [defaultPlaceOfSupply]);

    const setBillDiscountType = useCallback((type: DiscountType) => {
        const normalizedType = normalizeDiscountType(type);
        setBillDiscountTypeState(normalizedType);
        if (normalizedType === 'NONE') {
            setBillDiscountValueState(0);
        }
        setBillDiscountSourceState('manual');
    }, []);

    const setBillDiscountValue = useCallback((value: number) => {
        setBillDiscountValueState(Math.max(0, Number(value) || 0));
        setBillDiscountSourceState('manual');
    }, []);

    const setCreditsUsed = useCallback((value: number) => {
        const parsed = Number(value);
        if (!Number.isFinite(parsed) || parsed <= 0) {
            setCreditsUsedState(0);
            return;
        }
        setCreditsUsedState(roundMoney(parsed));
    }, []);

    const setCustomer = (c: Customer) => {
        const fallbackPlaceOfSupply = c.gstin
            ? c.placeOfSupply
            : defaultPlaceOfSupply;
        const resolvedPlaceOfSupply = resolveBuyerPlaceOfSupply(
            c.gstin,
            fallbackPlaceOfSupply,
            shopDetails,
        );

        setCustomerState({
            ...c,
            placeOfSupply: resolvedPlaceOfSupply,
        });

        setTransportDetailsState((prev) => ({
            ...prev,
            transportMode: c.transportMode || prev.transportMode,
            placeOfSupply:
                resolvedPlaceOfSupply || prev.placeOfSupply || defaultPlaceOfSupply,
            poNumber: c.poNumber || prev.poNumber,
            poDate: c.poDate || prev.poDate,
            placeOfDelivery:
                c.shippingAddress || c.billingAddress || prev.placeOfDelivery,
        }));

        const customerDiscountType = normalizeDiscountType(c.defaultBillDiscountType);
        const customerDiscountValue = normalizeDiscountValue(
            c.defaultBillDiscountValue,
            customerDiscountType,
        );

        if (customerDiscountValue > 0) {
            setBillDiscountTypeState(customerDiscountType);
            setBillDiscountValueState(customerDiscountValue);
            setBillDiscountSourceState('customer');
        } else {
            setBillDiscountTypeState('NONE');
            setBillDiscountValueState(0);
            setBillDiscountSourceState('none');
        }
    };

    return {
        currentStep,
        customer,
        cart,
        paymentMode,
        paymentMethod,
        partialAmount,
        partialPaymentMode,
        creditsUsed,
        transportDetails,
        invoiceId,
        billingType,
        tandc,
        billDiscountType,
        billDiscountValue,
        billDiscountSource,
        gstMode,
        paymentRef,

        setCustomer,
        setPaymentMode,
        setPaymentMethod,
        setPartialAmount,
        setPartialPaymentMode,
        setCreditsUsed,
        setTransportDetails: setTransportDetailsState,
        setBillingType,
        setTandc,
        setBillDiscountType,
        setBillDiscountValue,
        setPaymentRef,

        addToCart,
        updateQty,
        updatePrice,
        updateItem,
        removeItem,
        clearCart,

        totals: calculateTotals(),

        goToStep,
        nextStep,
        prevStep,
        resetBilling,
    };
}
