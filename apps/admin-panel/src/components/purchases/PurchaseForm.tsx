'use client';
import { useState, useEffect, useRef, type DragEvent } from 'react';
import { useRouter } from 'next/navigation';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { PortalModal } from '@/components/ui/PortalModal';
import { useSuppliers } from '@/context/SupplierContext';
import { useShop } from '@/context/ShopContext';
import { Plus, Trash2, Upload, HelpCircle, Save, Send, ArrowLeft, Search, FileText, Users, Wallet } from 'lucide-react';
import { Combobox } from '@/components/ui/Combobox';
import {
    buildGstRateOptions,
    normalizeGstRates,
    resolveDefaultGstRate
} from '@/utils/gstRates';

interface PurchaseFormProps {
    initialData?: any;
    onSubmit: (data: any) => Promise<boolean>;
    title: string;
    backPath: string;
}

import FileUpload from '@/components/ui/FileUpload';
import InvoiceDisplay from '@/components/ui/InvoiceDisplay';
import { extractInvoiceData } from '@/services/geminiService';
import { InvoiceData } from '@/types/invoice';

const parseNumberToken = (value: string): number => {
    const cleaned = String(value || '').replace(/,/g, '').replace(/₹/g, '').trim();
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : 0;
};

const extractNumberTokens = (text: string): number[] => {
    const matches = String(text || '').match(/-?\d+(?:,\d+)*(?:\.\d+)?/g) || [];
    return matches
        .map(parseNumberToken)
        .filter((num) => Number.isFinite(num) && num > 0);
};

const extractHsnFromText = (text: string): string => {
    const match = String(text || '').match(/\b(\d{4,8})\b/);
    return match?.[1] || '';
};

const extractGstRateFromText = (text: string): number | null => {
    const raw = String(text || '');
    const explicitPercent = raw.match(/(\d{1,2}(?:\.\d+)?)\s*%/);
    if (explicitPercent) {
        const pct = Number(explicitPercent[1]);
        if (Number.isFinite(pct) && pct >= 0 && pct <= 60) return pct;
    }
    const tokens = extractNumberTokens(raw);
    const fixedRates = [0, 3, 5, 12, 18, 28];
    for (const token of tokens) {
        const rounded = Math.round(token);
        if (fixedRates.includes(rounded)) return rounded;
    }
    const rangeRate = tokens.find((num) => num > 0 && num <= 60);
    return rangeRate ?? null;
};

const parseDateForInput = (text: string): string | null => {
    const raw = String(text || '');
    const iso = raw.match(/\b(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})\b/);
    if (iso) {
        const y = Number(iso[1]);
        const m = String(Number(iso[2])).padStart(2, '0');
        const d = String(Number(iso[3])).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }
    const dmy = raw.match(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})\b/);
    if (dmy) {
        const day = String(Number(dmy[1])).padStart(2, '0');
        const month = String(Number(dmy[2])).padStart(2, '0');
        const yearRaw = Number(dmy[3]);
        const year = yearRaw < 100 ? 2000 + yearRaw : yearRaw;
        return `${year}-${month}-${day}`;
    }
    return null;
};

const parseInvoiceNoFromText = (text: string): string => {
    const raw = String(text || '').trim();
    const labeled = raw.match(/(?:invoice|inv|bill|document)\s*(?:no|number|#)?\s*[:\-]?\s*([A-Za-z0-9\/\-_]+)/i);
    if (labeled?.[1]) return labeled[1].trim();
    const token = raw.match(/[A-Za-z]*\d[A-Za-z0-9\/\-_]*/);
    return token?.[0] || raw;
};

const parseSupplierFromText = (text: string): string => {
    const raw = String(text || '').trim();
    const afterColon = raw.split(':').slice(1).join(':').trim();
    return afterColon || raw;
};

const parseGstinFromText = (text: string): string => {
    const match = String(text || '')
        .toUpperCase()
        .match(/\b\d{2}[A-Z]{5}\d{4}[A-Z][0-9A-Z]Z[0-9A-Z]\b/);
    return match?.[0] || '';
};

const roundQty = (value: unknown): number => {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return 0;
    return Math.round((numeric + Number.EPSILON) * 1000) / 1000;
};


export function PurchaseForm({ initialData, onSubmit, title, backPath }: PurchaseFormProps) {
    const router = useRouter();
    const { suppliers, addSupplier, refreshSuppliers } = useSuppliers();
    const { shopDetails } = useShop();
    const gstRates = normalizeGstRates(shopDetails.gstRates);
    const defaultGstRate = resolveDefaultGstRate(gstRates, shopDetails.defaultGstRate);
    const requiresPdfAttachment = !initialData?.id;

    const [supplier, setSupplier] = useState<any>(initialData?.supplier || null);
    const [supplierGstinInput, setSupplierGstinInput] = useState<string>(
        String(initialData?.supplierGstin || initialData?.supplier?.gstin || '').trim()
    );
    const [invoiceNo, setInvoiceNo] = useState(initialData?.invoiceNo || '');
    const [date, setDate] = useState(initialData?.date ? new Date(initialData.date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]);
    const [dueDate, setDueDate] = useState(initialData?.dueDate ? new Date(initialData.dueDate).toISOString().split('T')[0] : '');
    const [items, setItems] = useState<any[]>(initialData?.items?.map((i: any) => ({
        id: i.id || Date.now() + Math.random(),
        itemId: i.itemId || (i.description ? 'MANUAL' : ''),
        description: i.name || i.description || '',
        sourceLabel: i.sourceLabel || i.name || i.description || '',
        hsn: i.hsnCode || '',
        qty: roundQty(i.qty),
        price: i.unitPrice,
        gst: i.taxRate,
        taxAmount: i.taxAmount,
        total: i.total
    })) || [{ id: Date.now(), itemId: '', description: '', sourceLabel: '', hsn: '', qty: 1, price: 0, gst: defaultGstRate, taxAmount: 0, total: 0 }]);

    const [inventoryItems, setInventoryItems] = useState<any[]>([]);
    const [attachment, setAttachment] = useState<File | null>(null);

    // Payment State
    const [paymentStatus, setPaymentStatus] = useState<'PAID' | 'PARTIAL' | 'UNPAID'>(initialData?.status || 'UNPAID');
    const [paidAmount, setPaidAmount] = useState<string>(initialData?.paidAmount ? String(initialData.paidAmount) : '');
    const [paymentMode, setPaymentMode] = useState<string>(initialData?.paymentMode || 'CASH');
    const [paymentRef, setPaymentRef] = useState<string>(initialData?.paymentRef || '');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isExtractingInvoice, setIsExtractingInvoice] = useState(false);
    const [extractedInvoiceData, setExtractedInvoiceData] = useState<InvoiceData | null>(null);
    // In-modal editable state
    const [showAddSupplierModal, setShowAddSupplierModal] = useState(false);
    const [isSavingSupplier, setIsSavingSupplier] = useState(false);
    const [newSupplierName, setNewSupplierName] = useState('');
    const [newSupplierGstin, setNewSupplierGstin] = useState('');
    const [newSupplierPhone, setNewSupplierPhone] = useState('');
    const [newSupplierEmail, setNewSupplierEmail] = useState('');
    const [newSupplierAddress, setNewSupplierAddress] = useState('');
    const [pendingSupplierSelectKey, setPendingSupplierSelectKey] = useState<{
        nameKey: string;
        gstinKey: string;
    } | null>(null);


    // If editing, initialize supplier object correctly if passed as flat data
    useEffect(() => {
        if (initialData?.supplierId && suppliers.length > 0 && !supplier) {
            const found = suppliers.find(s => s.id === initialData.supplierId);
            if (found) setSupplier(found);
        }
    }, [initialData, suppliers, supplier]);

    useEffect(() => {
        const supplierGstin = String(supplier?.gstin || '').trim();
        if (supplierGstin) {
            setSupplierGstinInput(supplierGstin);
        }
    }, [supplier?.id, supplier?.gstin]);

    useEffect(() => {
        if (!pendingSupplierSelectKey) return;
        const found = suppliers.find((s) => {
            const nameKey = normalizeLookup(s.name || '');
            const gstinKey = normalizeLookup(s.gstin || '');
            if (pendingSupplierSelectKey.gstinKey) {
                return gstinKey === pendingSupplierSelectKey.gstinKey;
            }
            return nameKey === pendingSupplierSelectKey.nameKey;
        });
        if (!found) return;
        setSupplier(found);
        if (found.gstin) setSupplierGstinInput(String(found.gstin));
        setPendingSupplierSelectKey(null);
    }, [suppliers, pendingSupplierSelectKey]);

    const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

    // Fetch Inventory Items
    useEffect(() => {
        const fetchItems = async () => {
            const token = localStorage.getItem('token');
            if (!token) return;
            try {
                const res = await fetch(`${API_URL}/items`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                if (res.ok) {
                    const data = await res.json();
                    setInventoryItems(data);
                }
            } catch (e) {
                console.error(e);
            }
        };
        fetchItems();
    }, [API_URL]);

    // Calculations
    const subtotal = items.reduce((acc, item) => acc + (Number(item.qty) * Number(item.price)), 0);
    const taxTotal = items.reduce((acc, item) => acc + Number(item.taxAmount), 0);
    const totalAmount = subtotal + taxTotal;
    const roundedTotal = Math.round(totalAmount);
    const rounding = roundedTotal - totalAmount;
    const manualItemsCount = items.filter((item) => !item.itemId || item.itemId === 'MANUAL').length;

    // GST Breakdown
    const cgst = taxTotal / 2;
    const sgst = taxTotal / 2;
    const igst = 0;

    const addItem = () => {
        setItems([...items, { id: Date.now(), itemId: '', description: '', sourceLabel: '', hsn: '', qty: 1, price: 0, gst: defaultGstRate, taxAmount: 0, total: 0 }]);
    };

    const updateItem = (id: number, field: string, value: any) => {
        setItems(prevItems => prevItems.map(item => {
            if (item.id === id) {
                const normalizedValue = field === 'qty' ? roundQty(value) : value;
                const updated = { ...item, [field]: normalizedValue };
                if (field === 'qty' || field === 'price' || field === 'gst') {
                    const qRaw = field === 'qty' ? Number(normalizedValue) : Number(item.qty);
                    const pRaw = field === 'price' ? Number(value) : Number(item.price);
                    const gRaw = field === 'gst' ? Number(value) : Number(item.gst);
                    const q = Number.isFinite(qRaw) ? qRaw : 0;
                    const p = Number.isFinite(pRaw) ? pRaw : 0;
                    const g = Number.isFinite(gRaw) ? gRaw : 0;
                    if (shopDetails.gstMode === 'inclusive') {
                        const baseLineTotal = (q * p) / (1 + g / 100);
                        updated.taxAmount = (q * p) - baseLineTotal;
                        updated.total = q * p;
                    } else {
                        updated.taxAmount = (q * p * g) / 100;
                        updated.total = (q * p) + updated.taxAmount;
                    }
                }
                return updated;
            }
            return item;
        }));
    };

    const updateItemFields = (id: number, fields: Partial<typeof items[0]>) => {
        setItems(prevItems => prevItems.map(item => {
            if (item.id === id) {
                const normalizedFields = { ...fields } as Partial<typeof items[0]>;
                if (Object.prototype.hasOwnProperty.call(normalizedFields, 'qty')) {
                    normalizedFields.qty = roundQty(normalizedFields.qty);
                }
                const updated = { ...item, ...normalizedFields };
                // Recalculate totals
                const qRaw = Number(updated.qty);
                const pRaw = Number(updated.price);
                const gRaw = Number(updated.gst);
                const q = Number.isFinite(qRaw) ? qRaw : 0;
                const p = Number.isFinite(pRaw) ? pRaw : 0;
                const g = Number.isFinite(gRaw) ? gRaw : 0;

                if (shopDetails.gstMode === 'inclusive') {
                    const baseLineTotal = (q * p) / (1 + g / 100);
                    updated.taxAmount = (q * p) - baseLineTotal;
                    updated.total = q * p;
                } else {
                    updated.taxAmount = (q * p * g) / 100;
                    updated.total = (q * p) + updated.taxAmount;
                }
                return updated;
            }
            return item;
        }));
    };

    const removeItem = (id: number) => {
        if (items.length > 1) setItems(items.filter(i => i.id !== id));
    };

    const normalizeLookup = (value: unknown) =>
        String(value ?? '')
            .toLowerCase()
            .replace(/[^a-z0-9]/g, '');

    const openAddSupplierInline = (prefill?: { name?: string; gstin?: string }) => {
        const parsedName = parseSupplierFromText(prefill?.name || '');
        const parsedGstin = parseGstinFromText(prefill?.gstin || '');
        setNewSupplierName(parsedName || '');
        setNewSupplierGstin(parsedGstin || '');
        setNewSupplierPhone('');
        setNewSupplierEmail('');
        setNewSupplierAddress('');
        setShowAddSupplierModal(true);
    };

    const handleCreateSupplierInline = async () => {
        const name = String(newSupplierName || '').trim();
        const gstin = parseGstinFromText(newSupplierGstin || '');
        const phone = String(newSupplierPhone || '').trim();
        const email = String(newSupplierEmail || '').trim().toLowerCase();
        const address = String(newSupplierAddress || '').trim();

        if (!name) {
            alert('Supplier name is required.');
            return;
        }
        if (phone && !/^\d{10}$/.test(phone)) {
            alert('Phone number must be exactly 10 digits.');
            return;
        }
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            alert('Invalid email address.');
            return;
        }
        const gstRegex = /^\d{2}[A-Z]{5}\d{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
        if (String(newSupplierGstin || '').trim() && !gstRegex.test(String(newSupplierGstin || '').trim().toUpperCase())) {
            alert('Invalid GSTIN format. Example: 22AAAAA0000A1Z5');
            return;
        }

        const duplicateByGstin = gstin
            ? suppliers.find((s) => normalizeLookup(s.gstin || '') === normalizeLookup(gstin))
            : null;
        if (duplicateByGstin) {
            setSupplier(duplicateByGstin);
            if (duplicateByGstin.gstin) setSupplierGstinInput(String(duplicateByGstin.gstin));
            setShowAddSupplierModal(false);
            alert(`Supplier with GSTIN ${gstin} already exists: ${duplicateByGstin.name}. Selected it for this purchase.`);
            return;
        }

        const duplicateByName = suppliers.find(
            (s) => normalizeLookup(s.name || '') === normalizeLookup(name)
        );
        if (duplicateByName) {
            setSupplier(duplicateByName);
            if (duplicateByName.gstin) setSupplierGstinInput(String(duplicateByName.gstin));
            setShowAddSupplierModal(false);
            alert(`Supplier "${duplicateByName.name}" already exists. Selected it for this purchase.`);
            return;
        }

        const payload = {
            name,
            phone: phone || null,
            email: email || null,
            address: address || null,
            gstin: gstin || null,
        };

        setIsSavingSupplier(true);
        try {
            await addSupplier(payload as any);
            await refreshSuppliers();
            setPendingSupplierSelectKey({
                nameKey: normalizeLookup(name),
                gstinKey: normalizeLookup(gstin),
            });
            if (gstin) setSupplierGstinInput(gstin);
            setShowAddSupplierModal(false);
            alert('Supplier added. Selected in purchase form.');
        } catch (error) {
            console.error(error);
            alert('Failed to add supplier. Please try again.');
        } finally {
            setIsSavingSupplier(false);
        }
    };

    const handleExtractInvoice = async (selectedFile?: File | null) => {
        const fileToProcess = selectedFile || attachment;
        if (!fileToProcess) {
            alert('Please import an invoice document first.');
            return;
        }

        setIsExtractingInvoice(true);
        setExtractedInvoiceData(null);
        try {
            const data = await extractInvoiceData(fileToProcess);
            setExtractedInvoiceData(data);
        } catch (error) {
            alert(error instanceof Error ? error.message : 'Invoice extraction failed.');
        } finally {
            setIsExtractingInvoice(false);
        }
    };

    const applyExtractedDraft = () => {
        if (!extractedInvoiceData) return;

        if (extractedInvoiceData.invoiceNumber) setInvoiceNo(extractedInvoiceData.invoiceNumber);

        if (extractedInvoiceData.invoiceDate) {
            const parsedDate = new Date(extractedInvoiceData.invoiceDate);
            if (!isNaN(parsedDate.getTime())) {
                setDate(parsedDate.toISOString().split('T')[0]);
            }
        }
        if (extractedInvoiceData.dueDate) {
            const parsedDueDate = new Date(extractedInvoiceData.dueDate);
            if (!isNaN(parsedDueDate.getTime())) {
                setDueDate(parsedDueDate.toISOString().split('T')[0]);
            }
        }

        let matchedSupplier = null;
        if (extractedInvoiceData.supplierGstin) {
            const gstinData = String(extractedInvoiceData.supplierGstin).trim().toLowerCase();
            matchedSupplier = suppliers.find((s: any) => String(s.gstin || '').toLowerCase() === gstinData);
            setSupplierGstinInput(extractedInvoiceData.supplierGstin);
        }
        
        if (!matchedSupplier && extractedInvoiceData.vendorName) {
            const nameData = String(extractedInvoiceData.vendorName).trim().toLowerCase();
            matchedSupplier = suppliers.find((s: any) => String(s.name || '').toLowerCase() === nameData);
        }
        
        if (matchedSupplier) {
            setSupplier(matchedSupplier);
        }

        if (extractedInvoiceData.lineItems && extractedInvoiceData.lineItems.length > 0) {
            const nextItems = extractedInvoiceData.lineItems.map((line, index) => {
                const qty = roundQty(line.quantity || 1);
                const unitPrice = Number(line.unitPrice) || 0;
                const gst = Number(line.taxPercentage) || defaultGstRate;
                const taxAmount = ((qty * unitPrice * gst) / 100);
                const total = Number(line.lineTotal) || (qty * unitPrice + taxAmount);
                
                let matchedInv = null;
                const lineHsn = normalizeLookup(line.hsnCode || '');
                const lineDesc = normalizeLookup(line.description || '');
                
                if (lineHsn) {
                    matchedInv = inventoryItems.find(inv => normalizeLookup(inv.hsnCode || inv.hsn || '') === lineHsn);
                }
                if (!matchedInv && lineDesc) {
                    matchedInv = inventoryItems.find(inv => normalizeLookup(inv.name || '') === lineDesc);
                }

                return {
                    id: Date.now() + index,
                    itemId: matchedInv ? String(matchedInv.id) : 'MANUAL',
                    description: line.description || '',
                    sourceLabel: line.description || '',
                    hsn: line.hsnCode || matchedInv?.hsnCode || '',
                    qty,
                    price: Number(unitPrice.toFixed(2)),
                    gst: Number(gst.toFixed(2)),
                    taxAmount: Number(taxAmount.toFixed(2)),
                    total: Number(total.toFixed(2))
                };
            });
            setItems(nextItems);
            
            // Recalculate totals
            const updatedItemsWithTotals = nextItems.map(item => {
                const qRaw = Number(item.qty);
                const pRaw = Number(item.price);
                const gRaw = Number(item.gst);
                const q = Number.isFinite(qRaw) ? qRaw : 0;
                const p = Number.isFinite(pRaw) ? pRaw : 0;
                const g = Number.isFinite(gRaw) ? gRaw : 0;

                const baseLineTotal = (q * p);
                if (shopDetails.gstMode === 'inclusive') {
                    const baseNoTax = baseLineTotal / (1 + g / 100);
                    item.taxAmount = baseLineTotal - baseNoTax;
                    item.total = baseLineTotal;
                } else {
                    item.taxAmount = (baseLineTotal * g) / 100;
                    item.total = baseLineTotal + item.taxAmount;
                }
                return item;
            });
            setItems(updatedItemsWithTotals);
        }

        setExtractedInvoiceData(null);
    };



    const handleSave = async (isPost: boolean) => {
        if (!supplier || !invoiceNo) {
            alert('Please select a supplier and enter invoice number');
            return;
        }

        if (items.length === 0) {
            alert('Please add at least one line item.');
            return;
        }

        const invalidItems = items.filter(i => !i.description?.trim());
        if (invalidItems.length > 0) {
            alert('Please ensure all line items have a valid Item Description/Name.');
            return;
        }

        const invalidQty = items.filter(i => Number(i.qty) <= 0);
        if (invalidQty.length > 0) {
            alert('Please ensure all line items have a quantity greater than 0.');
            return;
        }

        const parsedInvoiceSupplierGstin = parseGstinFromText(supplierGstinInput || '');
        if (parsedInvoiceSupplierGstin) {
            const duplicateGstinSupplier = suppliers.find(
                (s) =>
                    normalizeLookup(s.gstin || '') === normalizeLookup(parsedInvoiceSupplierGstin) &&
                    String(s.id) !== String(supplier.id)
            );
            if (duplicateGstinSupplier) {
                alert(
                    `GSTIN ${parsedInvoiceSupplierGstin} already exists under supplier "${duplicateGstinSupplier.name}". Please select that supplier or correct GSTIN.`
                );
                return;
            }
        }
        if (requiresPdfAttachment) {
            if (!attachment) {
                alert('Import supplier invoice document before saving this purchase.');
                return;
            }
            const isAcceptedDoc =
                attachment.type === 'application/pdf' ||
                attachment.name.toLowerCase().endsWith('.pdf') ||
                attachment.type.startsWith('image/');
            if (!isAcceptedDoc) {
                alert('Only PDF or invoice image upload is allowed.');
                return;
            }
        }

        setIsSubmitting(true);

        try {
            const isEditing = Boolean(initialData?.id);
            let finalStatus: 'PAID' | 'PARTIAL' | 'UNPAID' =
                isEditing
                    ? paymentStatus
                    : (isPost ? paymentStatus : 'UNPAID');
            let finalPaidAmount = 0;

            if (finalStatus === 'PAID') {
                finalPaidAmount = roundedTotal;
            } else if (finalStatus === 'PARTIAL') {
                finalPaidAmount = Math.max(0, Math.min(Number(paidAmount) || 0, roundedTotal));
                if (roundedTotal > 0 && finalPaidAmount >= roundedTotal) {
                    finalStatus = 'PAID';
                    finalPaidAmount = roundedTotal;
                }
            }

            const payloadItems = items.map(i => {
                const resolvedItemId = (i.itemId && i.itemId !== 'MANUAL') ? i.itemId : null;

                let baseUnitPrice = Number(i.price);
                if (shopDetails.gstMode === 'inclusive') {
                    baseUnitPrice = baseUnitPrice / (1 + (Number(i.gst) || 0) / 100);
                }

                return {
                    itemId: resolvedItemId || 'MANUAL',
                    name: i.description,
                    sourceLabel: i.sourceLabel || i.description,
                    hsnCode: i.hsn,
                    qty: roundQty(i.qty),
                    unitPrice: baseUnitPrice,
                    taxRate: Number(i.gst),
                    taxAmount: Number(i.taxAmount),
                    total: Number(i.total)
                };
            });
            const linkedInventoryLines = payloadItems.filter((line) => line.itemId !== 'MANUAL').length;
            if (payloadItems.length > 0 && linkedInventoryLines === 0) {
                const proceed = window.confirm(
                    'No item is linked to inventory. Purchase will be saved, but stock will not increase. Continue?'
                );
                if (!proceed) return;
            }

            const payload = {
                invoiceNo,
                supplierId: supplier.id,
                supplierName: supplier.name,
                supplierGstin:
                    parsedInvoiceSupplierGstin ||
                    parseGstinFromText(supplier?.gstin || '') ||
                    String(supplierGstinInput || supplier?.gstin || '').trim().toUpperCase(),
                date,
                dueDate,
                items: payloadItems,
                subtotal,
                taxAmount: taxTotal,
                cgst,
                sgst,
                igst,
                rounding,
                totalAmount: roundedTotal,
                status: finalStatus,
                paidAmount: finalPaidAmount,
                paymentMode: finalStatus !== 'UNPAID' ? paymentMode : null,
                paymentRef: finalStatus !== 'UNPAID' ? paymentRef : null,
                attachmentUrl: attachment ? URL.createObjectURL(attachment) : undefined
            };

            const success = await onSubmit(payload);

            if (success) {
                alert(`Saved Successfully!`);
                router.push(backPath);
            } else {
                alert('Failed to save invoice. Please try again.');
            }
        } catch (error) {
            console.error(error);
            alert('An error occurred while saving.');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="flex flex-col gap-6 max-w-[1200px] mx-auto">
            <div className="flex justify-between items-center">
                <div className="flex items-center gap-4">
                    <button onClick={() => router.back()} className="p-2 hover:bg-[var(--hover-overlay)] rounded-full transition-colors">
                        <ArrowLeft size={20} />
                    </button>
                    <div>
                        <h1 className="text-2xl font-bold text-[var(--text-primary)]">{title}</h1>
                        <p className="text-sm text-[var(--text-secondary)]">Record incoming bills from suppliers with full GST compliance.</p>
                    </div>
                </div>
                <div className="flex gap-3">
                    <Button variant="ghost" onClick={() => router.push(backPath)}>Cancel</Button>
                </div>
            </div>

            <GlassCard className="p-4 border-[var(--card-border)]">
                <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
                    <div className="lg:col-span-2 flex flex-col gap-1">
                        <div className="flex items-center justify-between gap-2">
                            <label className="text-xs font-bold text-[var(--text-secondary)] uppercase flex items-center gap-2">
                                <Users size={14} />
                                Supplier
                            </label>
                            <button
                                type="button"
                                className="text-[10px] font-bold text-blue-600 hover:text-blue-700 underline underline-offset-2"
                                onClick={() => openAddSupplierInline({})}
                            >
                                + Add Supplier
                            </button>
                        </div>
                        <Combobox
                            options={suppliers.map(s => ({ value: String(s.id), label: s.name, full: s }))}
                            value={supplier?.id ? String(supplier.id) : ''}
                            onChange={(val: string) => setSupplier(suppliers.find(s => String(s.id) === val))}
                            placeholder="Search supplier..."
                        />
                    </div>

                    <div className="flex flex-col gap-1">
                        <label className="text-xs font-bold text-[var(--text-secondary)] uppercase flex items-center gap-2">
                            <FileText size={14} />
                            Invoice No.
                        </label>
                        <input
                            className="bg-[var(--bg-secondary)] border border-[var(--card-border)] rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[var(--primary)]"
                            value={invoiceNo}
                            onChange={e => setInvoiceNo(e.target.value)}
                            placeholder="INV-001"
                        />
                    </div>

                    <div className="flex flex-col gap-1">
                        <label className="text-xs font-bold text-[var(--text-secondary)] uppercase">Date</label>
                        <input
                            type="date"
                            className="bg-[var(--bg-secondary)] border border-[var(--card-border)] rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[var(--primary)]"
                            value={date}
                            onChange={e => setDate(e.target.value)}
                        />
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 mt-3">
                    <div className="lg:col-span-2 flex flex-col gap-1">
                        <label className="text-xs font-bold text-[var(--text-secondary)] uppercase">Supplier GSTIN (Invoice)</label>
                        <input
                            className="bg-[var(--bg-secondary)] border border-[var(--card-border)] rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[var(--primary)]"
                            value={supplierGstinInput}
                            onChange={e => setSupplierGstinInput(e.target.value.toUpperCase())}
                            placeholder="33AAAAA0000A1Z5"
                        />
                    </div>
                    <div className="flex flex-col gap-1">
                        <label className="text-xs font-bold text-[var(--text-secondary)] uppercase">Payment Due Date</label>
                        <input
                            type="date"
                            className="bg-[var(--bg-secondary)] border border-[var(--card-border)] rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[var(--primary)]"
                            value={dueDate}
                            onChange={e => setDueDate(e.target.value)}
                        />
                    </div>
                </div>
            </GlassCard>

            <GlassCard className="overflow-visible border-[var(--card-border)] mb-6">
                <div className="px-6 py-5 border-b border-[var(--card-border)] flex items-center justify-between bg-gradient-to-r from-blue-500/10 to-[var(--bg-secondary)]">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-blue-500 flex items-center justify-center">
                            <FileText size={20} className="text-white" />
                        </div>
                        <div>
                            <h2 className="font-black text-lg text-[var(--text-primary)]">Invoice Line Items</h2>
                            <p className="text-xs text-[var(--text-secondary)]">{items.length} item(s) added</p>
                        </div>
                    </div>
                </div>
                
                <div className="p-4 border-b border-[var(--card-border)] bg-[var(--bg-secondary)] mb-4">
                    <FileUpload
                        onFileSelect={(file) => {
                            setAttachment(file);
                            if (file) handleExtractInvoice(file);
                        }}
                        disabled={isExtractingInvoice}
                    />
                    {isExtractingInvoice && (
                        <div className="mt-4 px-4 py-3 text-sm font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg flex items-center gap-2">
                            <div className="w-4 h-4 rounded-full border-2 border-blue-600 border-t-transparent animate-spin"></div>
                            Extracting invoice data using Gemini 2.5 Flash...
                        </div>
                    )}
                </div>
                {manualItemsCount > 0 && (
                    <div className="px-6 py-2 text-xs font-semibold text-amber-700 bg-amber-50 border-b border-amber-100">
                        {manualItemsCount} line item(s) are manual and not linked to inventory. Stock update works only for linked inventory items.
                    </div>
                )}
                <div className="overflow-visible">
                    <div className="overflow-x-auto overflow-y-visible pb-1">
                        <table className="w-full min-w-[1180px] table-fixed text-left border-collapse">
                            <thead>
                                <tr className="bg-[var(--bg-secondary)] text-[var(--text-secondary)] text-xs uppercase font-black tracking-wide border-b-2 border-[var(--card-border)]">
                                    <th className="px-6 py-4 w-12">#</th>
                                    <th className="px-6 py-4 w-[330px]">Item Description</th>
                                    <th className="px-6 py-4 w-[120px]">HSN/SAC</th>
                                    <th className="px-6 py-4 w-[100px]">Qty</th>
                                    <th className="px-6 py-4 w-[130px]">Unit Price</th>
                                    <th className="px-6 py-4 w-[120px]">GST (%)</th>
                                    <th className="px-6 py-4 w-[120px]">Tax Amount</th>
                                    <th className="px-6 py-4 w-[130px]">Line Total</th>
                                    <th className="px-6 py-4 w-12"></th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[var(--card-border)]">
                                {items.map((item, idx) => (
                                    <tr key={item.id} className="group hover:bg-[var(--bg-secondary)] transition-colors">
                                        <td className="px-6 py-5 text-base font-bold text-[var(--text-tertiary)]">{idx + 1}</td>
                                        <td className="px-6 py-5">
                                            {item.description ? (
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="text-base font-semibold text-[var(--text-primary)]">{item.description}</span>
                                                    <button
                                                        onClick={() => {
                                                            updateItemFields(item.id, {
                                                                itemId: '',
                                                                description: '',
                                                                hsn: '',
                                                                price: 0
                                                            });
                                                        }}
                                                        className="text-xs text-blue-500 hover:underline font-bold"
                                                    >
                                                        Change
                                                    </button>
                                                </div>
                                            ) : (
                                                <Combobox
                                                    options={inventoryItems.map(p => ({ value: String(p.id), label: p.name, full: p }))}
                                                    value={item.itemId}
                                                    onChange={(val: string) => {
                                                        const prod = inventoryItems.find(p => String(p.id) === val);
                                                        if (prod) {
                                                            updateItemFields(item.id, {
                                                                itemId: String(prod.id),
                                                                description: prod.name,
                                                                hsn: prod.hsn || '',
                                                                price: Number(prod.purchasePrice ?? prod.unitPrice ?? prod.price ?? 0).toFixed(2),
                                                                gst: Number(prod.gst ?? prod.taxRate ?? prod.gstRate ?? defaultGstRate)
                                                            });
                                                        }
                                                    }}
                                                    placeholder="Select item..."
                                                />
                                            )}
                                        </td>
                                        <td className="px-6 py-5">
                                            <input
                                                className="w-full h-10 bg-[var(--input-bg)] border border-[var(--input-border)] rounded-md px-3 outline-none text-base font-mono focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all text-[var(--text-primary)]"
                                                value={item.hsn}
                                                onChange={e => updateItem(item.id, 'hsn', e.target.value)}
                                                placeholder="Code"
                                            />
                                        </td>
                                        <td className="px-6 py-5">
                                            <input
                                                className="w-full min-w-[88px] h-10 bg-[var(--input-bg)] border border-[var(--input-border)] rounded-md px-3 outline-none text-base font-bold focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all text-[var(--text-primary)] no-spinner"
                                                type="number"
                                                value={item.qty}
                                                onChange={e => updateItem(item.id, 'qty', e.target.value)}
                                                onWheel={(e) => e.currentTarget.blur()}
                                                step={0.001}
                                            />
                                        </td>
                                        <td className="px-6 py-5">
                                            <input
                                                className="w-full h-10 bg-[var(--input-bg)] border border-[var(--input-border)] rounded-md px-3 outline-none text-base font-bold focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all text-[var(--text-primary)] text-right"
                                                type="text"
                                                inputMode="decimal"
                                                value={item.price}
                                                onChange={e => updateItem(item.id, 'price', e.target.value)}
                                                onBlur={() => updateItem(item.id, 'price', Number(item.price || 0).toFixed(2))}
                                                placeholder="0.00"
                                            />
                                        </td>
                                        <td className="px-6 py-5">
                                            <select
                                                className="w-full min-w-[92px] h-10 bg-[var(--input-bg)] border border-[var(--input-border)] rounded-md px-3 outline-none text-base font-bold focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all text-[var(--text-primary)]"
                                                value={item.gst}
                                                onChange={e => updateItem(item.id, 'gst', e.target.value)}
                                            >
                                                {buildGstRateOptions(gstRates, item.gst).map(g => (
                                                    <option key={g} value={g}>{g}%</option>
                                                ))}
                                            </select>
                                        </td>
                                        <td className="px-6 py-5 text-base text-[var(--text-secondary)] font-mono text-right whitespace-nowrap">
                                            ₹ {Number(item.taxAmount).toFixed(2)}
                                        </td>
                                        <td className="px-6 py-5 text-lg font-black text-blue-600 text-right whitespace-nowrap">
                                            ₹ {Number(item.total).toFixed(2)}
                                        </td>
                                        <td className="px-6 py-5">
                                            <button onClick={() => removeItem(item.id)} className="text-[var(--text-muted)] hover:text-red-500 transition-colors">
                                                <Trash2 size={18} />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
                <div className="p-4 bg-[var(--card-bg)] border-t border-[var(--card-border)]">
                    <button
                        onClick={addItem}
                        className="flex items-center gap-2 text-xs font-bold text-blue-600 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-4 py-2 rounded-lg transition-all"
                    >
                        <Plus size={16} /> ADD NEW ROW
                    </button>
                </div>
            </GlassCard>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-10">
                <div className="space-y-6">
                    <GlassCard className="overflow-hidden">
                        <div className="px-6 py-4 bg-[var(--bg-secondary)] border-b border-[var(--card-border)] flex items-center gap-2 text-[var(--primary)]">
                            <Plus size={18} className="rotate-45" />
                            <h2 className="font-bold">Tax Breakdown & Total</h2>
                        </div>
                        <div className="p-6 flex flex-col gap-4">
                            <div className="flex justify-between items-center text-sm">
                                <span className="text-[var(--text-secondary)]">Subtotal (Taxable Value)</span>
                                <span className="font-bold">₹ {subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                            </div>
                            <div className="flex justify-between items-center text-sm">
                                <span className="text-[var(--text-secondary)]">CGST Total (9%)</span>
                                <span className="font-bold">₹ {cgst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                            </div>
                            <div className="flex justify-between items-center text-sm">
                                <span className="text-[var(--text-secondary)]">SGST Total (9%)</span>
                                <span className="font-bold">₹ {sgst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                            </div>
                            <div className="flex justify-between items-center text-sm">
                                <span className="text-[var(--text-secondary)]">IGST Total (0%)</span>
                                <span className="font-bold">₹ {igst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                            </div>
                            <div className="h-px bg-[var(--card-border)] my-2" />
                            <div className="flex justify-between items-center text-sm">
                                <span className="text-[var(--text-secondary)]">Rounding Off</span>
                                <span className="font-bold">₹ {rounding.toFixed(2)}</span>
                            </div>
                            <div
                                className="p-4 rounded-2xl text-white flex justify-between items-center shadow-xl"
                                style={{
                                    backgroundColor: 'var(--primary)',
                                    boxShadow: '0 10px 24px color-mix(in srgb, var(--primary) 30%, transparent)',
                                }}
                            >
                                <div className="flex flex-col">
                                    <span className="text-[10px] font-black uppercase tracking-widest opacity-80">Final Amount Payable</span>
                                    <div className="text-2xl font-black">₹ {roundedTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                                </div>
                                <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center">
                                    <Wallet size={24} />
                                </div>
                            </div>
                        </div>
                    </GlassCard>

                </div>
                <div className="space-y-6">
                    <GlassCard className="p-6 border-[var(--card-border)]">
                        <h3 className="font-bold text-[var(--text-primary)] mb-4">Payment Details</h3>

                        <div className="flex gap-2 mb-4">
                            {['PAID', 'PARTIAL', 'UNPAID'].map(status => (
                                <button
                                    key={status}
                                    onClick={() => {
                                        setPaymentStatus(status as any);
                                        if (status === 'PAID') setPaidAmount(String(roundedTotal));
                                        if (status === 'UNPAID') setPaidAmount('0');
                                    }}
                                    className={`flex-1 py-2 text-xs font-bold rounded-lg border transition-all ${paymentStatus === status
                                        ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                                        : 'bg-[var(--card-bg)] text-[var(--text-secondary)] border-[var(--card-border)] hover:border-[var(--border-secondary)]'
                                        }`}
                                >
                                    {status}
                                </button>
                            ))}
                        </div>

                        {paymentStatus !== 'UNPAID' && (
                            <div className="space-y-4 animate-in fade-in slide-in-from-top-2">
                                {paymentStatus === 'PARTIAL' && (
                                    <div className="space-y-1">
                                        <label className="text-xs font-bold text-[var(--text-secondary)] uppercase">Paid Amount</label>
                                        <div className="relative">
                                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] font-bold">₹</span>
                                            <input
                                                type="number"
                                                className="w-full bg-[var(--bg-secondary)] border border-[var(--card-border)] rounded-lg pl-7 pr-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[var(--primary)] font-bold"
                                                value={paidAmount}
                                                onChange={e => setPaidAmount(e.target.value)}
                                            />
                                        </div>
                                    </div>
                                )}

                                <div className="space-y-1">
                                    <label className="text-xs font-bold text-[var(--text-secondary)] uppercase">Payment Mode</label>
                                    <select
                                        className="w-full bg-[var(--bg-secondary)] border border-[var(--card-border)] rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[var(--primary)]"
                                        value={paymentMode}
                                        onChange={e => setPaymentMode(e.target.value)}
                                    >
                                        <option value="CASH">Cash</option>
                                        <option value="UPI">UPI / QR</option>
                                        <option value="BANK">Bank Transfer</option>
                                        <option value="CHEQUE">Cheque</option>
                                        <option value="CARD">Credit/Debit Card</option>
                                    </select>
                                </div>

                                <div className="space-y-1">
                                    <label className="text-xs font-bold text-[var(--text-secondary)] uppercase">Reference / Note</label>
                                    <input
                                        className="w-full bg-[var(--bg-secondary)] border border-[var(--card-border)] rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[var(--primary)]"
                                        placeholder="Transaction ID / Cheque No."
                                        value={paymentRef}
                                        onChange={e => setPaymentRef(e.target.value)}
                                    />
                                </div>
                            </div>
                        )}
                    </GlassCard>
                </div>
            </div>

            <div className="flex justify-end gap-3 mb-10 pt-6 border-t border-[var(--card-border)]">
                <Button
                    variant="ghost"
                    className="bg-[var(--card-bg)] border border-[var(--card-border)] text-[var(--text-secondary)]"
                    leftIcon={isSubmitting ? undefined : <Save size={18} />}
                    onClick={() => handleSave(false)}
                    disabled={isSubmitting}
                >
                    {isSubmitting ? 'SAVING...' : 'SAVE DRAFT'}
                </Button>
                <Button
                    variant="primary"
                    className="px-10"
                    leftIcon={isSubmitting ? undefined : <Send size={18} />}
                    onClick={() => handleSave(true)}
                    disabled={isSubmitting}
                >
                    {isSubmitting ? (title.includes('Edit') ? 'UPDATING...' : 'POSTING...') : (title.includes('Edit') ? 'UPDATE INVOICE' : 'POST INVOICE')}
                </Button>
            </div>

            <PortalModal
                isOpen={!!extractedInvoiceData}
                onClose={() => setExtractedInvoiceData(null)}
                title="📋 Invoice Extracted via Gemini 2.5 Flash"
                size="full"
                disableBackdropClose
            >
                <div className="flex flex-col h-full min-h-0 bg-[var(--bg-secondary)]">
                    <div className="flex-1 overflow-y-auto p-4 shrink-0">
                        {extractedInvoiceData && <InvoiceDisplay data={extractedInvoiceData} />}
                    </div>
                    
                    <div className="z-20 shrink-0 border-t border-[var(--card-border)] px-4 py-3 bg-[var(--bg-secondary)] flex flex-wrap items-center justify-end gap-3 shadow-[0_-4px_10px_rgba(0,0,0,0.04)]">
                        <Button variant="ghost" onClick={() => setExtractedInvoiceData(null)}>
                            Cancel
                        </Button>
                        <Button variant="primary" onClick={applyExtractedDraft}>
                            ✓ Apply to Purchase Form
                        </Button>
                    </div>
                </div>
            </PortalModal>

            <PortalModal
                isOpen={showAddSupplierModal}
                onClose={() => {
                    if (isSavingSupplier) return;
                    setShowAddSupplierModal(false);
                }}
                title="Add Supplier"
                size="md"
                disableBackdropClose={isSavingSupplier}
            >
                <div className="p-4 space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="space-y-1 md:col-span-2">
                            <label className="text-xs font-bold text-[var(--text-secondary)] uppercase">Supplier Name *</label>
                            <input
                                className="w-full bg-[var(--bg-secondary)] border border-[var(--card-border)] rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[var(--primary)]"
                                value={newSupplierName}
                                onChange={(e) => setNewSupplierName(e.target.value)}
                                placeholder="Supplier name"
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-xs font-bold text-[var(--text-secondary)] uppercase">GSTIN</label>
                            <input
                                className="w-full bg-[var(--bg-secondary)] border border-[var(--card-border)] rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[var(--primary)] font-mono"
                                value={newSupplierGstin}
                                onChange={(e) => setNewSupplierGstin(e.target.value.toUpperCase())}
                                placeholder="22AAAAA0000A1Z5"
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-xs font-bold text-[var(--text-secondary)] uppercase">Phone</label>
                            <input
                                className="w-full bg-[var(--bg-secondary)] border border-[var(--card-border)] rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[var(--primary)]"
                                value={newSupplierPhone}
                                onChange={(e) => setNewSupplierPhone(e.target.value)}
                                placeholder="10 digit phone"
                            />
                        </div>
                        <div className="space-y-1 md:col-span-2">
                            <label className="text-xs font-bold text-[var(--text-secondary)] uppercase">Email</label>
                            <input
                                className="w-full bg-[var(--bg-secondary)] border border-[var(--card-border)] rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[var(--primary)]"
                                value={newSupplierEmail}
                                onChange={(e) => setNewSupplierEmail(e.target.value)}
                                placeholder="supplier@example.com"
                            />
                        </div>
                        <div className="space-y-1 md:col-span-2">
                            <label className="text-xs font-bold text-[var(--text-secondary)] uppercase">Address</label>
                            <textarea
                                className="w-full bg-[var(--bg-secondary)] border border-[var(--card-border)] rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[var(--primary)] resize-none"
                                value={newSupplierAddress}
                                onChange={(e) => setNewSupplierAddress(e.target.value)}
                                placeholder="Supplier address"
                                rows={3}
                            />
                        </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-2 border-t border-[var(--card-border)]">
                        <Button
                            variant="ghost"
                            onClick={() => setShowAddSupplierModal(false)}
                            disabled={isSavingSupplier}
                        >
                            Cancel
                        </Button>
                        <Button
                            variant="primary"
                            onClick={handleCreateSupplierInline}
                            disabled={isSavingSupplier}
                        >
                            {isSavingSupplier ? 'Saving...' : 'Save Supplier'}
                        </Button>
                    </div>
                </div>
            </PortalModal>
        </div>
    );
}
