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
    BillingTaxMode,
    NonGstSubMode,
    InvoiceAttachment,
} from '../components/billing/types';
import { useShop } from '@/context/ShopContext';
import {
    extractStateCodeFromGstin,
    getStateLabelFromCode,
    isInterStateTransaction,
    normalizeStateCode,
    resolveBuyerPlaceOfSupply,
    resolveDefaultPlaceOfSupply,
    resolveStateCodeFromStateName,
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

const normalizeInvoiceAttachment = (
    value: unknown,
): InvoiceAttachment | null => {
    if (!value || typeof value !== 'object') return null;
    const row = value as Record<string, unknown>;
    const name = String(row.name || '').trim();
    const size = Number(row.size || 0);
    if (!name) return null;
    return {
        name,
        size: Number.isFinite(size) && size >= 0 ? size : 0,
        type: String(row.type || '').trim() || undefined,
        lastModified: Number.isFinite(Number(row.lastModified))
            ? Number(row.lastModified)
            : undefined,
        url: String(row.url || '').trim() || undefined,
    };
};

const parseInvoiceAttachments = (value: unknown): InvoiceAttachment[] => {
    if (Array.isArray(value)) {
        return value
            .map((row) => normalizeInvoiceAttachment(row))
            .filter((row): row is InvoiceAttachment => Boolean(row));
    }

    if (typeof value === 'string' && value.trim()) {
        try {
            const parsed = JSON.parse(value);
            if (Array.isArray(parsed)) {
                return parsed
                    .map((row) => normalizeInvoiceAttachment(row))
                    .filter((row): row is InvoiceAttachment => Boolean(row));
            }
            if (
                parsed &&
                typeof parsed === 'object' &&
                Array.isArray((parsed as any).invoiceAttachments)
            ) {
                return (parsed as any).invoiceAttachments
                    .map((row: unknown) => normalizeInvoiceAttachment(row))
                    .filter((row: InvoiceAttachment | null): row is InvoiceAttachment => Boolean(row));
            }
        } catch {
            return [];
        }
    }

    if (
        value &&
        typeof value === 'object' &&
        Array.isArray((value as any).invoiceAttachments)
    ) {
        return (value as any).invoiceAttachments
            .map((row: unknown) => normalizeInvoiceAttachment(row))
            .filter((row: InvoiceAttachment | null): row is InvoiceAttachment => Boolean(row));
    }

    return [];
};

export function useBillingState() {
    const { shopDetails } = useShop();
    const gstMode = shopDetails.gstMode || 'exclusive';
    const taxMode = String(shopDetails.taxMode || 'GST').toUpperCase() === 'NON_GST'
        ? 'NON_GST'
        : 'GST';

    const [billingTaxMode, setBillingTaxMode] = useState<BillingTaxMode>(taxMode);
    const [nonGstSubMode, setNonGstSubMode] = useState<NonGstSubMode>('WITH_CUSTOMER');
    const isGstMode = billingTaxMode === 'GST';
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
    const [roundOff, setRoundOff] = useState(true);
    const [transportDetails, setTransportDetailsState] = useState<TransportDetails>(
        () => ({
            ...EMPTY_TRANSPORT,
            placeOfSupply: defaultPlaceOfSupply,
        }),
    );
    const [invoiceId, setInvoiceId] = useState<string>('DRAFT');
    const [billingType, setBillingType] = useState<BillingType>('Invoice');
    const [tandc, setTandc] = useState(true);
    const [billDiscountType, setBillDiscountTypeState] = useState<DiscountType>('PERCENT');
    const [billDiscountValue, setBillDiscountValueState] = useState<number>(0);
    const [billDiscountSource, setBillDiscountSourceState] = useState<DiscountSource>('none');
    const [isBillDiscountEnabled, setIsBillDiscountEnabledState] = useState(false);
    const [invoiceNote, setInvoiceNoteState] = useState('');
    const [invoiceAttachments, setInvoiceAttachmentsState] = useState<InvoiceAttachment[]>([]);
    const [paymentRef, setPaymentRef] = useState('');
    const [dueDate, setDueDateState] = useState<Date | null>(null);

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
                    description: String(product.description || '').trim(),
                    gstRate,
                    unit: product.unit || shopDetails?.defaultUnit || 'PCS',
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

        const isInterState = isGstMode
            ? isInterStateTransaction(
                customer?.gstin,
                transportDetails.placeOfSupply,
                shopDetails,
            )
            : false;
        const normalizedBillDiscountType = isBillDiscountEnabled ? normalizeDiscountType(billDiscountType) : 'NONE';
        const normalizedBillDiscountValue = isBillDiscountEnabled ? normalizeDiscountValue(
            billDiscountValue,
            normalizedBillDiscountType,
        ) : 0;

        if (!isGstMode) {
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

                itemDiscountAmount += lineDiscountAmount;
                subtotal += lineSubtotal;
            });
        } else if (gstMode === 'exclusive') {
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
            grossTotal: roundMoney(originalSubtotal),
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
            grandTotal: roundOff ? Math.round(grandTotal) : roundMoney(grandTotal),
            roundOff,
            count: cart.reduce((acc, item) => acc + (Number(item.qty) || 0), 0),
        };
    }, [
        cart,
        billDiscountType,
        billDiscountValue,
        gstMode,
        isGstMode,
        customer?.gstin,
        transportDetails.placeOfSupply,
        shopDetails,
        isBillDiscountEnabled,
        roundOff,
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
        setRoundOff(true);
        setTransportDetailsState({
            ...EMPTY_TRANSPORT,
            placeOfSupply: defaultPlaceOfSupply,
        });
        setInvoiceId('DRAFT');
        setBillingType('Invoice');
        setTandc(true);
        setBillDiscountTypeState('PERCENT');
        setBillDiscountValueState(0);
        setBillDiscountSourceState('none');
        setIsBillDiscountEnabledState(false);
        setInvoiceNoteState('');
        setInvoiceAttachmentsState([]);
        setPaymentRef('');
        setBillingTaxMode(taxMode);
        setNonGstSubMode('WITH_CUSTOMER');
        setDueDateState(null);
    }, [defaultPlaceOfSupply, taxMode]);

    const setBillDiscountType = useCallback((type: DiscountType) => {
        const normalizedType = normalizeDiscountType(type);
        setBillDiscountTypeState(normalizedType === 'NONE' ? 'PERCENT' : normalizedType);
        setBillDiscountSourceState('manual');
        if (billDiscountValue > 0) {
            setIsBillDiscountEnabledState(true);
        }
    }, [billDiscountValue]);

    const setIsBillDiscountEnabled = useCallback((value: boolean) => {
        setIsBillDiscountEnabledState(value);
        if (value && billDiscountType === 'NONE') {
            setBillDiscountTypeState('PERCENT');
        }
    }, [billDiscountType]);

    const setBillDiscountValue = useCallback((value: number) => {
        const n = Math.max(0, Number(value) || 0);
        setBillDiscountValueState(n);
        setBillDiscountSourceState('manual');
        if (n > 0) {
            setIsBillDiscountEnabledState(true);
        }
    }, []);

    const setCreditsUsed = useCallback((value: number) => {
        const parsed = Number(value);
        if (!Number.isFinite(parsed) || parsed <= 0) {
            setCreditsUsedState(0);
            return;
        }
        setCreditsUsedState(roundMoney(parsed));
    }, []);

    const setDueDate = useCallback((date: Date | null) => {
        setDueDateState(date);
    }, []);

    const setInvoiceNote = useCallback((value: string) => {
        setInvoiceNoteState(String(value || ''));
    }, []);

    const setInvoiceAttachments = useCallback((value: InvoiceAttachment[]) => {
        const normalized = Array.isArray(value)
            ? value
                .map((row) => normalizeInvoiceAttachment(row))
                .filter((row): row is InvoiceAttachment => Boolean(row))
            : [];
        setInvoiceAttachmentsState(normalized);
    }, []);

    const setCustomer = (c: Customer) => {
        const buyerStateCode =
            normalizeStateCode(c.stateCode || '')
            || resolveStateCodeFromStateName(c.stateName || '');
        const fallbackPlaceOfSupply = buyerStateCode
            ? getStateLabelFromCode(buyerStateCode)
            : (c.placeOfSupply || defaultPlaceOfSupply);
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
            setIsBillDiscountEnabled(true);
        } else {
            setBillDiscountTypeState('NONE');
            setBillDiscountValueState(0);
            setBillDiscountSourceState('none');
            setIsBillDiscountEnabled(false);
        }

        if (c.paymentDays && c.paymentDays > 0) {
            const date = new Date();
            date.setDate(date.getDate() + c.paymentDays);
            setDueDateState(date);
        } else {
            setDueDateState(null);
        }
    };

    const loadInvoice = useCallback((inv: any) => {
        if (!inv) return;

        // Defensive mapping for customer details
        const customerData = {
            id: inv.customerId || inv.customer?.id || (inv.customer && typeof inv.customer === 'object' ? (inv.customer as any).id : null),
            name: inv.customerName || inv.customer?.name || (typeof inv.customer === 'string' ? inv.customer : 'Walk-in Customer'),
            phone: inv.customerPhone || inv.customer?.phone || '',
            email: inv.customerEmail || inv.customer?.email || '',
            billingAddress: inv.customerAddress || inv.customer?.billing || inv.customer?.billingAddress || '',
            gstin: inv.customerGstin || inv.customer?.gstin || '',
            placeOfSupply: inv.placeOfSupply || inv.customer?.placeOfSupply || defaultPlaceOfSupply,
        };

        setCustomerState(customerData as any);

        // Defensive mapping for line items
        const rawItems = inv.items || inv.invoiceItems || inv.products || [];
        const loadedItems = (Array.isArray(rawItems) ? rawItems : []).map((item: any) => {
            const productInfo = item.item || item.product || {};
            const resolvedName = String(
                item.name || productInfo.name || item.description || 'Unnamed Item',
            ).trim();
            const resolvedDescription = String(
                item.lineDescription || item.description || '',
            ).trim();
            return {
                id: (item.itemId && (item.item || item.product)) ? item.itemId : `loaded-${item.id}`,
                itemId: (item.itemId && (item.item || item.product)) ? item.itemId : null,
                sku: item.sku || productInfo.sku || '',
                name: resolvedName || 'Unnamed Item',
                description:
                    resolvedDescription &&
                    resolvedDescription.toLowerCase() !== resolvedName.toLowerCase()
                        ? resolvedDescription
                        : '',
                price: Number(item.unitPrice || item.price || 0),
                qty: Number(item.quantity || item.qty || 0),
                stock: Number(item.stock || productInfo.stock || 9999), // Fallback for loaded items
                gstRate: Number(item.taxRate || item.gstRate || 0),
                hsn: item.hsnCode || item.hsn || productInfo.hsnCode || '',
                unit: item.unit || productInfo.unit || 'PCS',
                itemDiscountType: (item.discountType || 'NONE') as any,
                itemDiscountValue: Number(item.discountValue || 0),
                itemDiscountAmount: Number(item.discountAmount || 0),
            };
        });

        setCart(loadedItems);

        // Global settings
        const loadedDiscountType = normalizeDiscountType(inv.billDiscountType || inv.discountType);
        const loadedDiscountValue = Number(inv.billDiscountValue || inv.discountValue || inv.discountPercent || 0);
        setBillDiscountTypeState(loadedDiscountType);
        setBillDiscountValueState(loadedDiscountValue);
        setIsBillDiscountEnabled(loadedDiscountType !== 'NONE' && loadedDiscountValue > 0);
        setRoundOff(inv.roundOff ?? true);

        // Transport/Order details
        setTransportDetailsState({
            poNumber: inv.poNumber || '',
            poDate: inv.poDate || '',
            vehicleNumber: inv.vehicleNumber || '',
            placeOfSupply: inv.placeOfSupply || customerData.placeOfSupply || defaultPlaceOfSupply,
            transportMode: inv.transportMode || 'Road',
            placeOfDelivery: inv.placeOfDelivery || '',
        });
        setInvoiceId(inv.id);
        const invTaxMode = String(inv.taxMode || 'GST').toUpperCase() === 'NON_GST' ? 'NON_GST' : 'GST';
        setBillingTaxMode(invTaxMode);
        setBillingType(inv.status === 'QUOTATION' ? 'Quotation' : 'Invoice');
        setDueDateState(inv.dueDate ? new Date(inv.dueDate) : null);
        setInvoiceNoteState(String(inv.invoiceNote || inv.deliveryNote || ''));
        setInvoiceAttachmentsState(
            parseInvoiceAttachments(inv.invoiceAttachments ?? inv.paymentTerms),
        );
    }, [defaultPlaceOfSupply]);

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
        isBillDiscountEnabled,
        invoiceNote,
        invoiceAttachments,
        gstMode,
        taxMode,
        billingTaxMode,
        nonGstSubMode,
        isGstMode,
        paymentRef,
        roundOff, // Added roundOff
        setRoundOff, // Added setRoundOff
        dueDate,
        setDueDate,
        setInvoiceNote,
        setInvoiceAttachments,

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
        setIsBillDiscountEnabled,
        setPaymentRef,
        setBillingTaxMode,
        setNonGstSubMode,

        addToCart,
        updateQty,
        updatePrice,
        updateItem,
        removeItem,
        clearCart,
        loadInvoice,

        totals: calculateTotals(),

        goToStep,
        nextStep,
        prevStep,
        resetBilling,
    };
}
