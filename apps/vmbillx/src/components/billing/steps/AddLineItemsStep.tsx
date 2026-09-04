'use client';
import React, { useState, useEffect, useRef } from 'react';
import { CartItem, Product, Customer, DiscountType, DiscountSource, InvoiceAttachment } from '../types';
import { Button } from '@/components/ui/Button';
import { Switch } from '@/components/ui/Switch';
import { appNotify } from '@/lib/appDialog';
import { useShop } from '@/context/ShopContext';
import {
    buildGstRateOptions,
    normalizeGstRate,
    normalizeGstRates,
    resolveDefaultGstRate
} from '@/utils/gstRates';
import {
    Search,
    Plus,
    Trash2,
    MoreHorizontal,
    ArrowRight,
    ArrowLeft,
    Box,
    FileText
} from 'lucide-react';

type CustomChargeConfig = {
    id: string;
    name: string;
    amount: string;
    gstRate: number;
    enabled: boolean;
};

interface AddLineItemsStepProps {
    customer: Customer;
    cart: CartItem[];
    billDiscountType: DiscountType;
    billDiscountValue: number;
    billDiscountSource: DiscountSource;
    onBillDiscountTypeChange: (value: DiscountType) => void;
    onBillDiscountValueChange: (value: number) => void;
    invoiceNote: string;
    onInvoiceNoteChange: (value: string) => void;
    invoiceAttachments: InvoiceAttachment[];
    onInvoiceAttachmentsChange: (value: InvoiceAttachment[]) => void;
    onAddToCart: (product: Product, gstRate: number) => Promise<void>;
    onUpdateQty: (id: string | number, qty: number) => void;
    onUpdatePrice: (id: string | number, price: number) => void;
    onUpdateItem?: (id: string | number, updates: Partial<CartItem>) => void;
    onRemoveItem: (id: string | number) => void;
    onClearCart?: () => void;
    onNext: () => void;
    onBack: () => void;
    hideFooter?: boolean;
    isEdit?: boolean;
    roundOff: boolean;
    onRoundOffChange: (val: boolean) => void;
    isBillDiscountEnabled: boolean;
    onIsBillDiscountEnabledChange: (val: boolean) => void;
}

export function AddLineItemsStep({
    customer,
    cart,
    billDiscountType,
    billDiscountValue,
    billDiscountSource,
    onBillDiscountTypeChange,
    onBillDiscountValueChange,
    invoiceNote,
    onInvoiceNoteChange,
    invoiceAttachments,
    onInvoiceAttachmentsChange,
    onAddToCart,
    onUpdateQty,
    onUpdatePrice,
    onUpdateItem,
    onRemoveItem,
    onClearCart,
    onNext,
    onBack,
    hideFooter = false,
    isEdit = false,
    roundOff,
    onRoundOffChange,
    isBillDiscountEnabled,
    onIsBillDiscountEnabledChange
}: AddLineItemsStepProps) {
    const { shopDetails } = useShop();
    const isGstMode = String(shopDetails.taxMode || 'GST').toUpperCase() !== 'NON_GST';
    const configuredGstRates = normalizeGstRates(shopDetails.gstRates);
    const defaultGstRate = resolveDefaultGstRate(
        configuredGstRates,
        shopDetails.defaultGstRate
    );
    const [products, setProducts] = useState<Product[]>([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [showResults, setShowResults] = useState(false);
    const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);
    const [selectedIndex, setSelectedIndex] = useState(-1);
    const [showNoteEditor, setShowNoteEditor] = useState(false);
    const [showQuickCustomCharges, setShowQuickCustomCharges] = useState(false);
    const [isUploadingFiles, setIsUploadingFiles] = useState(false);
    const [qtyDrafts, setQtyDrafts] = useState<Record<string, string>>({});
    const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});

    const searchContainerRef = useRef<HTMLDivElement>(null);
    const searchInputRef = useRef<HTMLInputElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';
    const getToken = () => localStorage.getItem('token');
    const normalizeCodeToken = (value: unknown) =>
        String(value ?? '')
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]/g, '');

    // Fetch products
    useEffect(() => {
        const fetchProducts = async () => {
            try {
                const token = getToken();
                const res = await fetch(`${API_URL}/items`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                if (res.ok) {
                    const data = await res.json();
                    const mapped = Array.isArray(data)
                        ? data.map((item: any) => ({
                            id: item.id,
                            name: item.name,
                            sku: item.sku || '',
                            hsn: item.hsnCode || item.hsn || '',
                            unit: item.unit || 'PCS',
                            price: Number(item.price || 0),
                            stock: Number(item.stock || 0),
                            taxRate: Number(item.taxRate ?? item.gstRate ?? defaultGstRate),
                            defaultDiscountType: (['PERCENT', 'AMOUNT'].includes(String(item.defaultDiscountType || '').toUpperCase())
                                ? String(item.defaultDiscountType).toUpperCase()
                                : 'NONE') as DiscountType,
                            defaultDiscountValue: Number(item.defaultDiscountValue || 0),
                        }))
                        : [];
                    setProducts(mapped);
                }
            } catch (e) {
                console.error('Failed to fetch products:', e);
            }
        };
        fetchProducts();
    }, [API_URL, defaultGstRate]);

    // Filter products & Reset selection
    useEffect(() => {
        if (!searchQuery.trim()) {
            setFilteredProducts([]);
            setShowResults(false);
            setSelectedIndex(-1);
            return;
        }

        const lowerQuery = searchQuery.trim().toLowerCase();
        const normalizedQuery = normalizeCodeToken(lowerQuery);
        const filtered = products.filter((p) => {
            const name = String(p.name || '').toLowerCase();
            const sku = String(p.sku || '').toLowerCase();
            const hsn = String((p as any).hsn ?? (p as any).hsnCode ?? '')
                .trim()
                .toLowerCase();
            const normalizedHsn = normalizeCodeToken(hsn);
            return (
                name.includes(lowerQuery) ||
                sku.includes(lowerQuery) ||
                hsn.includes(lowerQuery) ||
                (normalizedQuery ? normalizedHsn.includes(normalizedQuery) : false)
            );
        });
        setFilteredProducts(filtered);
        setShowResults(true);
        setSelectedIndex(-1);
    }, [searchQuery, products]);

    useEffect(() => {
        setQtyDrafts((prev) => {
            const existingIds = new Set(cart.map((line) => String(line.id)));
            const next = Object.fromEntries(
                Object.entries(prev).filter(([id]) => existingIds.has(id)),
            );
            return Object.keys(next).length === Object.keys(prev).length ? prev : next;
        });
    }, [cart]);

    useEffect(() => {
        if (invoiceNote && invoiceNote.trim()) {
            setShowNoteEditor(true);
        }
    }, [invoiceNote]);

    useEffect(() => {
        if (shopDetails.allowDecimalQty) return;

        let changed = false;
        cart.forEach((line) => {
            const qty = Number(line.qty || 0);
            if (!Number.isFinite(qty)) return;
            const wholeQty = Math.max(0, Math.trunc(qty));
            if (Math.abs(qty - wholeQty) <= 0.00001) return;
            changed = true;
            if (onUpdateItem) {
                onUpdateItem(String(line.id), { qty: wholeQty });
            } else {
                onUpdateQty(String(line.id), wholeQty);
            }
        });

        if (changed) {
            setQtyDrafts({});
        }
    }, [cart, onUpdateItem, onUpdateQty, shopDetails.allowDecimalQty]);

    // Close search dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (searchContainerRef.current && !searchContainerRef.current.contains(event.target as Node)) {
                setShowResults(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);

    // Fetch GST rate from HSN Master
    const fetchGstRate = async (hsnCode: string): Promise<number> => {
        if (!isGstMode) return 0;
        if (!hsnCode) return defaultGstRate;
        try {
            const token = getToken();
            const res = await fetch(`${API_URL}/master/hsn/${hsnCode}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                const normalized = normalizeGstRate(data.gstRate);
                return normalized ?? defaultGstRate;
            }
        } catch (e) {
            console.error('Failed to fetch GST rate:', e);
        }
        return defaultGstRate;
    };

    const handleSelectProduct = async (product: Product) => {
        const isInventoryItem = !String(product.id || '').toLowerCase().startsWith('custom-');
        const availableStock = Number(product.stock || 0);
        if (!shopDetails.allowNegativeStock && isInventoryItem && Number.isFinite(availableStock)) {
            const existingQty = Number(
                cart.find((line) => String(line.id) === String(product.id))?.qty || 0,
            );
            const nextQty = existingQty + 1;
            if (nextQty > Math.max(0, availableStock)) {
                alert(
                    `Cannot add more for ${product.name}. Available stock is ${availableStock}.`,
                );
                return;
            }
        }

        setSearchQuery('');
        setShowResults(false);
        const productTaxRate = normalizeGstRate((product as any).taxRate);
        const hsnRate = productTaxRate === null
            ? await fetchGstRate(product.hsn)
            : productTaxRate;
        const gstRate = isGstMode ? (productTaxRate ?? hsnRate ?? defaultGstRate) : 0;
        await onAddToCart(product, gstRate);
        searchInputRef.current?.focus();
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (!showResults || filteredProducts.length === 0) return;

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setSelectedIndex(prev => (prev < filteredProducts.length - 1 ? prev + 1 : prev));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setSelectedIndex(prev => (prev > 0 ? prev - 1 : -1));
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (selectedIndex >= 0 && filteredProducts[selectedIndex]) {
                handleSelectProduct(filteredProducts[selectedIndex]);
            }
        } else if (e.key === 'Escape') {
            setShowResults(false);
        }
    };

    const handleAddCustomItem = async () => {
        const customProduct: Product = {
            id: `custom-${Date.now()}`,
            name: '',
            sku: '',
            hsn: '',
            price: 0,
            stock: 0,
            unit: '',
            initialQty: 0,
        };
        await onAddToCart(customProduct, isGstMode ? defaultGstRate : 0);
    };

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
    ) => {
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

    const getItemDiscountAmount = (item: CartItem) => {
        const lineTotal = (Number(item.price) || 0) * (Number(item.qty) || 0);
        const discountType = normalizeDiscountType(item.itemDiscountType);
        const discountValue = normalizeDiscountValue(item.itemDiscountValue, discountType);
        return resolveDiscountAmount(lineTotal, discountType, discountValue);
    };

    const getLineTotalAfterItemDiscount = (item: CartItem) => {
        const lineTotal = (Number(item.price) || 0) * (Number(item.qty) || 0);
        const discountAmount = getItemDiscountAmount(item);
        return Math.max(0, lineTotal - discountAmount);
    };

    const getEffectiveUnitPrice = (item: CartItem) => {
        const qty = Number(item.qty) || 0;
        if (!Number.isFinite(qty) || qty <= 0) {
            return Number(item.price) || 0;
        }
        return getLineTotalAfterItemDiscount(item) / qty;
    };

    // Calculate totals
    const calculateTotals = () => {
        const gstMode = shopDetails.gstMode || 'exclusive';
        let subtotal = 0;
        let originalSubtotal = 0;
        let taxAmount = 0;
        let grandTotal = 0;
        let cgst = 0;
        let sgst = 0;
        let igst = 0;
        let taxableAmount = 0;
        let itemDiscountAmount = 0;
        let billDiscountAmount = 0;

        // Determine if inter-state transaction
        const shopGstin = shopDetails.gstin || '';
        const isInterState = isGstMode && Boolean(
            customer?.gstin &&
            shopGstin &&
            customer.gstin.substring(0, 2) !== shopGstin.substring(0, 2),
        );
        const normalizedBillDiscountType = isBillDiscountEnabled ? normalizeDiscountType(billDiscountType) : 'NONE';
        const normalizedBillDiscountValue = isBillDiscountEnabled ? normalizeDiscountValue(
            billDiscountValue,
            normalizedBillDiscountType,
        ) : 0;

        if (!isGstMode) {
            cart.forEach(item => {
                const lineTotal = (Number(item.price) || 0) * (Number(item.qty) || 0);
                const lineDiscountAmount = getItemDiscountAmount(item);
                const lineSubtotal = lineTotal - lineDiscountAmount;
                originalSubtotal += lineTotal;
                itemDiscountAmount += lineDiscountAmount;
                subtotal += lineSubtotal;
            });
        } else if (gstMode === 'exclusive') {
            cart.forEach(item => {
                const lineTotal = (Number(item.price) || 0) * (Number(item.qty) || 0);
                const lineDiscountAmount = getItemDiscountAmount(item);
                const lineSubtotal = lineTotal - lineDiscountAmount;
                const itemTax = (lineSubtotal * (Number(item.gstRate) || 0) / 100);
                originalSubtotal += lineTotal;
                itemDiscountAmount += lineDiscountAmount;
                subtotal += lineSubtotal;
                taxAmount += itemTax;

                if (isInterState) {
                    igst += itemTax;
                } else {
                    cgst += itemTax / 2;
                    sgst += itemTax / 2;
                }
            });
        } else {
            cart.forEach(item => {
                const lineTotal = (Number(item.price) || 0) * (Number(item.qty) || 0);
                const lineDiscountAmount = getItemDiscountAmount(item);
                const discountedLineTotal = lineTotal - lineDiscountAmount;
                const itemTax = (discountedLineTotal * (Number(item.gstRate) || 0)) / (100 + (Number(item.gstRate) || 0));
                const lineSubtotal = discountedLineTotal - itemTax;
                originalSubtotal += lineTotal;
                itemDiscountAmount += lineDiscountAmount;
                subtotal += lineSubtotal;
                taxAmount += itemTax;

                if (isInterState) {
                    igst += itemTax;
                } else {
                    cgst += itemTax / 2;
                    sgst += itemTax / 2;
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
        taxAmount *= billDiscountFactor;
        cgst *= billDiscountFactor;
        sgst *= billDiscountFactor;
        igst *= billDiscountFactor;
        grandTotal = taxableAmount + taxAmount;

        if (roundOff) {
            grandTotal = Math.round(grandTotal);
        }

        const totalDiscountAmount = itemDiscountAmount + billDiscountAmount;
        const effectiveDiscountPercent = originalSubtotal > 0
            ? (totalDiscountAmount / originalSubtotal) * 100
            : 0;

        const round = (val: number) => Math.round((val + Number.EPSILON) * 100) / 100;
        return {
            subtotal: round(subtotal),
            taxableAmount: round(taxableAmount),
            itemDiscountAmount: round(itemDiscountAmount),
            billDiscountType: normalizedBillDiscountType,
            billDiscountValue: round(normalizedBillDiscountValue),
            billDiscountAmount: round(billDiscountAmount),
            discountAmount: round(totalDiscountAmount),
            discountPercent: round(effectiveDiscountPercent),
            taxAmount: round(taxAmount),
            grandTotal: round(grandTotal),
            cgst: round(cgst),
            sgst: round(sgst),
            igst: round(igst),
            isInterState,
        };
    };

    const totals = calculateTotals();
    const inventoryDefaultDiscountLines = cart.filter(
        (item) =>
            item.itemDiscountSource === 'inventory' &&
            normalizeDiscountType(item.itemDiscountType) !== 'NONE' &&
            normalizeDiscountValue(item.itemDiscountValue, normalizeDiscountType(item.itemDiscountType)) > 0,
    ).length;
    const configuredCustomCharges = (shopDetails.customCharges || []).filter(charge =>
        charge.enabled && charge.name && charge.name.trim().length > 0
    );
    const parseChargeAmount = (value: unknown) => {
        if (typeof value === 'number' && Number.isFinite(value)) {
            return Math.max(0, value);
        }
        const normalized = String(value ?? '')
            .replace(/,/g, '')
            .replace(/[^\d.-]/g, '');
        const parsed = Number(normalized);
        return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
    };
    const selectedCustomChargeItems = cart.filter(item => String(item.sku || '').startsWith('CUSTOM_CHARGE:'));
    const selectedCustomChargeCount = selectedCustomChargeItems.length;

    const isCustomChargeSelected = (chargeId: string) =>
        cart.some(item => item.sku === `CUSTOM_CHARGE:${chargeId}`);

    const handleToggleCustomCharge = async (charge: CustomChargeConfig) => {
        const skuCode = `CUSTOM_CHARGE:${charge.id}`;
        const existing = cart.find(item => item.sku === skuCode);

        if (existing) {
            onRemoveItem(String(existing.id));
            return;
        }

        if (selectedCustomChargeCount >= 3) return;

        const amount = parseChargeAmount(charge.amount);
        const gstRate = isGstMode
            ? (Number.isFinite(Number(charge.gstRate))
                ? Number(charge.gstRate)
                : defaultGstRate)
            : 0;
        const product: Product = {
            id: `custom-charge-${charge.id}`,
            name: charge.name,
            sku: skuCode,
            hsn: isGstMode ? '99' : '',
            price: Number.isFinite(amount) ? amount : 0,
            stock: 9999,
            unit: 'NA',
        };
        await onAddToCart(product, gstRate);
    };

    const getCustomChargeButtonClass = (selected: boolean, reachedLimit: boolean, compact = false) => {
        const base = compact
            ? 'px-3 py-2.5 text-xs'
            : 'px-2 py-2 text-[11px]';
        if (selected) {
            return `${base} rounded-lg font-bold border transition-all flex items-center justify-between gap-2 border-[var(--primary)] bg-[var(--primary)] text-white shadow-sm`;
        }
        if (reachedLimit) {
            return `${base} rounded-lg font-bold border transition-all flex items-center justify-between gap-2 border-[var(--card-border)] text-[var(--text-muted)] bg-[var(--bg-secondary)] cursor-not-allowed opacity-70`;
        }
        return `${base} rounded-lg font-bold border transition-all flex items-center justify-between gap-2 border-[var(--card-border)] text-[var(--text-secondary)] bg-[var(--card-bg)] hover:border-[var(--primary)] hover:bg-[var(--bg-secondary)]`;
    };

    const getItemGstRateOptions = (currentRate: number) =>
        isGstMode ? buildGstRateOptions(configuredGstRates, currentRate) : [0];
    const quantityDecimals = shopDetails.allowDecimalQty ? 2 : 0;
    const floorToAllowedPrecision = (value: number) => {
        if (!Number.isFinite(value)) return 0;
        const safeValue = Math.max(0, value);
        const precision = Math.max(0, quantityDecimals);
        const factor = 10 ** precision;
        const floored = Math.floor((safeValue + Number.EPSILON) * factor) / factor;
        return Number(floored.toFixed(precision));
    };

    const sanitizeQtyDraft = (rawValue: string) => {
        const cleaned = String(rawValue ?? '').replace(/[^\d.]/g, '');
        if (!cleaned) return '';

        const [integerRaw, ...fractionParts] = cleaned.split('.');
        const integerPart = (integerRaw || '0').replace(/^0+(?=\d)/, '') || '0';

        if (quantityDecimals <= 0) return integerPart;

        const hasDot = cleaned.includes('.');
        const fractionRaw = fractionParts.join('');
        const fractionPart = fractionRaw.slice(0, quantityDecimals);

        if (!hasDot) return integerPart;
        return `${integerPart}.${fractionPart}`;
    };

    const validateQtyAgainstStock = (
        id: string | number,
        nextQty: number,
    ): { blocked: boolean; correctedQty: number } => {
        const targetLine = cart.find((line) => String(line.id) === String(id));
        const isInventoryLine =
            targetLine && !String(targetLine.id || '').toLowerCase().startsWith('custom-');
        const availableStock = Number(targetLine?.stock || 0);

        if (
            !shopDetails.allowNegativeStock &&
            isInventoryLine &&
            Number.isFinite(availableStock) &&
            nextQty > Math.max(0, availableStock)
        ) {
            alert(
                `Cannot set quantity more than available stock (${availableStock}) for ${targetLine?.name || 'this item'}.`,
            );
            return {
                blocked: true,
                correctedQty: floorToAllowedPrecision(availableStock),
            };
        }

        return { blocked: false, correctedQty: nextQty };
    };

    // Helper to safely update field if handler exists
    const safeUpdate = (id: string | number, field: string, value: any) => {
        if (onUpdateItem) {
            onUpdateItem(String(id), { [field]: value });
        } else if (field === 'price') {
            onUpdatePrice(String(id), value);
        } else if (field === 'qty') {
            onUpdateQty(String(id), value);
        } else if (field === 'unit') {
            // If onUpdateItem is not provided, and there's no specific onUpdateUnit,
            // we can still use onUpdateItem if it's available for other fields.
            // However, if onUpdateItem is not provided, this branch will only be reached
            // if we explicitly add an onUpdateUnit prop, which is not currently in AddLineItemsStepProps.
            // For now, if onUpdateItem is not present, 'unit' updates will not be handled by specific props.
            // The primary way to update 'unit' is via onUpdateItem.
            // This 'else if' is added to acknowledge the 'unit' field as per instruction,
            // but without a specific 'onUpdateUnit' prop, it relies on onUpdateItem.
            // If onUpdateItem is not present, this will effectively do nothing,
            // which is consistent with how other non-price/qty fields would behave without onUpdateItem.
        }
    };

    const sanitizeNumericInput = (
        rawValue: string,
        options?: { max?: number; decimals?: number },
    ) => {
        const decimals = Number.isFinite(options?.decimals)
            ? Math.max(0, Number(options?.decimals))
            : 2;
        const cleaned = String(rawValue ?? '').replace(/[^\d.]/g, '');
        if (!cleaned) return 0;

        const [integerRaw, ...fractionParts] = cleaned.split('.');
        const integerPart = integerRaw || '0'; // Keep leading zeros for draft support
        const fractionRaw = fractionParts.join('');
        const fractionPart =
            decimals > 0 ? fractionRaw.slice(0, decimals) : '';
        const normalized = fractionParts.length > 0
            ? `${integerPart}.${fractionPart}`
            : integerPart;

        let parsed = Number(normalized);
        if (!Number.isFinite(parsed) || parsed < 0) parsed = 0;
        if (Number.isFinite(options?.max)) {
            parsed = Math.min(parsed, Number(options?.max));
        }
        return parsed;
    };

    const handleFocusReplace = (
        event: React.FocusEvent<HTMLInputElement | HTMLSelectElement>,
    ) => {
        // One-click replace behavior: selecting existing value lets the next keypress overwrite it.
        const input = event.currentTarget;
        requestAnimationFrame(() => {
            if (input && 'select' in input && typeof input.select === 'function') {
                input.select();
            }
        });
    };

    const handleAttachFiles = () => {
        fileInputRef.current?.click();
    };

    const handleFilesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        if (files.length === 0) return;
        e.currentTarget.value = '';
        const uploadFiles = async () => {
            const token = getToken();
            if (!token) {
                appNotify('Login required to upload invoice files.', 'error');
                return;
            }

            const formData = new FormData();
            files.forEach((file) => formData.append('files', file));
            setIsUploadingFiles(true);
            try {
                const response = await fetch(`${API_URL}/invoices/attachments/upload`, {
                    method: 'POST',
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                    body: formData,
                });
                const payload = await response.json().catch(() => ({}));
                if (!response.ok) {
                    const msg = Array.isArray(payload?.message)
                        ? payload.message.join(', ')
                        : payload?.message || 'Failed to upload files';
                    throw new Error(msg);
                }

                const uploaded = Array.isArray(payload?.files)
                    ? payload.files.map((file: any) => ({
                        name: String(file?.name || '').trim() || 'attachment',
                        size: Number(file?.size || 0),
                        type: String(file?.type || '').trim() || undefined,
                        lastModified: Number.isFinite(Number(file?.lastModified))
                            ? Number(file.lastModified)
                            : Date.now(),
                        url: String(file?.url || '').trim() || undefined,
                    }))
                    : [];

                onInvoiceAttachmentsChange([...(invoiceAttachments || []), ...uploaded]);
                appNotify(`${uploaded.length || files.length} file(s) uploaded.`, 'success');
            } catch (error: any) {
                appNotify(String(error?.message || 'Unable to upload files.'), 'error');
            } finally {
                setIsUploadingFiles(false);
            }
        };

        void uploadFiles();
    };

    const removeAttachedFile = (index: number) => {
        onInvoiceAttachmentsChange(
            (invoiceAttachments || []).filter((_, i) => i !== index),
        );
    };

    const handlePriceChange = (item: CartItem, value: string) => {
        const key = String(item.id);
        const draft = value.replace(/[^0-9.]/g, '');
        setPriceDrafts((prev) => ({ ...prev, [key]: draft }));

        if (!draft || draft.endsWith('.')) return;

        const enteredNetUnitPrice = Number(draft);
        const qty = Number(item.qty) || 0;
        const discountType = normalizeDiscountType(item.itemDiscountType);
        const discountValue = normalizeDiscountValue(item.itemDiscountValue, discountType);

        let baseUnitPrice = enteredNetUnitPrice;
        if (qty > 0 && discountType !== 'NONE' && discountValue > 0) {
            if (discountType === 'PERCENT') {
                const factor = 1 - Math.min(100, discountValue) / 100;
                if (factor > 0) {
                    baseUnitPrice = enteredNetUnitPrice / factor;
                }
            } else {
                baseUnitPrice = enteredNetUnitPrice + discountValue / qty;
            }
        }

        // Use 6 decimals for higher precision in billing too
        const roundedBasePrice =
            Math.round((Math.max(0, baseUnitPrice) + Number.EPSILON) * 1000000) / 1000000;
        safeUpdate(item.id, 'price', roundedBasePrice);
    };

    const handlePriceBlur = (id: string | number) => {
        const key = String(id);
        setPriceDrafts((prev) => {
            const next = { ...prev };
            delete next[key];
            return next;
        });
    };

    const handleItemDiscountChange = (item: CartItem, rawValue: string) => {
        const discountType = normalizeDiscountType(item.itemDiscountType);
        if (discountType === 'NONE') {
            safeUpdate(item.id, 'itemDiscountValue', 0);
            return;
        }
        const lineTotal = (Number(item.price) || 0) * (Number(item.qty) || 0);
        const maxAllowed = discountType === 'PERCENT' ? 100 : lineTotal;
        safeUpdate(
            item.id,
            'itemDiscountValue',
            sanitizeNumericInput(rawValue, { decimals: 2, max: maxAllowed }),
        );
    };

    const handleBillDiscountChange = (rawValue: string) => {
        const normalizedType = normalizeDiscountType(billDiscountType);
        if (normalizedType === 'NONE') {
            onBillDiscountValueChange(0);
            return;
        }
        const maxAllowed = normalizedType === 'PERCENT' ? 100 : totals.subtotal;
        onBillDiscountValueChange(
            sanitizeNumericInput(rawValue, { decimals: 2, max: maxAllowed }),
        );
    };

    const handleQtyChange = (id: string | number, rawValue: string) => {
        const key = String(id);
        const draft = sanitizeQtyDraft(rawValue);
        setQtyDrafts((prev) => ({
            ...prev,
            [key]: draft,
        }));

        if (!draft) {
            safeUpdate(id, 'qty', 0);
            return;
        }

        if (draft.endsWith('.')) {
            return;
        }

        const nextQty = sanitizeNumericInput(draft, { decimals: quantityDecimals });
        const stockCheck = validateQtyAgainstStock(id, nextQty);
        if (stockCheck.blocked) {
            setQtyDrafts((prev) => ({
                ...prev,
                [key]: String(stockCheck.correctedQty),
            }));
            safeUpdate(id, 'qty', stockCheck.correctedQty);
            return;
        }

        safeUpdate(id, 'qty', nextQty);
    };

    const handleQtyBlur = (id: string | number) => {
        const key = String(id);
        const draft = qtyDrafts[key];
        if (draft === undefined) return;

        const finalized = draft.endsWith('.') ? draft.slice(0, -1) : draft;
        const nextQty = finalized
            ? sanitizeNumericInput(finalized, { decimals: quantityDecimals })
            : 0;
        const stockCheck = validateQtyAgainstStock(id, nextQty);
        const resolvedQty = stockCheck.blocked ? stockCheck.correctedQty : nextQty;

        safeUpdate(id, 'qty', resolvedQty);
        setQtyDrafts((prev) => {
            const next = { ...prev };
            delete next[key];
            return next;
        });
    };

    const handleQtyKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
        if (shopDetails.allowDecimalQty) return;
        if (event.key === '.' || event.key === ',') {
            event.preventDefault();
        }
    };

    const handleNextStep = () => {
        if (!shopDetails.allowDecimalQty) {
            const decimalLine = cart.find((line) => {
                const qty = Number(line.qty || 0);
                if (!Number.isFinite(qty)) return false;
                return Math.abs(qty - Math.trunc(qty)) > 0.00001;
            });
            if (decimalLine) {
                alert(
                    `Decimal quantity is disabled. Use whole number for ${decimalLine.name}.`,
                );
                return;
            }
        }

        if (!shopDetails.allowNegativeStock) {
            const violatingLine = cart.find((line) => {
                const isInventoryLine = !String(line.id || '').toLowerCase().startsWith('custom-');
                if (!isInventoryLine) return false;
                const availableStock = Number(line.stock || 0);
                const qty = Number(line.qty || 0);
                if (!Number.isFinite(availableStock) || !Number.isFinite(qty)) return false;
                return qty > Math.max(0, availableStock);
            });
            if (violatingLine) {
                alert(
                    `Stock not sufficient for ${violatingLine.name}. Reduce quantity before continuing.`,
                );
                return;
            }
        }
        onNext();
    };

    const lineItemGridTemplate = isGstMode
        ? '40px minmax(230px,2.2fr) minmax(90px,0.8fr) minmax(84px,0.7fr) minmax(92px,0.8fr) minmax(120px,0.95fr) minmax(88px,0.75fr) minmax(176px,1.25fr) minmax(196px,1.2fr) 40px'
        : '40px minmax(260px,2.4fr) minmax(84px,0.7fr) minmax(92px,0.8fr) minmax(120px,0.95fr) minmax(176px,1.25fr) minmax(196px,1.2fr) 40px';
    const lineItemGridStyle = {
        gridTemplateColumns: lineItemGridTemplate,
    } as React.CSSProperties;

    return (
        <div className="flex flex-col h-full bg-[var(--bg-primary)] text-[var(--text-primary)]">
            <div className="flex-1 flex flex-col overflow-hidden min-h-0">
                <div className="flex-1 min-h-0 p-6 max-w-full mx-auto grid grid-cols-12 gap-6 w-full">

                    {/* LEFT COLUMN: Search & Items Table */}
                    <div className="col-span-12 lg:col-span-8 flex flex-col gap-4 h-full overflow-hidden">

                        {/* Header & Search */}
                        <div className="space-y-2 relative z-20">
                            <div className="flex justify-between items-end">
                                <div>
                                    <h2 className="text-lg font-bold text-[var(--text-primary)]">Add Items to Invoice</h2>
                                    <p className="text-[var(--text-secondary)] text-xs">Select products from inventory or create custom line items.</p>
                                    <p className="text-[10px] text-[var(--text-muted)] mt-1">
                                        Click any input field and start typing to replace current value.
                                    </p>
                                </div>
                                <div className="flex gap-2">
                                    {onClearCart && cart.length > 0 && !isEdit && (
                                        <button
                                            onClick={onClearCart}
                                            className="px-3 py-1.5 text-sm font-medium text-[var(--text-secondary)] bg-[var(--card-bg)] border border-[var(--card-border)] rounded-lg shadow-sm hover:bg-[var(--bg-secondary)] flex items-center gap-2"
                                        >
                                            <Trash2 size={12} /> Clear All
                                        </button>
                                    )}
                                    <button className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-secondary)]">
                                        <MoreHorizontal size={20} />
                                    </button>
                                </div>
                            </div>

                            {/* Search Bar & Dropdown */}
                            <div className="relative" ref={searchContainerRef}>
                                <div className="bg-[var(--card-bg)] p-1 rounded-lg shadow-sm border border-[var(--card-border)] flex items-center gap-2 focus-within:border-[var(--primary)] focus-within:shadow-md transition-all">
                                    <Search className="text-[var(--text-muted)] ml-2" size={14} />
                                    <input
                                        ref={searchInputRef}
                                        type="text"
                                        className={`flex-1 outline-none text-[var(--text-primary)] placeholder:text-[var(--text-muted)] h-7 text-xs bg-transparent ${isEdit ? 'opacity-50 cursor-not-allowed' : ''}`}
                                        placeholder={isEdit ? "Item addition is locked for existing invoices" : "Search items by name, SKU, or HSN code..."}
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        onClick={() => !isEdit && searchQuery && setShowResults(true)}
                                        onKeyDown={handleKeyDown}
                                        autoFocus
                                        disabled={isEdit}
                                    />
                                    <div className="hidden md:flex items-center gap-2">
                                        <kbd className="hidden sm:inline-block px-2 py-0.5 bg-[var(--bg-secondary)] border border-[var(--card-border)] rounded text-xs text-[var(--text-secondary)] font-mono">ALT + A</kbd>
                                        {configuredCustomCharges.length > 0 && !isEdit && (
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => {
                                                    setShowQuickCustomCharges((prev) => !prev);
                                                    setShowResults(false);
                                                }}
                                                className="h-7 text-[10px] px-2 border border-[var(--card-border)] text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]"
                                            >
                                                Charges {selectedCustomChargeCount}/3
                                            </Button>
                                        )}
                                        <Button
                                            variant="cosmos"
                                            size="sm"
                                            onClick={handleAddCustomItem}
                                            leftIcon={<Plus size={12} />}
                                            className="h-7 text-[10px] px-2"
                                            disabled={isEdit}
                                        >
                                            Add New
                                        </Button>
                                    </div>
                                </div>

                                {/* Search Results Dropdown */}
                                {showResults && (
                                    <div className="absolute top-full left-0 right-0 mt-2 bg-[var(--card-bg)] rounded-xl shadow-lg border border-[var(--card-border)] max-h-80 overflow-y-auto z-50">
                                        {filteredProducts.length > 0 ? (
                                            filteredProducts.map((product, idx) => (
                                                <div
                                                    key={product.id}
                                                    onClick={() => handleSelectProduct(product)}
                                                    className={`p-3 cursor-pointer border-b border-[var(--card-border)] flex justify-between items-center group ${selectedIndex === idx ? 'bg-[var(--bg-secondary)]' : 'hover:bg-[var(--bg-secondary)]/60'}`}
                                                >
                                                    <div>
                                                        <div className="font-bold text-[var(--text-primary)]">{product.name}</div>
                                                        <div className="text-xs text-[var(--text-secondary)] flex gap-2">
                                                            <span>SKU: {product.sku || 'N/A'}</span>
                                                            {isGstMode && (
                                                                <>
                                                                    <span className="text-[var(--text-muted)]">•</span>
                                                                    <span>HSN: {product.hsn || 'N/A'}</span>
                                                                </>
                                                            )}
                                                        </div>
                                                    </div>
                                                    <div className="text-right">
                                                        <div className="font-bold text-[var(--primary)]">₹{Number(product.price).toFixed(2)}</div>
                                                        <div className="text-xs text-[var(--text-muted)]">Stock: {product.stock}</div>
                                                    </div>
                                                </div>
                                            ))
                                        ) : (
                                            <div className="p-4 text-center text-[var(--text-muted)]">
                                                <Box size={24} className="mx-auto mb-2 opacity-50" />
                                                <p className="text-sm">No products found matching "{searchQuery}"</p>
                                                <button
                                                    onClick={handleAddCustomItem}
                                                    className="mt-2 text-[var(--primary)] text-sm font-bold hover:underline"
                                                >
                                                    + create as custom item
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            {showQuickCustomCharges && configuredCustomCharges.length > 0 && (
                                <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] p-3 shadow-sm">
                                    <div className="mb-2 flex items-center justify-between">
                                        <p className="text-[10px] uppercase font-bold tracking-wider text-[var(--text-secondary)]">
                                            Quick Custom Charges
                                        </p>
                                        <button
                                            onClick={() => setShowQuickCustomCharges(false)}
                                            className="text-[10px] font-bold text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
                                        >
                                            Close
                                        </button>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
                                        {configuredCustomCharges.map((charge) => {
                                            const selected = isCustomChargeSelected(charge.id);
                                            const reachedLimit = !selected && selectedCustomChargeCount >= 3;
                                            return (
                                                <button
                                                    key={`quick-${charge.id}`}
                                                    onClick={() => handleToggleCustomCharge(charge)}
                                                    disabled={reachedLimit}
                                                    className={getCustomChargeButtonClass(selected, reachedLimit, true)}
                                                    title={reachedLimit ? 'Maximum 3 custom charges per invoice' : charge.name}
                                                >
                                                    <span className="truncate text-left">{charge.name}</span>
                                                    <span>₹{parseChargeAmount(charge.amount).toFixed(2)}</span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Items List - Scrollable */}
                        <div className="bg-[var(--card-bg)] rounded-xl shadow-sm border border-[var(--card-border)] flex-1 flex flex-col overflow-hidden z-0">
                            {/* Unified title */}
                            <div className="hidden md:flex items-center justify-between p-4 border-b border-[var(--card-border)] bg-[var(--bg-secondary)] text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">
                                <span>Invoice Line Items</span>
                                <span>{cart.length > 0 ? `${cart.length} item(s) added` : '0 items'}</span>
                            </div>

                            {/* Compact single-line table */}
                            <div className="overflow-auto flex-1 p-2 md:p-4 min-h-0 bg-[var(--bg-primary)]">
                                {cart.length === 0 ? (
                                    <div className="h-64 flex flex-col items-center justify-center text-[var(--text-muted)]">
                                        <div className="w-16 h-16 bg-[var(--bg-secondary)] rounded-full flex items-center justify-center mb-3">
                                            <Search size={24} className="opacity-50" />
                                        </div>
                                        <p>No items added yet</p>
                                        <p className="text-xs mt-1">Search above to add products</p>
                                    </div>
                                ) : (
                                    <div className="w-max min-w-full space-y-2">
                                        <div
                                            className="sticky top-0 z-10 w-max min-w-full grid gap-2 items-center px-3 py-2 rounded-xl border border-[var(--card-border)] bg-[var(--bg-secondary)] text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]"
                                            style={lineItemGridStyle}
                                        >
                                            <span>#</span>
                                            <span>Item Description</span>
                                            {isGstMode && <span>HSN/SAC</span>}
                                            <span>QTY</span>
                                            <span>Unit</span>
                                            <span>Unit Price</span>
                                            {isGstMode && <span>GST (%)</span>}
                                            <span>Discount</span>
                                            <span className="block w-full justify-self-stretch pr-3 text-right tabular-nums">Line Total</span>
                                            <span className="text-center">Del</span>
                                        </div>

                                        {cart.map((item, index) => {
                                            const lineDiscountAmount = getItemDiscountAmount(item);
                                            const lineTotalAfterDiscount = getLineTotalAfterItemDiscount(item);
                                            const effectiveUnitPrice = getEffectiveUnitPrice(item);
                                            const unitOptions = Array.from(
                                                new Set([
                                                    item.unit,
                                                    ...(shopDetails.activeUnits || ['PCS']),
                                                ].filter(Boolean)),
                                            );

                                            return (
                                                <div
                                                    key={item.id}
                                                    className="w-max min-w-full grid gap-2 items-center px-3 py-2.5 rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] shadow-sm hover:shadow-md hover:border-[var(--primary)]/35 transition-all"
                                                    style={lineItemGridStyle}
                                                >
                                                    <span className="h-7 w-7 rounded-full bg-[var(--bg-secondary)] border border-[var(--card-border)] flex items-center justify-center text-[11px] font-bold text-[var(--text-muted)]">
                                                        {index + 1}
                                                    </span>

                                                    <div className="min-w-0 flex items-center gap-1.5">
                                                        <input
                                                            type="text"
                                                            value={item.name}
                                                            onChange={(e) => safeUpdate(item.id, 'name', e.target.value)}
                                                            onFocus={handleFocusReplace}
                                                            className={`h-8 flex-1 min-w-0 rounded-lg border border-[var(--card-border)] bg-[var(--bg-primary)] px-2.5 text-sm font-semibold text-[var(--text-primary)] outline-none focus:border-[var(--primary)] ${isEdit ? 'opacity-70 cursor-not-allowed' : ''}`}
                                                            placeholder="Item name"
                                                            disabled={isEdit}
                                                        />
                                                        <input
                                                            type="text"
                                                            value={item.sku || ''}
                                                            onChange={(e) => safeUpdate(item.id, 'sku', e.target.value)}
                                                            onFocus={handleFocusReplace}
                                                            className={`h-8 w-[110px] rounded-lg border border-[var(--card-border)] bg-[var(--bg-secondary)] px-2 text-[11px] font-medium text-[var(--text-secondary)] outline-none focus:border-[var(--primary)] ${isEdit ? 'opacity-70 cursor-not-allowed' : ''}`}
                                                            placeholder="Code"
                                                            disabled={isEdit}
                                                        />
                                                    </div>

                                                    {isGstMode && (
                                                        <input
                                                            type="text"
                                                            value={item.hsn || ''}
                                                            onChange={(e) => safeUpdate(item.id, 'hsn', e.target.value)}
                                                            onFocus={handleFocusReplace}
                                                            className={`h-8 w-full rounded-lg border border-[var(--card-border)] bg-[var(--bg-primary)] px-2 text-center text-xs font-semibold text-[var(--text-secondary)] outline-none focus:border-[var(--primary)] ${isEdit ? 'opacity-70 cursor-not-allowed' : ''}`}
                                                            placeholder="Code"
                                                            maxLength={8}
                                                            disabled={isEdit}
                                                        />
                                                    )}

                                                    <input
                                                        type="text"
                                                        inputMode={shopDetails.allowDecimalQty ? 'decimal' : 'numeric'}
                                                        value={
                                                            qtyDrafts[String(item.id)] ??
                                                            (Number(item.qty) > 0 ? String(Number(item.qty)) : '')
                                                        }
                                                        onChange={(e) => handleQtyChange(item.id, e.target.value)}
                                                        onBlur={() => handleQtyBlur(item.id)}
                                                        onKeyDown={handleQtyKeyDown}
                                                        onFocus={handleFocusReplace}
                                                        className="h-8 w-full rounded-lg border border-[var(--card-border)] bg-[var(--bg-primary)] px-2 text-center text-sm font-bold text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                                                        placeholder="0"
                                                    />

                                                    <select
                                                        value={item.unit || shopDetails.defaultUnit || 'PCS'}
                                                        onChange={(e) => safeUpdate(item.id, 'unit', e.target.value)}
                                                        onFocus={handleFocusReplace}
                                                        disabled={isEdit}
                                                        className={`h-8 w-full rounded-lg border border-[var(--card-border)] bg-[var(--bg-primary)] px-2 text-center text-xs font-bold text-[var(--text-secondary)] outline-none focus:border-[var(--primary)] ${isEdit ? 'opacity-70 cursor-not-allowed' : ''}`}
                                                    >
                                                        {unitOptions.map((unit) => (
                                                            <option key={unit} value={unit}>
                                                                {unit}
                                                            </option>
                                                        ))}
                                                    </select>

                                                    <div className="relative">
                                                        <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[var(--text-muted)]">
                                                            ₹
                                                        </span>
                                                        <input
                                                            type="text"
                                                            inputMode="decimal"
                                                            value={
                                                                priceDrafts[String(item.id)] ??
                                                                (effectiveUnitPrice > 0
                                                                    ? String(effectiveUnitPrice)
                                                                    : '')
                                                            }
                                                            onChange={(e) => handlePriceChange(item, e.target.value)}
                                                            onBlur={() => handlePriceBlur(item.id)}
                                                            onFocus={handleFocusReplace}
                                                            className="h-8 w-full rounded-lg border border-[var(--card-border)] bg-[var(--bg-primary)] pl-6 pr-2 text-right text-sm font-bold text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                                                            placeholder="0.00"
                                                        />
                                                    </div>

                                                    {isGstMode && (
                                                        <select
                                                            value={item.gstRate}
                                                            onChange={(e) =>
                                                                safeUpdate(item.id, 'gstRate', Number(e.target.value))
                                                            }
                                                            className="h-8 w-full rounded-lg border border-[var(--card-border)] bg-[var(--bg-primary)] px-2 text-xs font-bold text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                                                        >
                                                            {getItemGstRateOptions(Number(item.gstRate)).map((rate) => (
                                                                <option key={rate} value={rate}>
                                                                    {rate}%
                                                                </option>
                                                            ))}
                                                        </select>
                                                    )}

                                                    <div className="space-y-1">
                                                        <div className="flex items-center gap-1.5">
                                                            <select
                                                                value={item.itemDiscountType || 'NONE'}
                                                                onChange={(e) =>
                                                                    safeUpdate(
                                                                        item.id,
                                                                        'itemDiscountType',
                                                                        e.target.value as DiscountType,
                                                                    )
                                                                }
                                                                className={`h-8 w-[92px] rounded-lg border border-[var(--card-border)] bg-[var(--bg-primary)] px-1.5 text-[11px] font-semibold text-[var(--text-secondary)] outline-none focus:border-[var(--primary)] ${isEdit ? 'opacity-70 cursor-not-allowed' : ''}`}
                                                                disabled={isEdit}
                                                            >
                                                                <option value="NONE">No Discount</option>
                                                                <option value="PERCENT">Percent</option>
                                                                <option value="AMOUNT">Amount</option>
                                                            </select>
                                                            <div className="relative flex-1 min-w-[86px]">
                                                                {item.itemDiscountType === 'AMOUNT' && (
                                                                    <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-[var(--text-muted)]">
                                                                        ₹
                                                                    </span>
                                                                )}
                                                                {item.itemDiscountType === 'PERCENT' && (
                                                                    <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-[var(--text-muted)]">
                                                                        %
                                                                    </span>
                                                                )}
                                                                <input
                                                                    type="text"
                                                                    inputMode="decimal"
                                                                    value={
                                                                        Number(item.itemDiscountValue) > 0
                                                                            ? String(Number(item.itemDiscountValue))
                                                                            : ''
                                                                    }
                                                                    onChange={(e) =>
                                                                        handleItemDiscountChange(item, e.target.value)
                                                                    }
                                                                    onFocus={handleFocusReplace}
                                                                    disabled={
                                                                        (item.itemDiscountType || 'NONE') === 'NONE' ||
                                                                        isEdit
                                                                    }
                                                                    className={`h-8 w-full rounded-lg border border-[var(--card-border)] bg-[var(--bg-primary)] pr-2 text-right text-[11px] font-bold text-[var(--text-primary)] outline-none focus:border-[var(--primary)] ${item.itemDiscountType !== 'NONE' ? 'pl-6' : 'pl-2'} ${((item.itemDiscountType || 'NONE') === 'NONE' || isEdit) ? 'opacity-50 cursor-not-allowed' : ''}`}
                                                                    placeholder="0"
                                                                />
                                                            </div>
                                                        </div>
                                                        {item.itemDiscountSource === 'inventory' && (
                                                            <p className="text-[9px] font-semibold text-amber-600">
                                                                Inventory default
                                                            </p>
                                                        )}
                                                    </div>

                                                    <div className="w-full justify-self-stretch pr-3 text-right tabular-nums leading-tight flex flex-col items-end justify-center">
                                                        <p className="w-full text-right text-sm font-black text-[var(--primary)] whitespace-nowrap tabular-nums tracking-tight">
                                                            ₹{lineTotalAfterDiscount.toLocaleString('en-IN', {
                                                                minimumFractionDigits: 2,
                                                                maximumFractionDigits: 2,
                                                            })}
                                                        </p>
                                                        {lineDiscountAmount > 0 && (
                                                            <p className="w-full text-right text-[10px] font-semibold text-red-500 tabular-nums">
                                                                -₹{lineDiscountAmount.toFixed(2)}
                                                            </p>
                                                        )}
                                                    </div>

                                                    {!isEdit ? (
                                                        <button
                                                            onClick={() => onRemoveItem(String(item.id))}
                                                            className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-[var(--text-muted)] hover:text-red-500 hover:bg-red-500/10 transition-colors"
                                                            title="Remove Item"
                                                        >
                                                            <Trash2 size={14} />
                                                        </button>
                                                    ) : (
                                                        <span className="text-center text-[var(--text-muted)]">-</span>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* RIGHT COLUMN: Live Summary */}
                    <div className="col-span-12 lg:col-span-4 flex flex-col gap-6 h-full min-h-0 overflow-hidden">

                        <div className="bg-[var(--card-bg)] rounded-xl shadow-sm border border-[var(--card-border)] p-6 flex flex-col h-full min-h-0 overflow-hidden">
                            <div className="flex justify-between items-center mb-6">
                                <h3 className="font-bold text-lg text-[var(--text-primary)]">Live Summary</h3>
                                <span className="text-[10px] uppercase font-bold text-[var(--primary)] bg-[var(--bg-secondary)] px-2 py-1 rounded-full border border-[var(--card-border)]">
                                    Calculating
                                </span>
                            </div>

                            <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-4">
                                <div className="flex justify-between text-sm">
                                    <span className="text-[var(--text-secondary)]">Subtotal</span>
                                    <span className="min-w-[130px] text-right font-bold text-[var(--text-primary)] tabular-nums">₹{totals.subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                </div>

                                <div className="rounded-lg border border-[var(--card-border)] p-3 space-y-2 bg-[var(--bg-secondary)]/30">
                                    <div className="flex items-center justify-between">
                                        <div className="flex flex-col">
                                            <span className="text-sm font-bold text-[var(--text-primary)]">Bill Discount</span>
                                            <span className="text-[10px] text-[var(--text-secondary)]">Apply discount to entire bill</span>
                                        </div>
                                        <Switch
                                            checked={isBillDiscountEnabled}
                                            onChange={onIsBillDiscountEnabledChange}
                                            ariaLabel="Toggle bill discount"
                                        />
                                    </div>

                                    {isBillDiscountEnabled && (
                                        <div className="space-y-3 pt-3 border-t border-[var(--card-border)]/50 mt-1">
                                            <div className="grid grid-cols-2 gap-2">
                                                <div className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                                                    Type
                                                </div>
                                                <div className="text-right text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                                                    Value
                                                </div>
                                                <select
                                                    value={billDiscountType}
                                                    onChange={(e) => onBillDiscountTypeChange(e.target.value as any)}
                                                    className={`h-8 rounded-md border border-[var(--card-border)] bg-[var(--card-bg)] px-2 text-xs font-bold text-[var(--text-secondary)] outline-none focus:border-[var(--primary)] ${isEdit ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                                                    disabled={isEdit}
                                                >
                                                    <option value="NONE">No Discount</option>
                                                    <option value="PERCENT">Percent</option>
                                                    <option value="AMOUNT">Amount</option>
                                                </select>
                                                <div className="relative">
                                                    {billDiscountType === 'AMOUNT' && (
                                                        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-[var(--text-muted)]">₹</span>
                                                    )}
                                                    {billDiscountType === 'PERCENT' && (
                                                        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-[var(--text-muted)]">%</span>
                                                    )}
                                                    <input
                                                        type="text"
                                                        inputMode="decimal"
                                                        value={Number(billDiscountValue) > 0 ? String(Number(billDiscountValue)) : ''}
                                                        onChange={(e) => handleBillDiscountChange(e.target.value)}
                                                        onFocus={handleFocusReplace}
                                                        disabled={billDiscountType === 'NONE' || isEdit}
                                                        className={`h-8 w-full rounded-md border border-[var(--card-border)] bg-[var(--card-bg)] pr-2 text-right text-xs font-bold text-[var(--text-primary)] outline-none focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)] no-spinner ${billDiscountType !== 'NONE' ? 'pl-7' : 'pl-2'} ${(billDiscountType === 'NONE' || isEdit) ? 'opacity-50 cursor-not-allowed' : ''}`}
                                                        placeholder="0"
                                                    />
                                                </div>
                                            </div>

                                            {billDiscountSource === 'customer' && (
                                                <p className="text-[10px] text-amber-600 italic">
                                                    Customer default bill discount applied.
                                                </p>
                                            )}
                                        </div>
                                    )}
                                </div>

                                <div className="space-y-1 py-1">
                                    {totals.itemDiscountAmount > 0 && (
                                        <div className="flex justify-between text-[11px]">
                                            <span className="text-[var(--text-secondary)]">Item Discounts</span>
                                            <span className="min-w-[130px] text-right font-bold text-red-500 tabular-nums">-₹{totals.itemDiscountAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                        </div>
                                    )}
                                    {isBillDiscountEnabled && totals.billDiscountAmount > 0 && (
                                        <div className="flex justify-between text-[11px]">
                                            <span className="text-[var(--text-secondary)]">Bill Discount</span>
                                            <span className="min-w-[130px] text-right font-bold text-red-500 tabular-nums">-₹{totals.billDiscountAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                        </div>
                                    )}
                                    <div className="flex justify-between text-[11px]">
                                        <span className="text-[var(--text-secondary)] tracking-tight">{isGstMode ? 'Amount Before GST' : 'Amount Before Tax'}</span>
                                        <span className="min-w-[130px] text-right font-bold text-[var(--text-primary)] tabular-nums">₹{totals.taxableAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                    </div>
                                </div>

                                {isGstMode && (
                                    <div className="space-y-2 pt-2 pb-2">
                                        <p className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-widest">Tax Breakup</p>
                                        {totals.isInterState ? (
                                            <div className="flex justify-between text-sm group">
                                                <span className="text-teal-500 font-medium transition-colors border-b border-dashed border-teal-200">IGST</span>
                                                <span className="min-w-[130px] text-right font-medium text-teal-600 tabular-nums">₹{totals.igst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                            </div>
                                        ) : (
                                            <>
                                                <div className="flex justify-between text-sm group">
                                                    <span className="text-[var(--text-secondary)] transition-colors border-b border-dashed border-[var(--card-border)]">CGST</span>
                                                    <span className="min-w-[130px] text-right font-medium text-[var(--text-primary)] tabular-nums">₹{totals.cgst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                                </div>
                                                <div className="flex justify-between text-sm group">
                                                    <span className="text-[var(--text-secondary)] transition-colors border-b border-dashed border-[var(--card-border)]">SGST</span>
                                                    <span className="min-w-[130px] text-right font-medium text-[var(--text-primary)] tabular-nums">₹{totals.sgst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                                </div>
                                            </>
                                        )}
                                    </div>
                                )}

                                <div className="flex items-center justify-between py-2 border-t border-b border-[var(--card-border)]">
                                    <div className="flex flex-col">
                                        <span className="text-sm font-bold text-[var(--text-primary)]">Round-off Total</span>
                                        <span className="text-[10px] text-[var(--text-secondary)]">Apply mathematical rounding</span>
                                    </div>
                                    <Switch
                                        checked={roundOff}
                                        onChange={onRoundOffChange}
                                        ariaLabel="Toggle round off total"
                                    />
                                </div>

                                {roundOff && Math.abs(totals.grandTotal - (totals.taxableAmount + totals.taxAmount)) > 0.01 && (
                                    <div className="flex justify-between text-xs text-[var(--primary)] italic px-2">
                                        <span>Round-off adjustment</span>
                                        <span className="min-w-[130px] text-right tabular-nums">{(totals.grandTotal - (totals.taxableAmount + totals.taxAmount)).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                    </div>
                                )}

                                <div className="pt-2">
                                    <p className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-widest mb-1">Grand Total</p>
                                    <div className="w-full pr-1 text-right flex items-baseline justify-end gap-1 text-4xl font-bold text-[var(--text-primary)] tabular-nums">
                                        <span className="text-2xl align-top">₹</span>
                                        <span>{totals.grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                    </div>
                                </div>

                                {configuredCustomCharges.length > 0 && (
                                    <div className="rounded-lg border border-[var(--card-border)] p-3 space-y-2 bg-[var(--bg-secondary)]/30">
                                        <div className="flex items-center justify-between">
                                            <p className="text-[10px] uppercase font-bold tracking-wider text-[var(--text-secondary)]">Custom Charges</p>
                                            <p className="text-[10px] font-bold text-[var(--text-muted)]">{selectedCustomChargeCount}/3 selected</p>
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                            {configuredCustomCharges.map(charge => {
                                                const selected = isCustomChargeSelected(charge.id);
                                                const reachedLimit = !selected && selectedCustomChargeCount >= 3;
                                                return (
                                                    <button
                                                        key={charge.id}
                                                        onClick={() => handleToggleCustomCharge(charge)}
                                                        disabled={reachedLimit}
                                                        className={getCustomChargeButtonClass(selected, reachedLimit)}
                                                        title={reachedLimit ? 'Maximum 3 custom charges per invoice' : charge.name}
                                                    >
                                                        <span className="truncate text-left">{charge.name}</span>
                                                        <span>₹{parseChargeAmount(charge.amount).toFixed(2)}</span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}

                                {configuredCustomCharges.length === 0 && (
                                    <div className="rounded-lg border border-dashed border-[var(--card-border)] p-3 text-[11px] text-[var(--text-secondary)]">
                                        No custom charges configured. Add them in Settings to use them during billing.
                                    </div>
                                )}

                                <Button
                                    variant="ghost"
                                    fullWidth
                                    className="h-9 border border-[var(--card-border)] text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] justify-start px-3 text-xs font-semibold"
                                    leftIcon={<FileText size={14} />}
                                    onClick={() => setShowNoteEditor(prev => !prev)}
                                >
                                    Add Note/TC
                                </Button>
                                <Button
                                    variant="ghost"
                                    fullWidth
                                    className="h-9 border border-dashed border-[var(--card-border)] text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] justify-start px-3 text-xs font-semibold"
                                    leftIcon={<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-paperclip"><path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" /></svg>}
                                    onClick={handleAttachFiles}
                                    disabled={isUploadingFiles}
                                >
                                    {isUploadingFiles ? 'Uploading Files...' : 'Attach Files'}
                                </Button>
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    className="hidden"
                                    multiple
                                    onChange={handleFilesChange}
                                />

                                {showNoteEditor && (
                                    <div className="rounded-lg border border-[var(--card-border)] p-2 bg-[var(--bg-secondary)]">
                                        <textarea
                                            value={invoiceNote}
                                            onChange={(e) => onInvoiceNoteChange(e.target.value)}
                                            rows={3}
                                            placeholder="Add invoice note / terms and conditions..."
                                            className="w-full text-xs text-[var(--text-primary)] bg-[var(--card-bg)] border border-[var(--card-border)] rounded-md p-2 outline-none focus:ring-1 focus:ring-[var(--primary)]"
                                        />
                                    </div>
                                )}

                                {invoiceAttachments.length > 0 && (
                                    <div className="rounded-lg border border-[var(--card-border)] p-2 bg-[var(--bg-secondary)] space-y-1">
                                        <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                                            Attached Files ({invoiceAttachments.length})
                                        </p>
                                        {invoiceAttachments.map((file, idx) => (
                                            <div key={`${file.name}-${idx}`} className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-primary)] bg-[var(--card-bg)] border border-[var(--card-border)] rounded px-2 py-1">
                                                <span className="truncate">{file.name}</span>
                                                <div className="flex items-center gap-2 shrink-0">
                                                    {file.url && (
                                                        <a
                                                            href={file.url}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            className="text-[var(--primary)] hover:underline"
                                                            title="View / Download file"
                                                        >
                                                            View
                                                        </a>
                                                    )}
                                                    <button
                                                        type="button"
                                                        onClick={() => removeAttachedFile(idx)}
                                                        className="text-[var(--text-muted)] hover:text-red-500"
                                                        title="Remove file"
                                                    >
                                                        ✕
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Footer Navigation */}
                {!hideFooter && (
                    <div className="sticky bottom-0 z-10 shrink-0 bg-[var(--card-bg)] border-t border-[var(--card-border)] px-4 lg:px-6 py-3 lg:py-0 lg:h-20 flex flex-col lg:flex-row lg:items-center justify-between gap-2">
                        {/* Mobile: error message on top */}
                        {(cart.length === 0 || totals.grandTotal <= 0 || cart.some(item => !item.name?.trim())) && (
                            <div className="text-xs lg:text-sm font-semibold text-red-500 bg-red-50 dark:bg-red-500/10 px-3 py-1.5 rounded-lg border border-red-100 dark:border-red-500/20 text-center lg:text-left">
                                {cart.length === 0 ? 'Add items to proceed' :
                                    cart.some(item => !item.name?.trim()) ? 'All items must have a name' :
                                        totals.grandTotal <= 0 ? 'Total must be greater than zero' : ''}
                            </div>
                        )}
                        {/* Mobile: full-width buttons row */}
                        <div className="flex items-center gap-3 w-full lg:w-auto lg:ml-auto">
                            <Button
                                variant="ghost"
                                onClick={onBack}
                                className="flex-1 lg:flex-none h-12 text-sm font-black text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors uppercase tracking-widest"
                                leftIcon={<ArrowLeft size={18} />}
                            >
                                <span className="hidden sm:inline">Back to Client Details</span>
                                <span className="sm:hidden">Back</span>
                            </Button>
                            <Button
                                onClick={handleNextStep}
                                disabled={cart.length === 0 || totals.grandTotal <= 0 || cart.some(item => !item.name?.trim())}
                                className="flex-1 lg:flex-none bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white lg:px-10 h-12 rounded-xl font-black shadow-xl disabled:opacity-50 disabled:shadow-none transition-all transform hover:-translate-y-0.5 active:scale-[0.98] text-sm uppercase tracking-widest"
                                rightIcon={<ArrowRight size={18} className="ml-1" />}
                            >
                                <span className="hidden sm:inline">Continue to Review</span>
                                <span className="sm:hidden">Continue</span>
                            </Button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
