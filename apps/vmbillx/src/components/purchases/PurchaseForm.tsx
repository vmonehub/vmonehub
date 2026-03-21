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

interface ExtractedPurchaseItemDraft {
    name: string;
    hsnCode?: string;
    qty: number;
    unitPrice: number;
    taxRate: number;
    taxAmount: number;
    total: number;
    matchedItemId?: string | null;
    matchedItemName?: string | null;
    matchReason?: string | null;
    matchScore?: number;
    selectedItemId?: string | null;
}

interface ExtractedPurchaseDraft {
    attachmentUrl?: string | null;
    invoiceNo?: string | null;
    date?: string | null;
    dueDate?: string | null;
    supplierName?: string | null;
    supplierGstin?: string | null;
    supplierId?: string | null;
    supplierMatchReason?: string | null;
    subtotal?: number;
    taxAmount?: number;
    totalAmount?: number;
    ocrConfidence?: number;
    ocrBestEngine?: string | null;
    ocrEnginesTried?: string[];
    ocrEnginesUsed?: string[];
    extractionMode?: 'TABLE' | 'HEURISTIC' | 'NONE';
    qualityStatus?: 'PASS' | 'REVIEW_REQUIRED' | 'FAIL';
    qualityScore?: number;
    qualityReasons?: string[];
    currentUnmatchedItemLabels?: string[];
    learnedUnknownItemLabels?: string[];
    items: ExtractedPurchaseItemDraft[];
    warnings?: string[];
    rawLines?: string[];
    rawText?: string;
}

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
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Payment State
    const [paymentStatus, setPaymentStatus] = useState<'PAID' | 'PARTIAL' | 'UNPAID'>(initialData?.status || 'UNPAID');
    const [paidAmount, setPaidAmount] = useState<string>(initialData?.paidAmount ? String(initialData.paidAmount) : '');
    const [paymentMode, setPaymentMode] = useState<string>(initialData?.paymentMode || 'CASH');
    const [paymentRef, setPaymentRef] = useState<string>(initialData?.paymentRef || '');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isExtractingInvoice, setIsExtractingInvoice] = useState(false);
    const [showExtractReview, setShowExtractReview] = useState(false);
    const [extractedDraft, setExtractedDraft] = useState<ExtractedPurchaseDraft | null>(null);
    // In-modal editable state
    const [draftItems, setDraftItems] = useState<ExtractedPurchaseItemDraft[]>([]);
    const [draftInvoiceNo, setDraftInvoiceNo] = useState('');
    const [draftDate, setDraftDate] = useState('');
    const [draftSupplierName, setDraftSupplierName] = useState('');
    const [draftSupplierGstin, setDraftSupplierGstin] = useState('');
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
    const [activeRawLineIndex, setActiveRawLineIndex] = useState<number | null>(null);
    const [qtyDrafts, setQtyDrafts] = useState<Record<string, string>>({});
    const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
    const rawTextPaneRef = useRef<HTMLDivElement>(null);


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
        if (items.length > 1) {
            setItems(items.filter(i => i.id !== id));
            setQtyDrafts(prev => {
                const next = { ...prev };
                delete next[String(id)];
                return next;
            });
            setPriceDrafts(prev => {
                const next = { ...prev };
                delete next[String(id)];
                return next;
            });
        }
    };

    const handleQtyChange = (id: number, rawValue: string) => {
        const key = String(id);
        const sanitized = rawValue.replace(/[^0-9.]/g, '');

        setQtyDrafts(prev => ({ ...prev, [key]: sanitized }));

        if (!sanitized || sanitized.endsWith('.')) return;

        const val = Number(sanitized);
        if (!Number.isNaN(val)) {
            updateItem(id, 'qty', val);
        }
    };

    const handleQtyBlur = (id: number) => {
        const key = String(id);
        const draft = qtyDrafts[key];
        if (draft === undefined) return;

        const finalized = draft.endsWith('.') ? draft.slice(0, -1) : draft;
        const val = Number(finalized) || 0;

        updateItem(id, 'qty', val);
        setQtyDrafts(prev => {
            const next = { ...prev };
            delete next[key];
            return next;
        });
    };

    const handlePriceChange = (id: number, rawValue: string) => {
        const key = String(id);
        const sanitized = rawValue.replace(/[^0-9.]/g, '');

        setPriceDrafts(prev => ({ ...prev, [key]: sanitized }));

        if (!sanitized || sanitized.endsWith('.')) return;

        const val = Number(sanitized);
        if (!Number.isNaN(val)) {
            updateItem(id, 'price', val);
        }
    };

    const handlePriceBlur = (id: number) => {
        const key = String(id);
        const draft = priceDrafts[key];
        if (draft === undefined) return;

        const finalized = draft.endsWith('.') ? draft.slice(0, -1) : draft;
        const val = Number(finalized) || 0;

        updateItem(id, 'price', val);
        setPriceDrafts(prev => {
            const next = { ...prev };
            delete next[key];
            return next;
        });
    };

    const handleImportDocClick = () => {
        fileInputRef.current?.click();
    };

    const handleImportDocFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFile = e.target.files?.[0];
        if (!selectedFile) return;
        const isAccepted =
            selectedFile.type === 'application/pdf' ||
            selectedFile.name.toLowerCase().endsWith('.pdf') ||
            selectedFile.type.startsWith('image/');
        if (!isAccepted) {
            alert('Upload a PDF or invoice image (JPG, PNG, TIFF, BMP, WEBP).');
            e.target.value = '';
            return;
        }
        setAttachment(selectedFile);
        e.target.value = '';
        await handleExtractInvoice(selectedFile);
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
        if (!phone) {
            alert('Phone number is required.');
            return;
        }
        if (!/^\d{10}$/.test(phone)) {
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

    const resolveInventoryItemMatch = (line: ExtractedPurchaseItemDraft) => {
        if (line.selectedItemId) {
            const bySelectedId = inventoryItems.find(
                (inv) => String(inv.id) === String(line.selectedItemId)
            );
            if (bySelectedId) return bySelectedId;
        }

        if (line.matchedItemId) {
            const bySuggestedId = inventoryItems.find(
                (inv) => String(inv.id) === String(line.matchedItemId)
            );
            if (bySuggestedId) return bySuggestedId;
        }

        const normalizedName = normalizeLookup(line.name);
        const normalizedHsn = normalizeLookup(line.hsnCode || '');

        const byName = inventoryItems.find(
            (inv) => normalizeLookup(inv.name) === normalizedName
        );
        if (byName) return byName;

        if (normalizedHsn) {
            const byHsn = inventoryItems.find(
                (inv) =>
                    normalizeLookup(inv.hsnCode || inv.hsn || '') === normalizedHsn
            );
            if (byHsn) return byHsn;
        }

        return null;
    };

    const nameSimilarityScore = (a: string, b: string): number => {
        const aNorm = normalizeLookup(a);
        const bNorm = normalizeLookup(b);
        if (!aNorm || !bNorm) return 0;
        if (aNorm === bNorm) return 1;
        if (aNorm.includes(bNorm) || bNorm.includes(aNorm)) return 0.9;

        const tokenize = (value: string) =>
            String(value || '')
                .toLowerCase()
                .split(/[^a-z0-9]+/g)
                .map((token) => token.trim())
                .filter((token) => token.length >= 3);

        const setA = new Set(tokenize(a));
        const setB = new Set(tokenize(b));
        if (setA.size === 0 || setB.size === 0) return 0;

        let intersection = 0;
        setA.forEach((token) => {
            if (setB.has(token)) intersection += 1;
        });
        const union = new Set([...Array.from(setA), ...Array.from(setB)]).size;
        return union > 0 ? intersection / union : 0;
    };

    const findBestRawLineForDraftItem = (
        item: ExtractedPurchaseItemDraft,
        rawLines: string[]
    ): { index: number; score: number } | null => {
        if (!rawLines || rawLines.length === 0) return null;
        const itemName = String(item.name || '').trim();
        const itemHsn = String(item.hsnCode || '').replace(/\s+/g, '');
        const qtyToken = Number(item.qty || 0) > 0 ? String(Number(item.qty)).replace(/\.0+$/, '') : '';
        const rateToken = Number(item.unitPrice || 0) > 0 ? String(Number(item.unitPrice)).replace(/\.0+$/, '') : '';
        const totalToken = Number(item.total || 0) > 0 ? String(Number(item.total)).replace(/\.0+$/, '') : '';

        let bestIndex = -1;
        let bestScore = 0;

        rawLines.forEach((line, i) => {
            const currentLine = String(line || '').trim();
            if (!currentLine) return;
            let score = 0;
            if (itemName) {
                score += nameSimilarityScore(itemName, currentLine);
            }
            if (itemHsn && currentLine.replace(/\s+/g, '').includes(itemHsn)) {
                score += 0.5;
            }
            if (qtyToken && currentLine.includes(qtyToken)) score += 0.06;
            if (rateToken && currentLine.includes(rateToken)) score += 0.08;
            if (totalToken && currentLine.includes(totalToken)) score += 0.12;

            if (score > bestScore) {
                bestScore = score;
                bestIndex = i;
            }
        });

        if (bestIndex < 0 || bestScore < 0.45) return null;
        return { index: bestIndex, score: Math.min(1, bestScore) };
    };

    const focusRawLine = (index: number) => {
        setActiveRawLineIndex(index);
        const pane = rawTextPaneRef.current;
        if (!pane) return;
        const target = pane.querySelector(`[data-raw-line="${index}"]`) as HTMLElement | null;
        if (!target) return;
        target.scrollIntoView({ block: 'center', behavior: 'smooth' });
    };

    const buildInventorySuggestions = (line: ExtractedPurchaseItemDraft) => {
        const normalizedName = normalizeLookup(line.name);
        const normalizedHsn = normalizeLookup(line.hsnCode || '');
        const suggestions = inventoryItems
            .map((inv) => {
                const invName = String(inv.name || '');
                const invHsn = String(inv.hsnCode || inv.hsn || '');
                const invId = String(inv.id || '');
                const invNameKey = normalizeLookup(invName);
                const invHsnKey = normalizeLookup(invHsn);

                let score = 0;
                let reason = '';
                if (line.selectedItemId && String(line.selectedItemId) === invId) {
                    score = 2;
                    reason = 'selected';
                } else if (line.matchedItemId && String(line.matchedItemId) === invId) {
                    score = 1.9;
                    reason = 'matched';
                } else if (normalizedName && invNameKey === normalizedName) {
                    score = 1.8;
                    reason = 'name';
                } else if (normalizedHsn && invHsnKey && invHsnKey === normalizedHsn) {
                    score = 1.75;
                    reason = 'hsn';
                } else {
                    const fuzzy = nameSimilarityScore(line.name || '', invName);
                    if (fuzzy >= 0.58) {
                        score = fuzzy;
                        reason = 'similar';
                    }
                    if (normalizedHsn && invHsnKey && invHsnKey === normalizedHsn) {
                        score += 0.08;
                        reason = reason ? `${reason}+hsn` : 'hsn';
                    }
                }

                return { inv, score, reason };
            })
            .filter((entry) => entry.score > 0)
            .sort((a, b) => b.score - a.score)
            .slice(0, 8);

        if (line.selectedItemId && !suggestions.some((entry) => String(entry.inv.id) === String(line.selectedItemId))) {
            const selected = inventoryItems.find((inv) => String(inv.id) === String(line.selectedItemId));
            if (selected) {
                suggestions.unshift({ inv: selected, score: 2, reason: 'selected' });
            }
        }

        return suggestions;
    };

    const setDraftItemInventoryChoice = (index: number, value: string) => {
        setDraftItems(prev => prev.map((draft, i) => {
            if (i !== index) return draft;
            if (!value || value === '__NEW__') {
                return {
                    ...draft,
                    selectedItemId: null,
                    matchedItemId: null,
                    matchedItemName: null,
                    matchReason: 'manual',
                    matchScore: 0,
                };
            }
            const selected = inventoryItems.find((inv) => String(inv.id) === String(value));
            if (!selected) return draft;
            const selectedHsn = String(selected.hsnCode || selected.hsn || '').trim();
            const selectedName = String(selected.name || '').trim();
            return {
                ...draft,
                selectedItemId: String(selected.id),
                matchedItemId: String(selected.id),
                matchedItemName: selectedName || draft.matchedItemName || '',
                matchReason: 'selected',
                matchScore: 1,
                hsnCode: draft.hsnCode || selectedHsn,
                name: draft.name || selectedName,
            };
        }));
    };

    const resolveSupplierMatch = (draft: ExtractedPurchaseDraft) => {
        if (draft.supplierId) {
            const byId = suppliers.find((s) => String(s.id) === String(draft.supplierId));
            if (byId) return byId;
        }

        const supplierGstin = normalizeLookup(draft.supplierGstin || '');
        if (supplierGstin) {
            const byGstin = suppliers.find(
                (s) => normalizeLookup(s.gstin || '') === supplierGstin
            );
            if (byGstin) return byGstin;
        }

        const supplierName = normalizeLookup(draft.supplierName || '');
        if (supplierName) {
            const byName = suppliers.find(
                (s) => normalizeLookup(s.name || '') === supplierName
            );
            if (byName) return byName;
        }

        return null;
    };

    const findSupplierByGstinValue = (value: string | null | undefined) => {
        const parsedGstin = parseGstinFromText(value || '');
        if (!parsedGstin) return null;
        const key = normalizeLookup(parsedGstin);
        return suppliers.find((s) => normalizeLookup(s.gstin || '') === key) || null;
    };

    const findSupplierByNameValue = (value: string | null | undefined) => {
        const parsedName = parseSupplierFromText(value || '');
        if (!parsedName) return null;
        const key = normalizeLookup(parsedName);
        if (!key) return null;
        return suppliers.find((s) => normalizeLookup(s.name || '') === key) || null;
    };

    const resolveDraftSupplierStatus = () => {
        const byId = extractedDraft?.supplierId
            ? suppliers.find((s) => String(s.id) === String(extractedDraft.supplierId)) || null
            : null;
        const draftGstin = parseGstinFromText(draftSupplierGstin || '');
        const byGstin = findSupplierByGstinValue(draftGstin);
        const byName = findSupplierByNameValue(draftSupplierName);
        const hasConflict = Boolean(byGstin && byName && String(byGstin.id) !== String(byName.id));

        let matchedSupplier: any = null;
        let matchedBy: 'id' | 'gstin' | 'name' | null = null;
        if (byId) {
            matchedSupplier = byId;
            matchedBy = 'id';
        } else if (!hasConflict && byGstin) {
            matchedSupplier = byGstin;
            matchedBy = 'gstin';
        } else if (!hasConflict && byName) {
            matchedSupplier = byName;
            matchedBy = 'name';
        }

        const hasSupplierSignal = Boolean(
            String(draftSupplierName || '').trim() || String(draftGstin || '').trim()
        );
        const isNewSupplier = hasSupplierSignal && !matchedSupplier && !hasConflict;

        return {
            byId,
            byGstin,
            byName,
            hasConflict,
            matchedSupplier,
            matchedBy,
            draftGstin,
            isNewSupplier,
        };
    };

    const draftSupplierStatus = resolveDraftSupplierStatus();

    const resolveInventoryItemIdForSave = (line: any): string | null => {
        const existingItemId = String(line?.itemId || '').trim();
        if (existingItemId && existingItemId !== 'MANUAL') return existingItemId;

        const rawName = String(line?.description || line?.name || '').trim();
        const rawHsn = String(line?.hsn || line?.hsnCode || '').trim();
        const normalizedName = normalizeLookup(rawName);
        const normalizedHsn = normalizeLookup(rawHsn);

        if (normalizedName) {
            const byName = inventoryItems.find(
                (inv) => normalizeLookup(inv.name || '') === normalizedName
            );
            if (byName?.id) return String(byName.id);
        }

        if (normalizedHsn) {
            const byHsn = inventoryItems.filter(
                (inv) => normalizeLookup(inv.hsnCode || inv.hsn || '') === normalizedHsn
            );
            if (byHsn.length === 1 && byHsn[0]?.id) {
                return String(byHsn[0].id);
            }
        }

        const scored = inventoryItems
            .map((inv) => {
                const invHsn = normalizeLookup(inv.hsnCode || inv.hsn || '');
                const hsnBonus = normalizedHsn && invHsn && invHsn === normalizedHsn ? 0.18 : 0;
                const similarity = nameSimilarityScore(rawName, String(inv.name || ''));
                return { inv, score: similarity + hsnBonus };
            })
            .sort((a, b) => b.score - a.score);

        const best = scored[0];
        if (best?.inv?.id && best.score >= 0.92) {
            return String(best.inv.id);
        }

        return null;
    };

    const allowDrop = <T extends HTMLElement>(event: DragEvent<T>) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = 'copy';
    };

    const getDroppedText = <T extends HTMLElement>(event: DragEvent<T>) => {
        event.preventDefault();
        return (event.dataTransfer.getData('text/plain') || '').trim();
    };

    const updateDraftItemAtIndex = (
        index: number,
        field: keyof ExtractedPurchaseItemDraft,
        value: string | number
    ) => {
        setDraftItems(prev => prev.map((draft, i) => {
            if (i !== index) return draft;

            const updated: ExtractedPurchaseItemDraft = {
                ...draft,
                [field]: field === 'name' || field === 'hsnCode'
                    ? String(value ?? '')
                    : field === 'qty'
                        ? roundQty(value ?? 0)
                        : Number(value ?? 0),
            };

            const qty = Number(updated.qty) || 0;
            const unitPrice = Number(updated.unitPrice) || 0;
            const base = qty * unitPrice;

            if (field === 'total') {
                const manualTotal = Number(value) || 0;
                updated.total = Math.round(manualTotal * 100) / 100;
                updated.taxAmount = Math.round(Math.max(0, manualTotal - base) * 100) / 100;
                if (base > 0) {
                    updated.taxRate = Math.round((updated.taxAmount / base) * 10000) / 100;
                }
                return updated;
            }

            const taxRate = Number(updated.taxRate) || 0;
            updated.taxAmount = Math.round(base * taxRate / 100 * 100) / 100;
            updated.total = Math.round((base + updated.taxAmount) * 100) / 100;
            return updated;
        }));
    };

    const applyDroppedTextToDraftItemField = (
        index: number,
        field: keyof ExtractedPurchaseItemDraft,
        droppedText: string
    ) => {
        const text = String(droppedText || '').trim();
        if (!text) return;

        const numbers = extractNumberTokens(text);
        const hsn = extractHsnFromText(text);
        const gstRate = extractGstRateFromText(text);

        const afterHsnNumbers = (() => {
            if (!hsn) return numbers;
            const hsnIndex = text.indexOf(hsn);
            if (hsnIndex < 0) return numbers;
            const sliced = text.slice(hsnIndex + hsn.length);
            const parsed = extractNumberTokens(sliced);
            return parsed.length > 0 ? parsed : numbers;
        })();

        const qtyCandidate =
            afterHsnNumbers.find((num) => num > 0 && num <= 1_000_000) ??
            numbers.find((num) => num > 0 && num <= 1_000_000) ??
            1;
        const rateCandidate =
            (afterHsnNumbers.length > 1 ? afterHsnNumbers[1] : afterHsnNumbers[0]) ??
            numbers.find((num) => num > 0 && num <= 1_000_000_000) ??
            0;
        const totalCandidate = numbers.length > 0 ? Math.max(...numbers) : 0;

        if (field === 'name') {
            const cleaned = text.replace(/^\s*\d+\s*[.)-]?\s*/, '').trim();
            updateDraftItemAtIndex(index, 'name', cleaned || text);
            return;
        }
        if (field === 'hsnCode') {
            updateDraftItemAtIndex(index, 'hsnCode', hsn || text.replace(/\s+/g, ' ').trim());
            return;
        }
        if (field === 'qty') {
            updateDraftItemAtIndex(index, 'qty', qtyCandidate);
            return;
        }
        if (field === 'unitPrice') {
            updateDraftItemAtIndex(index, 'unitPrice', rateCandidate);
            return;
        }
        if (field === 'taxRate') {
            updateDraftItemAtIndex(index, 'taxRate', gstRate ?? defaultGstRate);
            return;
        }
        if (field === 'total') {
            updateDraftItemAtIndex(index, 'total', totalCandidate);
            return;
        }
    };

    const handleDropInvoiceNo = (event: DragEvent<HTMLElement>) => {
        const droppedText = getDroppedText(event);
        if (!droppedText) return;
        setDraftInvoiceNo(parseInvoiceNoFromText(droppedText));
    };

    const handleDropInvoiceDate = (event: DragEvent<HTMLElement>) => {
        const droppedText = getDroppedText(event);
        if (!droppedText) return;
        const parsed = parseDateForInput(droppedText);
        if (parsed) setDraftDate(parsed);
    };

    const handleDropSupplierName = (event: DragEvent<HTMLElement>) => {
        const droppedText = getDroppedText(event);
        if (!droppedText) return;
        setDraftSupplierName(parseSupplierFromText(droppedText));
    };

    const handleDropSupplierGstin = (event: DragEvent<HTMLElement>) => {
        const droppedText = getDroppedText(event);
        if (!droppedText) return;
        const gstin = parseGstinFromText(droppedText);
        if (gstin) {
            setDraftSupplierGstin(gstin);
        }
    };

    const handleExtractInvoice = async (selectedFile?: File | null) => {
        const fileToProcess = selectedFile || attachment;
        if (!fileToProcess) {
            alert('Please import an invoice document first.');
            return;
        }
        const isAccepted =
            fileToProcess.type === 'application/pdf' ||
            fileToProcess.name.toLowerCase().endsWith('.pdf') ||
            fileToProcess.type.startsWith('image/');
        if (!isAccepted) {
            alert('Only PDF or invoice image upload is allowed.');
            return;
        }

        const token = localStorage.getItem('token');
        if (!token) {
            alert('Please login again and retry.');
            return;
        }

        setIsExtractingInvoice(true);
        setShowExtractReview(false);
        setExtractedDraft(null);
        try {
            const formData = new FormData();
            formData.append('file', fileToProcess);

            const response = await fetch(`${API_URL}/purchases/extract-invoice`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${token}` },
                body: formData
            });

            const payload = await response.json().catch(() => ({}));
            if (!response.ok) {
                const messageField = payload?.message;
                let errorMessage = 'Failed to extract invoice data';
                if (typeof messageField === 'string') {
                    errorMessage = messageField;
                } else if (Array.isArray(messageField)) {
                    errorMessage = messageField.join(', ');
                } else if (messageField && typeof messageField === 'object' && typeof messageField.message === 'string') {
                    errorMessage = messageField.message;
                }
                alert(errorMessage);
                return;
            }

            const draft = payload as ExtractedPurchaseDraft;
            setExtractedDraft(draft);
            // Initialise editable draft state
            setDraftItems(
                Array.isArray(draft.items) && draft.items.length > 0
                    ? draft.items.map(item => ({
                        ...item,
                        qty: roundQty(item.qty),
                        selectedItemId: item.matchedItemId || null,
                    }))
                    : [{
                        name: '',
                        hsnCode: '',
                        qty: 1,
                        unitPrice: 0,
                        taxRate: defaultGstRate,
                        taxAmount: 0,
                        total: 0,
                        selectedItemId: null
                    }]
            );
            setDraftInvoiceNo(draft.invoiceNo || '');
            setDraftDate(parseDateForInput(draft.date || '') || new Date().toISOString().split('T')[0]);
            setDraftSupplierName(draft.supplierName || '');
            setDraftSupplierGstin(parseGstinFromText(draft.supplierGstin || '') || '');
            setShowExtractReview(true);
        } catch (error) {
            alert(error instanceof Error ? error.message : 'Invoice extraction failed.');
        } finally {
            setIsExtractingInvoice(false);
        }
    };

    const applyExtractedDraft = () => {
        if (!extractedDraft) return;

        if (draftInvoiceNo) setInvoiceNo(draftInvoiceNo);
        if (draftDate) setDate(draftDate);
        if (extractedDraft.dueDate) setDueDate(extractedDraft.dueDate);

        const matchedSupplier =
            draftSupplierStatus.matchedSupplier || resolveSupplierMatch(extractedDraft);
        if (matchedSupplier) setSupplier(matchedSupplier);
        else if (draftSupplierName && !supplier) {
            // Keep the form supplier as is, or the user will pick manually
        }
        const gstinFromDraft = draftSupplierStatus.draftGstin || parseGstinFromText(draftSupplierGstin);
        if (gstinFromDraft) {
            setSupplierGstinInput(gstinFromDraft);
        } else if (matchedSupplier?.gstin) {
            setSupplierGstinInput(String(matchedSupplier.gstin));
        }

        if (draftItems.length > 0) {
            const nextItems = draftItems.map((line, index) => {
                const selectedInventoryItem = line.selectedItemId
                    ? inventoryItems.find((inv) => String(inv.id) === String(line.selectedItemId))
                    : null;
                const matchedInventoryItem = selectedInventoryItem || resolveInventoryItemMatch(line);
                const qty = roundQty(line.qty || 1);
                const unitPrice = Number(line.unitPrice) || 0;
                const gst = Number(line.taxRate) || defaultGstRate;
                const taxAmount = Number(line.taxAmount) || ((qty * unitPrice * gst) / 100);
                const total = Number(line.total) || (qty * unitPrice + taxAmount);
                return {
                    id: Date.now() + index,
                    itemId: matchedInventoryItem ? String(matchedInventoryItem.id) : 'MANUAL',
                    description: line.name || '',
                    sourceLabel: line.name || '',
                    hsn: line.hsnCode || matchedInventoryItem?.hsnCode || '',
                    qty,
                    price: Number(unitPrice.toFixed(2)),
                    gst: Number(gst.toFixed(2)),
                    taxAmount: Number(taxAmount.toFixed(2)),
                    total: Number(total.toFixed(2))
                };
            });
            setItems(nextItems);
        }

        setShowExtractReview(false);
        const supplierStatusNote = draftSupplierStatus.hasConflict
            ? 'Supplier check: OCR name and GSTIN match different suppliers. Please select the correct supplier manually.'
            : draftSupplierStatus.isNewSupplier
                ? 'Supplier check: This looks like a new supplier. Add it in Contacts > Suppliers, then select it here.'
                : '';
        alert(
            `Draft applied to Purchase Form. Click POST INVOICE / UPDATE INVOICE to save and update purchase list + inventory.${supplierStatusNote ? `\n\n${supplierStatusNote}` : ''
            }`
        );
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
                const resolvedItemId = resolveInventoryItemIdForSave(i);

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
                attachmentUrl:
                    extractedDraft?.attachmentUrl ||
                    initialData?.attachmentUrl ||
                    undefined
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
                    <Button
                        variant="ghost"
                        size="sm"
                        className="bg-[var(--card-bg)] border border-[var(--card-border)] text-[var(--text-secondary)] text-xs"
                        leftIcon={<Upload size={14} />}
                        onClick={handleImportDocClick}
                        disabled={isExtractingInvoice}
                    >
                        {isExtractingInvoice ? 'Processing...' : 'Import Doc'}
                    </Button>
                    <input
                        type="file"
                        ref={fileInputRef}
                        onChange={handleImportDocFile}
                        accept="application/pdf,.pdf,image/*,.jpg,.jpeg,.png,.tiff,.tif,.bmp,.webp"
                        className="hidden"
                        disabled={isExtractingInvoice}
                    />
                </div>
                <div className="px-6 py-2 text-xs border-b border-[var(--card-border)] bg-[var(--bg-secondary)] flex flex-wrap items-center gap-3">
                    <span className="font-bold text-[var(--text-secondary)] uppercase">Document</span>
                    <span className={`px-2 py-1 rounded-full border text-[10px] font-bold ${attachment
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}>
                        {attachment ? 'Attached' : 'Not attached'}
                    </span>
                    <span className="text-[var(--text-secondary)] truncate max-w-[460px]">
                        {attachment ? attachment.name : 'Import invoice document for OCR-assisted extraction.'}
                    </span>
                    {attachment && (
                        <>
                            <button
                                type="button"
                                className="text-xs font-bold text-blue-600 hover:text-blue-700 underline"
                                onClick={() => handleExtractInvoice()}
                                disabled={isExtractingInvoice}
                            >
                                {isExtractingInvoice ? 'Running OCR...' : 'Review OCR'}
                            </button>
                            <button
                                type="button"
                                className="text-xs font-bold text-red-600 hover:text-red-700 underline"
                                onClick={() => {
                                    setAttachment(null);
                                    setExtractedDraft(null);
                                    setShowExtractReview(false);
                                }}
                                disabled={isExtractingInvoice}
                            >
                                Remove
                            </button>
                        </>
                    )}
                    {requiresPdfAttachment && !attachment && (
                        <span className="text-[10px] text-amber-700 font-semibold">
                            Required before posting invoice.
                        </span>
                    )}
                </div>
                {isExtractingInvoice && (
                    <div className="px-6 py-2 text-xs font-semibold text-blue-600 bg-blue-50 border-b border-blue-100">
                        Running OCR extraction. Please wait...
                    </div>
                )}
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
                                                                price: Number(prod.standardCost ?? prod.purchasePrice ?? prod.price ?? 0).toFixed(2),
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
                                                type="text"
                                                inputMode="decimal"
                                                value={qtyDrafts[String(item.id)] ?? (item.qty > 0 ? String(item.qty) : (item.qty === 0 ? '0' : ''))}
                                                onChange={e => handleQtyChange(item.id, e.target.value)}
                                                onBlur={() => handleQtyBlur(item.id)}
                                                onWheel={(e) => e.currentTarget.blur()}
                                            />
                                        </td>
                                        <td className="px-6 py-5">
                                            <div className="relative">
                                                <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] text-[10px]">₹</span>
                                                <input
                                                    className="w-full h-10 bg-[var(--input-bg)] border border-[var(--input-border)] rounded-md pl-6 pr-3 outline-none text-base font-bold focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all text-[var(--text-primary)] text-right"
                                                    type="text"
                                                    inputMode="decimal"
                                                    value={priceDrafts[String(item.id)] ?? (item.price > 0 ? String(item.price) : (item.price === 0 ? '0' : ''))}
                                                    onChange={e => handlePriceChange(item.id, e.target.value)}
                                                    onBlur={() => handlePriceBlur(item.id)}
                                                    placeholder="0.00"
                                                />
                                            </div>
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
                isOpen={showExtractReview && !!extractedDraft}
                onClose={() => setShowExtractReview(false)}
                title="📋 OCR Invoice Review — Edit Before Applying"
                size="full"
                disableBackdropClose
            >
                <div className="h-full flex flex-col min-h-0">
                    {/* Warnings banner */}
                    {extractedDraft?.warnings && extractedDraft.warnings.length > 0 && (
                        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs text-amber-700 flex gap-2 flex-wrap shrink-0">
                            <span className="font-bold uppercase">Notes:</span>
                            {extractedDraft.warnings.slice(0, 8).map((w, i) => (
                                <span key={i} className="opacity-90">• {w}</span>
                            ))}
                        </div>
                    )}
                    {((extractedDraft?.currentUnmatchedItemLabels?.length || 0) > 0 || (extractedDraft?.learnedUnknownItemLabels?.length || 0) > 0) && (
                        <div className="bg-blue-50 border-b border-blue-200 px-4 py-2 text-xs text-blue-800 flex flex-wrap gap-3 shrink-0">
                            {(extractedDraft?.currentUnmatchedItemLabels?.length || 0) > 0 && (
                                <span>
                                    <strong>New labels in this OCR:</strong>{' '}
                                    {extractedDraft?.currentUnmatchedItemLabels?.slice(0, 6).join(', ')}
                                </span>
                            )}
                            {(extractedDraft?.learnedUnknownItemLabels?.length || 0) > 0 && (
                                <span>
                                    <strong>Previously seen unmapped:</strong>{' '}
                                    {extractedDraft?.learnedUnknownItemLabels?.slice(0, 6).join(', ')}
                                </span>
                            )}
                        </div>
                    )}
                    {draftSupplierStatus.hasConflict ? (
                        <div className="bg-red-50 border-b border-red-200 px-4 py-2 text-xs text-red-700 flex items-center justify-between gap-3 shrink-0">
                            <span>
                                Supplier conflict: OCR name matches
                                <strong> {draftSupplierStatus.byName?.name || 'unknown'}</strong>, but GSTIN matches
                                <strong> {draftSupplierStatus.byGstin?.name || 'unknown'}</strong>. Please pick the correct supplier.
                            </span>
                            <button
                                type="button"
                                className="text-red-700 underline font-bold"
                                onClick={() => {
                                    setShowExtractReview(false);
                                    openAddSupplierInline({
                                        name: draftSupplierName,
                                        gstin: draftSupplierGstin,
                                    });
                                }}
                            >
                                Add Supplier
                            </button>
                        </div>
                    ) : draftSupplierStatus.matchedSupplier ? (
                        <div className="bg-emerald-50 border-b border-emerald-200 px-4 py-2 text-xs text-emerald-700 shrink-0">
                            Supplier matched with existing record:
                            <strong> {draftSupplierStatus.matchedSupplier.name}</strong>
                            {draftSupplierStatus.matchedBy ? ` (${draftSupplierStatus.matchedBy} match)` : ''}
                        </div>
                    ) : draftSupplierStatus.isNewSupplier ? (
                        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs text-amber-700 flex items-center justify-between gap-3 shrink-0">
                            <span>OCR detected a new supplier. Add it in Contacts, then select it in Purchase form.</span>
                            <button
                                type="button"
                                className="text-amber-700 underline font-bold"
                                onClick={() => {
                                    setShowExtractReview(false);
                                    openAddSupplierInline({
                                        name: draftSupplierName,
                                        gstin: draftSupplierGstin,
                                    });
                                }}
                            >
                                Add Supplier
                            </button>
                        </div>
                    ) : null}

                    {/* Editable header row */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-3 px-4 py-3 border-b border-[var(--card-border)] bg-[var(--bg-secondary)] shrink-0">
                        <div className="flex flex-col gap-1">
                            <label className="text-[10px] uppercase font-bold text-[var(--text-muted)]">Invoice No.</label>
                            <input
                                className="bg-white border border-[var(--card-border)] rounded-lg px-2 py-1.5 text-sm outline-none focus:ring-2 focus:ring-blue-500 text-[var(--text-primary)]"
                                value={draftInvoiceNo}
                                onChange={e => setDraftInvoiceNo(e.target.value)}
                                onDragOver={allowDrop}
                                onDrop={handleDropInvoiceNo}
                                placeholder="e.g. INV-001"
                            />
                        </div>
                        <div className="flex flex-col gap-1">
                            <label className="text-[10px] uppercase font-bold text-[var(--text-muted)]">Invoice Date</label>
                            <input
                                type="date"
                                className="bg-white border border-[var(--card-border)] rounded-lg px-2 py-1.5 text-sm outline-none focus:ring-2 focus:ring-blue-500 text-[var(--text-primary)]"
                                value={draftDate}
                                onChange={e => setDraftDate(e.target.value)}
                                onDragOver={allowDrop}
                                onDrop={handleDropInvoiceDate}
                            />
                        </div>
                        <div className="flex flex-col gap-1">
                            <label className="text-[10px] uppercase font-bold text-[var(--text-muted)]">
                                Supplier
                                {(extractedDraft?.supplierMatchReason || draftSupplierStatus.matchedSupplier) && (
                                    <span className="ml-2 text-emerald-600 normal-case font-normal">✓ Auto-matched</span>
                                )}
                            </label>
                            <input
                                className="bg-white border border-[var(--card-border)] rounded-lg px-2 py-1.5 text-sm outline-none focus:ring-2 focus:ring-blue-500 text-[var(--text-primary)]"
                                value={draftSupplierName}
                                onChange={e => setDraftSupplierName(e.target.value)}
                                onDragOver={allowDrop}
                                onDrop={handleDropSupplierName}
                                placeholder="Supplier name from invoice"
                            />
                        </div>
                        <div className="flex flex-col gap-1">
                            <label className="text-[10px] uppercase font-bold text-[var(--text-muted)]">Supplier GSTIN</label>
                            <input
                                className="bg-white border border-[var(--card-border)] rounded-lg px-2 py-1.5 text-sm outline-none focus:ring-2 focus:ring-blue-500 text-[var(--text-primary)] font-mono"
                                value={draftSupplierGstin}
                                onChange={e => setDraftSupplierGstin(e.target.value.toUpperCase())}
                                onDragOver={allowDrop}
                                onDrop={handleDropSupplierGstin}
                                placeholder="GSTIN"
                            />
                        </div>
                    </div>

                    {/* Two-column body */}
                    <div className="flex flex-1 min-h-0 overflow-hidden">
                        {/* LEFT: Raw OCR text reference */}
                        <div className="w-72 md:w-80 flex-shrink-0 border-r border-[var(--card-border)] flex flex-col bg-[var(--bg-secondary)] min-h-0">
                            <div className="px-3 py-2 text-[10px] font-black uppercase text-[var(--text-muted)] border-b border-[var(--card-border)] shrink-0">
                                Raw OCR Text ({extractedDraft?.rawLines?.length || 0} lines)
                            </div>
                            <div ref={rawTextPaneRef} className="flex-1 overflow-y-auto p-2 space-y-1.5">
                                {(extractedDraft?.rawLines && extractedDraft.rawLines.length > 0) ? (
                                    extractedDraft.rawLines.map((line, i) => (
                                        <div
                                            key={i}
                                            data-raw-line={i}
                                            className={`text-[11px] text-[var(--text-secondary)] font-mono px-2 py-1.5 rounded border cursor-grab active:cursor-grabbing leading-snug select-text transition-colors ${activeRawLineIndex === i
                                                ? 'bg-blue-50 text-blue-700 border-blue-300'
                                                : 'bg-white hover:bg-blue-50 hover:text-blue-700 border-[var(--card-border)]'
                                                }`}
                                            title="Drag to a field, or click to copy"
                                            draggable
                                            onDragStart={(event) => {
                                                setActiveRawLineIndex(i);
                                                event.dataTransfer.setData('text/plain', line);
                                                event.dataTransfer.effectAllowed = 'copy';
                                            }}
                                            onClick={() => {
                                                focusRawLine(i);
                                                try { navigator.clipboard?.writeText(line); } catch { /* ignore */ }
                                            }}
                                        >
                                            <div className="flex items-start gap-2">
                                                <span className="shrink-0 mt-0.5 text-[10px] px-1.5 py-0.5 rounded border border-[var(--card-border)] bg-[var(--bg-secondary)] text-[var(--text-muted)]">
                                                    {i + 1}
                                                </span>
                                                <span>{line}</span>
                                            </div>
                                        </div>
                                    ))
                                ) : (
                                    <div className="text-[11px] text-[var(--text-muted)] italic px-1 py-2">
                                        No raw text captured. This may be an image-only PDF — tesseract OCR was attempted but returned nothing. Try uploading a higher-resolution scan.
                                    </div>
                                )}
                            </div>
                            <div className="px-3 py-2 text-[10px] text-[var(--text-muted)] border-t border-[var(--card-border)] shrink-0">
                                💡 Drag a line to any field on the right, or click to copy
                            </div>
                        </div>

                        {/* RIGHT: Editable items editor */}
                        <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
                            <div className="flex items-center justify-between px-4 py-2 border-b border-[var(--card-border)] bg-[var(--bg-secondary)] shrink-0">
                                <div className="flex items-center gap-2">
                                    <span className="text-xs font-bold text-[var(--text-secondary)] uppercase">
                                        Edit Line Items ({draftItems.length} rows) — all fields editable
                                    </span>
                                    <span className={`text-[10px] px-2 py-1 rounded-full border font-bold ${(draftItems.filter((d) => !d.selectedItemId && !d.matchedItemId).length || 0) > 0
                                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                        }`}>
                                        {(draftItems.filter((d) => !d.selectedItemId && !d.matchedItemId).length || 0) > 0
                                            ? `${draftItems.filter((d) => !d.selectedItemId && !d.matchedItemId).length} need mapping`
                                            : 'all mapped'}
                                    </span>
                                </div>
                                <button
                                    onClick={() => setDraftItems(prev => [
                                        ...prev,
                                        { name: '', hsnCode: '', qty: 1, unitPrice: 0, taxRate: defaultGstRate, taxAmount: 0, total: 0, selectedItemId: null }
                                    ])}
                                    className="text-xs font-bold text-blue-600 hover:text-blue-700 px-3 py-1 bg-blue-50 hover:bg-blue-100 rounded-lg transition-all border border-blue-200"
                                >
                                    + Add Row
                                </button>
                            </div>

                            <div className="flex-1 min-h-0 overflow-y-auto overflow-x-auto pb-2">
                                <table className="w-full table-fixed text-sm min-w-[860px]">
                                    <thead className="sticky top-0 bg-[var(--bg-secondary)] z-10 text-[10px] uppercase text-[var(--text-muted)] font-bold">
                                        <tr className="border-b border-[var(--card-border)]">
                                            <th className="px-2 py-2 text-left w-8">#</th>
                                            <th className="px-2 py-2 text-left w-[30%]">Item Name</th>
                                            <th className="px-2 py-2 text-left w-[98px]">HSN</th>
                                            <th className="px-2 py-2 text-right w-[72px]">Qty</th>
                                            <th className="px-2 py-2 text-right w-[108px]">Rate (₹)</th>
                                            <th className="px-2 py-2 text-right w-[72px]">GST%</th>
                                            <th className="px-2 py-2 text-right w-[112px]">Total</th>
                                            <th className="px-2 py-2 w-8"></th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[var(--card-border)]">
                                        {draftItems.map((item, idx) => {
                                            const handleFieldDrop = (
                                                event: DragEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
                                                field: keyof ExtractedPurchaseItemDraft
                                            ) => {
                                                const droppedText = getDroppedText(event);
                                                if (!droppedText) return;
                                                applyDroppedTextToDraftItemField(idx, field, droppedText);
                                            };
                                            const suggestions = buildInventorySuggestions(item);
                                            const selectedValue = item.selectedItemId
                                                ? String(item.selectedItemId)
                                                : '__NEW__';
                                            const isMapped = Boolean(item.selectedItemId || item.matchedItemId);
                                            const rawLineHint = findBestRawLineForDraftItem(
                                                item,
                                                extractedDraft?.rawLines || []
                                            );

                                            return (
                                                <tr key={idx} className={`transition-colors group ${isMapped ? 'hover:bg-[var(--bg-secondary)]' : 'bg-amber-50/30 hover:bg-amber-50/60'}`}>
                                                    <td className="px-2 py-1 text-xs text-[var(--text-muted)] font-bold">{idx + 1}</td>
                                                    <td className="px-2 py-1 align-top">
                                                        <textarea
                                                            className={`w-full border hover:border-[var(--card-border)] focus:border-blue-500 rounded px-2 py-1 text-sm leading-tight outline-none text-[var(--text-primary)] focus:bg-white bg-transparent resize-none min-h-[2.75rem] ${isMapped ? 'border-transparent' : 'border-amber-300'}`}
                                                            value={item.name}
                                                            onChange={e => updateDraftItemAtIndex(idx, 'name', e.target.value)}
                                                            onDragOver={allowDrop}
                                                            onDrop={e => handleFieldDrop(e, 'name')}
                                                            placeholder="Item description..."
                                                            rows={2}
                                                        />
                                                        <div className="mt-1 flex items-center gap-2">
                                                            <span className={`text-[10px] px-2 py-0.5 rounded-full border font-bold ${isMapped
                                                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                                : 'bg-amber-50 text-amber-700 border-amber-200'
                                                                }`}>
                                                                {isMapped ? 'Matched' : 'Needs Match'}
                                                            </span>
                                                            {!isMapped && (
                                                                <span className="text-[10px] text-amber-700">
                                                                    Pick best product from dropdown
                                                                </span>
                                                            )}
                                                            {rawLineHint && (
                                                                <button
                                                                    type="button"
                                                                    className={`text-[10px] px-2 py-0.5 rounded-full border font-bold ${activeRawLineIndex === rawLineHint.index
                                                                        ? 'bg-blue-100 text-blue-700 border-blue-300'
                                                                        : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)] border-[var(--card-border)] hover:text-blue-700'
                                                                        }`}
                                                                    onClick={() => focusRawLine(rawLineHint.index)}
                                                                    title={`Jump to raw OCR line ${rawLineHint.index + 1}`}
                                                                >
                                                                    Line #{rawLineHint.index + 1}
                                                                </button>
                                                            )}
                                                        </div>
                                                        <select
                                                            className="mt-1 w-full border border-[var(--card-border)] rounded px-1 py-1 text-[10px] text-[var(--text-secondary)] bg-white"
                                                            value={selectedValue}
                                                            onChange={(e) => setDraftItemInventoryChoice(idx, e.target.value)}
                                                        >
                                                            <option value="__NEW__">New / Manual item</option>
                                                            {suggestions.map((entry) => {
                                                                const hsn = String(entry.inv.hsnCode || entry.inv.hsn || '').trim();
                                                                const labelParts = [String(entry.inv.name || '')];
                                                                if (hsn) labelParts.push(`HSN ${hsn}`);
                                                                if (entry.reason) labelParts.push(`[${entry.reason}]`);
                                                                return (
                                                                    <option key={String(entry.inv.id)} value={String(entry.inv.id)}>
                                                                        {labelParts.join(' • ')}
                                                                    </option>
                                                                );
                                                            })}
                                                        </select>
                                                        {item.matchedItemName ? (
                                                            <div className="mt-1 text-[10px] text-emerald-700">
                                                                matched: {item.matchedItemName}
                                                                {item.matchReason ? ` (${item.matchReason})` : ''}
                                                            </div>
                                                        ) : (
                                                            <div className="mt-1 text-[10px] text-amber-700">
                                                                new label (will be saved for mapping)
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="px-2 py-1">
                                                        <input
                                                            className="w-full border border-transparent hover:border-[var(--card-border)] focus:border-blue-500 rounded px-2 py-1 text-xs outline-none font-mono text-[var(--text-secondary)] focus:bg-white bg-transparent"
                                                            value={item.hsnCode || ''}
                                                            onChange={e => updateDraftItemAtIndex(idx, 'hsnCode', e.target.value)}
                                                            onDragOver={allowDrop}
                                                            onDrop={e => handleFieldDrop(e, 'hsnCode')}
                                                            placeholder="HSN"
                                                        />
                                                    </td>
                                                    <td className="px-2 py-1">
                                                        <input
                                                            type="number"
                                                            className="w-full border border-transparent hover:border-[var(--card-border)] focus:border-blue-500 rounded px-2 py-1 text-sm outline-none text-right font-bold text-[var(--text-primary)] focus:bg-white bg-transparent no-spinner"
                                                            value={item.qty}
                                                            onChange={e => updateDraftItemAtIndex(idx, 'qty', e.target.value)}
                                                            onDragOver={allowDrop}
                                                            onDrop={e => handleFieldDrop(e, 'qty')}
                                                            onWheel={e => e.currentTarget.blur()}
                                                            min={0}
                                                            step={0.001}
                                                        />
                                                    </td>
                                                    <td className="px-2 py-1">
                                                        <input
                                                            type="number"
                                                            className="w-full border border-transparent hover:border-[var(--card-border)] focus:border-blue-500 rounded px-2 py-1 text-sm outline-none text-right font-bold text-[var(--text-primary)] focus:bg-white bg-transparent no-spinner"
                                                            value={item.unitPrice}
                                                            onChange={e => updateDraftItemAtIndex(idx, 'unitPrice', e.target.value)}
                                                            onDragOver={allowDrop}
                                                            onDrop={e => handleFieldDrop(e, 'unitPrice')}
                                                            onWheel={e => e.currentTarget.blur()}
                                                            min={0}
                                                        />
                                                    </td>
                                                    <td className="px-2 py-1">
                                                        <select
                                                            className="w-full border border-transparent hover:border-[var(--card-border)] focus:border-blue-500 rounded px-1 py-1 text-sm outline-none text-right text-[var(--text-primary)] focus:bg-white bg-transparent"
                                                            value={item.taxRate}
                                                            onChange={e => updateDraftItemAtIndex(idx, 'taxRate', Number(e.target.value))}
                                                            onDragOver={allowDrop}
                                                            onDrop={e => handleFieldDrop(e, 'taxRate')}
                                                        >
                                                            {buildGstRateOptions(gstRates, item.taxRate).map(g => (
                                                                <option key={g} value={g}>{g}%</option>
                                                            ))}
                                                        </select>
                                                    </td>
                                                    <td className="px-2 py-1">
                                                        <input
                                                            type="number"
                                                            className="w-full border border-transparent hover:border-[var(--card-border)] focus:border-blue-500 rounded px-2 py-1 text-sm outline-none text-right font-bold text-blue-600 focus:bg-white bg-transparent no-spinner"
                                                            value={item.total}
                                                            onChange={e => updateDraftItemAtIndex(idx, 'total', e.target.value)}
                                                            onDragOver={allowDrop}
                                                            onDrop={e => handleFieldDrop(e, 'total')}
                                                            onWheel={e => e.currentTarget.blur()}
                                                            min={0}
                                                        />
                                                    </td>
                                                    <td className="px-2 py-1">
                                                        <button
                                                            onClick={() => setDraftItems(prev => prev.filter((_, i) => i !== idx))}
                                                            className="opacity-0 group-hover:opacity-100 text-red-400 hover:text-red-600 transition-all text-base leading-none"
                                                            title="Remove row"
                                                        >
                                                            ✕
                                                        </button>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                        </div>
                    </div>

                    {/* Footer totals + actions — sits OUTSIDE the scrollable two-column body */}
                    <div className="z-20 shrink-0 border-t border-[var(--card-border)] px-4 py-3 bg-[var(--bg-secondary)] flex flex-wrap items-center justify-between gap-4 shadow-[0_-4px_10px_rgba(0,0,0,0.04)]">
                        <div className="flex flex-wrap gap-5 text-xs text-[var(--text-secondary)]">
                            <span>
                                Subtotal: <strong className="text-[var(--text-primary)]">
                                    ₹ {draftItems.reduce((s, d) => s + (Number(d.qty) || 0) * (Number(d.unitPrice) || 0), 0).toFixed(2)}
                                </strong>
                            </span>
                            <span>
                                Tax: <strong className="text-[var(--text-primary)]">
                                    ₹ {draftItems.reduce((s, d) => s + (Number(d.taxAmount) || 0), 0).toFixed(2)}
                                </strong>
                            </span>
                            <span className="font-bold text-sm">
                                Total: <strong className="text-blue-600">
                                    ₹ {draftItems.reduce((s, d) => s + (Number(d.total) || 0), 0).toFixed(2)}
                                </strong>
                            </span>
                            {extractedDraft?.totalAmount ? (
                                <span className="text-[var(--text-muted)]">
                                    (Invoice says ₹ {Number(extractedDraft.totalAmount).toFixed(2)})
                                </span>
                            ) : null}
                        </div>
                        <div className="flex gap-2 flex-shrink-0">
                            <Button variant="ghost" onClick={() => setShowExtractReview(false)}>
                                Cancel
                            </Button>
                            <Button variant="primary" onClick={applyExtractedDraft}>
                                ✓ Apply to Purchase Form
                            </Button>
                        </div>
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
                        <div>
                            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">Phone *</label>
                            <input
                                className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 outline-none focus:border-indigo-500 text-[var(--text-primary)]"
                                value={newSupplierPhone}
                                maxLength={10}
                                onChange={e => setNewSupplierPhone(e.target.value.replace(/[^0-9]/g, '').slice(0, 10))}
                                placeholder="10-digit number"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">Email</label>
                            <input
                                className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 outline-none focus:border-indigo-500 text-[var(--text-primary)]"
                                value={newSupplierEmail}
                                onChange={e => setNewSupplierEmail(e.target.value)}
                                placeholder="email@example.com"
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
