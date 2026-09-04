"use client";
import React, { useState, useEffect, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { PortalModal } from "@/components/ui/PortalModal";
import { useSuppliers } from "@/context/SupplierContext";
import { useShop } from "@/context/ShopContext";
import {
  Plus,
  Trash2,
  Upload,
  Download,
  HelpCircle,
  Save,
  Send,
  ArrowLeft,
  Search,
  FileText,
  Users,
  Wallet,
  RefreshCw,
  CreditCard,
  ChevronDown,
  FileDown,
} from "lucide-react";
import { Combobox } from "@/components/ui/Combobox";
import {
  buildGstRateOptions,
  normalizeGstRates,
  resolveDefaultGstRate,
} from "@/utils/gstRates";
import { extractInvoiceData } from "@/services/geminiService";
import type { InvoiceData } from "@/types/invoice";
import InvoiceDisplay from "@/components/ui/InvoiceDisplay";

interface PurchaseFormProps {
  initialData?: any;
  onSubmit: (data: any) => Promise<boolean>;
  title: string;
  backPath: string;
}



const parseNumberToken = (value: string): number => {
  const cleaned = String(value || "")
    .replace(/,/g, "")
    .replace(/₹/g, "")
    .trim();
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
};

const extractNumberTokens = (text: string): number[] => {
  const matches = String(text || "").match(/-?\d+(?:,\d+)*(?:\.\d+)?/g) || [];
  return matches
    .map(parseNumberToken)
    .filter((num) => Number.isFinite(num) && num > 0);
};

const extractHsnFromText = (text: string): string => {
  const match = String(text || "").match(/\b(\d{4,8})\b/);
  return match?.[1] || "";
};

const extractGstRateFromText = (text: string): number | null => {
  const raw = String(text || "");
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
  const raw = String(text || "");
  const iso = raw.match(/\b(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})\b/);
  if (iso) {
    const y = Number(iso[1]);
    const m = String(Number(iso[2])).padStart(2, "0");
    const d = String(Number(iso[3])).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  const dmy = raw.match(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})\b/);
  if (dmy) {
    const day = String(Number(dmy[1])).padStart(2, "0");
    const month = String(Number(dmy[2])).padStart(2, "0");
    const yearRaw = Number(dmy[3]);
    const year = yearRaw < 100 ? 2000 + yearRaw : yearRaw;
    return `${year}-${month}-${day}`;
  }
  return null;
};

const parseInvoiceNoFromText = (text: string): string => {
  const raw = String(text || "").trim();
  const labeled = raw.match(
    /(?:invoice|inv|bill|document)\s*(?:no|number|#)?\s*[:\-]?\s*([A-Za-z0-9\/\-_]+)/i,
  );
  if (labeled?.[1]) return labeled[1].trim();
  const token = raw.match(/[A-Za-z]*\d[A-Za-z0-9\/\-_]*/);
  return token?.[0] || raw;
};

const parseSupplierFromText = (text: string): string => {
  const raw = String(text || "").trim();
  const afterColon = raw.split(":").slice(1).join(":").trim();
  return afterColon || raw;
};

const parseGstinFromText = (text: string): string => {
  const match = String(text || "")
    .toUpperCase()
    .match(/\b\d{2}[A-Z]{5}\d{4}[A-Z][0-9A-Z]Z[0-9A-Z]\b/);
  return match?.[0] || "";
};

const roundQty = (value: unknown): number => {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return 0;
  return Math.round((numeric + Number.EPSILON) * 1000) / 1000;
};

export function OnepagePurchaseForm({
  initialData,
  onSubmit,
  title,
  backPath,
}: PurchaseFormProps) {
  const router = useRouter();
  const { suppliers, addSupplier, refreshSuppliers } = useSuppliers();
  const { shopDetails, updateShopDetails } = useShop();
  const gstRates = normalizeGstRates(shopDetails.gstRates);
  const defaultGstRate = resolveDefaultGstRate(
    gstRates,
    shopDetails.defaultGstRate,
  );
  const requiresPdfAttachment = false; // Relaxed: Make it optional for all entries to prevent blockers

  const [supplier, setSupplier] = useState<any>(initialData?.supplier || null);
  const [supplierGstinInput, setSupplierGstinInput] = useState<string>(
    String(
      initialData?.supplierGstin || initialData?.supplier?.gstin || "",
    ).trim(),
  );
  const [invoiceNo, setInvoiceNo] = useState(initialData?.invoiceNo || "");
  const [date, setDate] = useState(
    initialData?.date
      ? new Date(initialData.date).toISOString().split("T")[0]
      : new Date().toISOString().split("T")[0],
  );
  const [dueDate, setDueDate] = useState(
    initialData?.dueDate
      ? new Date(initialData.dueDate).toISOString().split("T")[0]
      : "",
  );
  const [paymentDays, setPaymentDays] = useState("");
  useEffect(() => {
    if (!date) return;
    const days = parseInt(paymentDays);
    if (isNaN(days)) return;
    const d = new Date(date);
    d.setDate(d.getDate() + days);
    setDueDate(d.toISOString().split("T")[0]);
  }, [paymentDays, date]);
  const [items, setItems] = useState<any[]>(
    initialData?.items?.map((i: any) => ({
      id: i.id || Date.now() + Math.random(),
      itemId: i.itemId || (i.description ? "MANUAL" : ""),
      description: i.name || i.description || "",
      sourceLabel: i.sourceLabel || i.name || i.description || "",
      sku: i.sku || "",
      discountType: i.discountType || "PERCENT",
      discountValue: i.discountValue || 0,
      hsn: i.hsnCode || "",
      qty: roundQty(i.qty),
      price: i.unitPrice,
      gst: i.taxRate,
      taxAmount: i.taxAmount,
      total: i.total,
      unit: i.unit || "PCS",
      isNewItem: false,
    })) || [],
  );

  const [inventoryItems, setInventoryItems] = useState<any[]>([]);
  const [allUQCs, setAllUQCs] = useState<string[]>([]);
  const [attachment, setAttachment] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Payment State
  const [paymentStatus, setPaymentStatus] = useState<
    "PAID" | "PARTIAL" | "UNPAID" | "DRAFT"
  >(initialData?.status || "UNPAID");
  const [paidAmount, setPaidAmount] = useState<string>(
    initialData?.paidAmount ? String(initialData.paidAmount) : "",
  );
  const [paymentMode, setPaymentMode] = useState<string>(
    initialData?.paymentMode || "CASH",
  );
  const [paymentRef, setPaymentRef] = useState<string>(
    initialData?.paymentRef || "",
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isExtractingInvoice, setIsExtractingInvoice] = useState(false);
  const [standaloneAttachmentUrl, setStandaloneAttachmentUrl] = useState<string | null>(null);
  const [extractedInvoiceData, setExtractedInvoiceData] = useState<InvoiceData | null>(null);
  const [editableDraft, setEditableDraft] = useState<InvoiceData | null>(null);
  const [showImportMenu, setShowImportMenu] = useState(false);
  const [isUploadOnly, setIsUploadOnly] = useState(false);
  const importMenuRef = useRef<HTMLDivElement>(null);

  // Click outside to close import menu
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        importMenuRef.current &&
        !importMenuRef.current.contains(event.target as Node)
      ) {
        setShowImportMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const [isBillDiscountEnabled, setIsBillDiscountEnabled] = useState(false);
  const [billDiscountType, setBillDiscountType] = useState<
    "PERCENT" | "AMOUNT"
  >("PERCENT");
  const [billDiscountValue, setBillDiscountValue] = useState<number>(0);

  const [showAddSupplierModal, setShowAddSupplierModal] = useState(false);
  const [isSavingSupplier, setIsSavingSupplier] = useState(false);
  const [newSupplierName, setNewSupplierName] = useState("");
  const [newSupplierGstin, setNewSupplierGstin] = useState("");
  const [newSupplierPhone, setNewSupplierPhone] = useState("");
  const [newSupplierEmail, setNewSupplierEmail] = useState("");
  const [newSupplierAddress, setNewSupplierAddress] = useState("");
  const [pendingSupplierSelectKey, setPendingSupplierSelectKey] = useState<{
    nameKey: string;
    gstinKey: string;
  } | null>(null);
  const [qtyDrafts, setQtyDrafts] = useState<Record<string, string>>({});
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});

  // Sync extracted data into editable draft when Gemini returns data
  useEffect(() => {
    if (extractedInvoiceData) {
      const draft: InvoiceData = JSON.parse(
        JSON.stringify(extractedInvoiceData),
      );
      // Pre-match line items with inventory
      draft.lineItems = draft.lineItems.map((item) => {
        const match = findBestInventoryMatch(item.description, item.hsnCode);
        return {
          ...item,
          matchedItemId: match?.itemId,
          isNewItem: !match, // Default to "Create New" if no match found
        };
      });
      setEditableDraft(draft);
    }
  }, [extractedInvoiceData, inventoryItems]);

  // If editing, initialize supplier object correctly if passed as flat data
  useEffect(() => {
    if (initialData?.supplierId && suppliers.length > 0 && !supplier) {
      const found = suppliers.find((s) => s.id === initialData.supplierId);
      if (found) setSupplier(found);
    }
  }, [initialData, suppliers, supplier]);

  useEffect(() => {
    const supplierGstin = String(supplier?.gstin || "").trim();
    if (supplierGstin) {
      setSupplierGstinInput(supplierGstin);
    }
  }, [supplier?.id, supplier?.gstin]);

  useEffect(() => {
    if (!pendingSupplierSelectKey) return;
    const found = suppliers.find((s) => {
      const nameKey = normalizeLookup(s.name || "");
      const gstinKey = normalizeLookup(s.gstin || "");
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

  const API_URL = process.env.NEXT_PUBLIC_API_URL || "/api";

  // Fetch Inventory Items
  useEffect(() => {
    const fetchItems = async () => {
      const token = localStorage.getItem("token");
      if (!token) return;
      try {
        const res = await fetch(`${API_URL}/items`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          setInventoryItems(data);
        }
      } catch (e) {
        console.error("Failed to fetch inventory items:", e);
      }
    };
    fetchItems();
  }, [API_URL]);

  // Fetch UQCs
  useEffect(() => {
    const fetchUQCs = async () => {
      const token = localStorage.getItem("token");
      if (!token) return;
      try {
        const res = await fetch(`${API_URL}/master/uqc`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          setAllUQCs(data.map((u: any) => u.code));
        }
      } catch (e) {
        console.error("Failed to fetch UQCs:", e);
      }
    };
    fetchUQCs();
  }, [API_URL]);

  // Calculations
  const subtotal = items.reduce(
    (acc, item) => acc + Number(item.qty) * Number(item.price),
    0,
  );
  const taxTotal = items.reduce((acc, item) => acc + Number(item.taxAmount), 0);
  const totalAmount = subtotal + taxTotal;
  const roundedTotal = Math.round(totalAmount);
  const rounding = roundedTotal - totalAmount;
  const manualItemsCount = items.filter(
    (item) => !item.itemId || item.itemId === "MANUAL",
  ).length;

  // GST Breakdown
  const isInterState = useMemo(() => {
    if (!supplier || !shopDetails.stateCode) return false;
    const supplierStateCode = supplier.stateCode || (supplier.gstin ? supplier.gstin.substring(0, 2) : null);
    if (!supplierStateCode) return false;

    // Remove any leading/trailing spaces and ensure same type for comparison
    const sCode = String(supplierStateCode).trim();
    const bCode = String(shopDetails.stateCode).trim();
    return sCode !== bCode;
  }, [supplier, shopDetails.stateCode]);

  const cgst = isInterState ? 0 : taxTotal / 2;
  const sgst = isInterState ? 0 : taxTotal / 2;
  const igst = isInterState ? taxTotal : 0;

  const addItem = () => {
    setItems([
      ...items,
      {
        id: Date.now(),
        itemId: "",
        description: "",
        sourceLabel: "",
        sku: "",
        discountType: "PERCENT",
        discountValue: 0,
        hsn: "",
        qty: 1,
        price: 0,
        gst: defaultGstRate,
        taxAmount: 0,
        total: 0,
        unit: "PCS",
        isNewItem: false,
      },
    ]);
  };

  const updateItem = (id: number, field: string, value: any) => {
    setItems((prevItems) =>
      prevItems.map((item) => {
        if (item.id === id) {
          const normalizedValue = field === "qty" ? roundQty(value) : value;
          const updated = { ...item, [field]: normalizedValue };
          if (field === "qty" || field === "price" || field === "gst") {
            const qRaw =
              field === "qty" ? Number(normalizedValue) : Number(item.qty);
            const pRaw = field === "price" ? Number(value) : Number(item.price);
            const gRaw = field === "gst" ? Number(value) : Number(item.gst);
            const q = Number.isFinite(qRaw) ? qRaw : 0;
            const p = Number.isFinite(pRaw) ? pRaw : 0;
            const g = Number.isFinite(gRaw) ? gRaw : 0;
            if (shopDetails.gstMode === "inclusive") {
              const baseLineTotal = (q * p) / (1 + g / 100);
              updated.taxAmount = q * p - baseLineTotal;
              updated.total = q * p;
            } else {
              updated.taxAmount = (q * p * g) / 100;
              updated.total = q * p + updated.taxAmount;
            }
          }
          return updated;
        }
        return item;
      }),
    );
  };

  const updateItemFields = (id: number, fields: Partial<(typeof items)[0]>) => {
    setItems((prevItems) =>
      prevItems.map((item) => {
        if (item.id === id) {
          const normalizedFields = { ...fields } as Partial<(typeof items)[0]>;
          if (Object.prototype.hasOwnProperty.call(normalizedFields, "qty")) {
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

          if (shopDetails.gstMode === "inclusive") {
            const baseLineTotal = (q * p) / (1 + g / 100);
            updated.taxAmount = q * p - baseLineTotal;
            updated.total = q * p;
          } else {
            updated.taxAmount = (q * p * g) / 100;
            updated.total = q * p + updated.taxAmount;
          }
          return updated;
        }
        return item;
      }),
    );
  };

  const removeItem = (id: number) => {
    setItems(items.filter((i) => i.id !== id));
    setQtyDrafts((prev) => {
      const next = { ...prev };
      delete next[String(id)];
      return next;
    });
    setPriceDrafts((prev) => {
      const next = { ...prev };
      delete next[String(id)];
      return next;
    });
  };

  const handleQtyChange = (id: number, rawValue: string) => {
    const key = String(id);
    const sanitized = rawValue.replace(/[^0-9.]/g, "");

    setQtyDrafts((prev) => ({ ...prev, [key]: sanitized }));

    if (!sanitized || sanitized.endsWith(".")) return;

    const val = Number(sanitized);
    if (!Number.isNaN(val)) {
      updateItem(id, "qty", val);
    }
  };

  const handleQtyBlur = (id: number) => {
    const key = String(id);
    const draft = qtyDrafts[key];
    if (draft === undefined) return;

    const finalized = draft.endsWith(".") ? draft.slice(0, -1) : draft;
    const val = Number(finalized) || 0;

    updateItem(id, "qty", val);
    setQtyDrafts((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handlePriceChange = (id: number, rawValue: string) => {
    const key = String(id);
    const sanitized = rawValue.replace(/[^0-9.]/g, "");

    setPriceDrafts((prev) => ({ ...prev, [key]: sanitized }));

    if (!sanitized || sanitized.endsWith(".")) return;

    const val = Number(sanitized);
    if (!Number.isNaN(val)) {
      updateItem(id, "price", val);
    }
  };

  const handlePriceBlur = (id: number) => {
    const key = String(id);
    const draft = priceDrafts[key];
    if (draft === undefined) return;

    const finalized = draft.endsWith(".") ? draft.slice(0, -1) : draft;
    const val = Number(finalized) || 0;

    updateItem(id, "price", val);
    setPriceDrafts((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleImportDocClick = () => {
    fileInputRef.current?.click();
  };

  const uploadFileToBackend = async (file: File): Promise<string | null> => {
    const formData = new FormData();
    formData.append("file", file);
    const token = localStorage.getItem("token");
    try {
      const res = await fetch(`${API_URL}/purchases/upload-invoice`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });
      if (res.ok) {
        const data = await res.json();
        return data.attachmentUrl;
      }
      return null;
    } catch (e) {
      console.error("Upload failed", e);
      return null;
    }
  };

  const handleImportDocFile = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;
    const isAccepted =
      selectedFile.type === "application/pdf" ||
      selectedFile.name.toLowerCase().endsWith(".pdf") ||
      selectedFile.type.startsWith("image/");
    if (!isAccepted) {
      alert("Upload a PDF or invoice image (JPG, PNG, TIFF, BMP, WEBP).");
      e.target.value = "";
      return;
    }
    setAttachment(selectedFile);
    e.target.value = "";

    if (isUploadOnly) {
      setIsExtractingInvoice(true); // Show loading during upload
      const url = await uploadFileToBackend(selectedFile);
      setIsExtractingInvoice(false);
      if (url) {
        setStandaloneAttachmentUrl(url);
        alert("File uploaded successfully.");
      } else {
        alert("File upload failed.");
      }
    } else {
      await handleExtractInvoice(selectedFile);
    }
  };

  const openAddSupplierInline = (prefill?: {
    name?: string;
    gstin?: string;
  }) => {
    const parsedName = parseSupplierFromText(prefill?.name || "");
    const parsedGstin = parseGstinFromText(prefill?.gstin || "");
    setNewSupplierName(parsedName || "");
    setNewSupplierGstin(parsedGstin || "");
    setNewSupplierPhone("");
    setNewSupplierEmail("");
    setNewSupplierAddress("");
    setShowAddSupplierModal(true);
  };

  const handleCreateSupplierInline = async () => {
    const name = String(newSupplierName || "").trim();
    const gstin = parseGstinFromText(newSupplierGstin || "");
    const phone = String(newSupplierPhone || "").trim();
    const email = String(newSupplierEmail || "")
      .trim()
      .toLowerCase();
    const address = String(newSupplierAddress || "").trim();

    if (!name) {
      alert("Supplier name is required.");
      return;
    }
    if (!phone) {
      alert("Phone number is required.");
      return;
    }
    if (!/^\d{10}$/.test(phone)) {
      alert("Phone number must be exactly 10 digits.");
      return;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      alert("Invalid email address.");
      return;
    }
    const gstRegex = /^\d{2}[A-Z]{5}\d{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
    if (
      String(newSupplierGstin || "").trim() &&
      !gstRegex.test(
        String(newSupplierGstin || "")
          .trim()
          .toUpperCase(),
      )
    ) {
      alert("Invalid GSTIN format. Example: 22AAAAA0000A1Z5");
      return;
    }

    const duplicateByGstin = gstin
      ? suppliers.find(
          (s) => normalizeLookup(s.gstin || "") === normalizeLookup(gstin),
        )
      : null;
    if (duplicateByGstin) {
      setSupplier(duplicateByGstin);
      if (duplicateByGstin.gstin)
        setSupplierGstinInput(String(duplicateByGstin.gstin));
      setShowAddSupplierModal(false);
      alert(
        `Supplier with GSTIN ${gstin} already exists: ${duplicateByGstin.name}. Selected it for this purchase.`,
      );
      return;
    }

    const duplicateByName = suppliers.find(
      (s) => normalizeLookup(s.name || "") === normalizeLookup(name),
    );
    if (duplicateByName) {
      setSupplier(duplicateByName);
      if (duplicateByName.gstin)
        setSupplierGstinInput(String(duplicateByName.gstin));
      setShowAddSupplierModal(false);
      alert(
        `Supplier "${duplicateByName.name}" already exists. Selected it for this purchase.`,
      );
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
      alert("Supplier added. Selected in purchase form.");
    } catch (error) {
      console.error(error);
      alert("Failed to add supplier. Please try again.");
    } finally {
      setIsSavingSupplier(false);
    }
  };

  const normalizeLookup = (value: unknown) =>
    String(value ?? "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");

  const nameSimilarityScore = (a: string, b: string): number => {
    const aNorm = normalizeLookup(a);
    const bNorm = normalizeLookup(b);
    if (!aNorm || !bNorm) return 0;
    if (aNorm === bNorm) return 1;
    if (aNorm.includes(bNorm) || bNorm.includes(aNorm)) return 0.9;
    const tokenize = (v: string) => String(v || "").toLowerCase().split(/[^a-z0-9]+/g).map(t => t.trim()).filter(t => t.length >= 3);
    const setA = new Set(tokenize(a));
    const setB = new Set(tokenize(b));
    if (setA.size === 0 || setB.size === 0) return 0;
    let intersection = 0;
    setA.forEach(token => { if (setB.has(token)) intersection += 1; });
    const union = new Set([...Array.from(setA), ...Array.from(setB)]).size;
    return union > 0 ? intersection / union : 0;
  };

  const resolveInventoryItemIdForSave = (line: any, currentInventory?: any[]): string | null => {
    const invList = currentInventory || inventoryItems;
    const existingItemId = String(line?.itemId || "").trim();
    if (existingItemId && existingItemId !== "MANUAL") return existingItemId;
    const rawName = String(line?.description || line?.name || "").trim();
    const rawHsn = String(line?.hsn || line?.hsnCode || "").trim();
    const normalizedName = normalizeLookup(rawName);
    const normalizedHsn = normalizeLookup(rawHsn);
    if (normalizedName) {
      const byName = invList.find((inv: any) => normalizeLookup(inv.name || "") === normalizedName);
      if (byName?.id) return String(byName.id);
    }
    if (normalizedHsn) {
      const byHsn = invList.filter((inv: any) => normalizeLookup(inv.hsnCode || inv.hsn || "") === normalizedHsn);
      if (byHsn.length === 1 && byHsn[0]?.id) return String(byHsn[0].id);
    }
    const scored = invList
      .map((inv: any) => ({ inv, score: nameSimilarityScore(rawName, String(inv.name || "")) + (normalizedHsn && normalizeLookup(inv.hsnCode || inv.hsn || "") === normalizedHsn ? 0.18 : 0) }))
      .sort((a: any, b: any) => b.score - a.score);
    const best = scored[0];
    if (best?.inv?.id && best.score >= 0.92) return String(best.inv.id);
    return null;
  };

  const findBestInventoryMatch = (description: string, hsn?: string) => {
    const normDesc = normalizeLookup(description);
    const normHsn = normalizeLookup(hsn || "");

    // 1. Try Exact match by name
    const exactMatch = inventoryItems.find(
      (inv) => normalizeLookup(inv.name) === normDesc,
    );
    if (exactMatch) return { itemId: String(exactMatch.id), isFuzzy: false };

    // 2. Try HSN match
    if (normHsn) {
      const hsnMatch = inventoryItems.find(
        (inv) => normalizeLookup(inv.hsnCode || inv.hsn || "") === normHsn,
      );
      if (hsnMatch) return { itemId: String(hsnMatch.id), isFuzzy: true };
    }

    // 3. Try Fuzzy Match (Similarity score >= 0.85)
    const scored = inventoryItems
      .map((inv) => ({
        inv,
        score: nameSimilarityScore(description, inv.name || ""),
      }))
      .filter((s) => s.score >= 0.85)
      .sort((a, b) => b.score - a.score);

    if (scored.length > 0) return { itemId: String(scored[0].inv.id), isFuzzy: true };

    return null;
  };

  const handleExtractInvoice = async (selectedFile?: File | null) => {
    const fileToProcess = selectedFile || attachment;
    if (!fileToProcess) {
      alert("Please upload an invoice document first.");
      return;
    }
    setIsExtractingInvoice(true);
    setExtractedInvoiceData(null);
    try {
      // Run Gemini extraction and backend upload in parallel
      const [data, backendUrl] = await Promise.all([
        extractInvoiceData(fileToProcess),
        uploadFileToBackend(fileToProcess)
      ]);
      
      if (backendUrl) setStandaloneAttachmentUrl(backendUrl);
      setExtractedInvoiceData(data);
    } catch (error) {
      alert(error instanceof Error ? error.message : "Invoice extraction failed. Check your Gemini API key in .env.local");
    } finally {
      setIsExtractingInvoice(false);
    }
  };

  const applyExtractedInvoice = async () => {
    const draft = editableDraft;
    if (!draft) return;

    try {
      setIsExtractingInvoice(true);

      // 1. Identify and create new items if any
      const newItemsToCreate = draft.lineItems
        .filter((item) => item.isNewItem)
        .filter((item) => {
          // Double check duplication before creating
          const exists = inventoryItems.some(inv => 
            normalizeLookup(inv.name) === normalizeLookup(item.description)
          );
          return !exists;
        })
        .map((item: any) => ({
          name: item.description,
          hsnCode: item.hsnCode,
          price: item.unitPrice,
          taxRate: item.taxPercentage || 0,
          unit: item.unit || "PCS",
        }));

      let createdItems: any[] = [];
      if (newItemsToCreate.length > 0) {
        const token = localStorage.getItem("token");
        const res = await fetch(`${API_URL}/items/bulk`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(newItemsToCreate),
        });
        if (res.ok) {
          const raw = await res.json();
          createdItems = Array.isArray(raw) ? raw : [];
          setInventoryItems((prev) => [...prev, ...createdItems]);
        } else {
          const err = await res.json().catch(() => ({}));
          throw new Error("Failed to create new items: " + (err.message || res.statusText));
        }
      }

      // 2. Map line items to the form structure
      const nextItems = draft.lineItems.map((line: any, index: number) => {
        let itemId = line.matchedItemId;
        let sku = "";
        let unit = line.unit || "PCS";
        let description = line.description || "";

        if (line.isNewItem) {
          // Find in createdItems first
          let match = createdItems.find((c) => normalizeLookup(c.name) === normalizeLookup(line.description));
          
          // If not found in created (maybe skipped as duplicate), find in existing inventory
          if (!match) {
            match = inventoryItems.find((inv) => normalizeLookup(inv.name) === normalizeLookup(line.description));
          }

          if (match) {
            itemId = String(match.id);
            sku = match.sku || "";
            unit = match.unit || unit;
            description = match.name; // Use actual inventory name
          } else {
            itemId = "MANUAL";
          }
        } else if (itemId && itemId !== "MANUAL") {
          const inventoryItem = inventoryItems.find(inv => String(inv.id) === itemId);
          if (inventoryItem) {
            sku = inventoryItem.sku || "";
            unit = inventoryItem.unit || unit;
            description = inventoryItem.name; // Use actual inventory name
          }
        }

        const qty = roundQty(line.quantity || 1);
        const unitPrice = Number(line.unitPrice) || 0;
        const gst = Number(line.taxPercentage) || 0;
        
        let taxAmount: number, total: number;
        if (shopDetails.gstMode === "inclusive") {
          const baseNoTax = (qty * unitPrice) / (1 + gst / 100);
          taxAmount = qty * unitPrice - baseNoTax;
          total = qty * unitPrice;
        } else {
          taxAmount = (qty * unitPrice * gst) / 100;
          total = qty * unitPrice + taxAmount;
        }

        return {
          id: Date.now() + index,
          itemId: itemId || "MANUAL",
          description: description,
          sourceLabel: line.description || "",
          hsn: line.hsnCode || "",
          qty,
          price: Number(unitPrice.toFixed(2)),
          gst: Number(gst.toFixed(2)),
          taxAmount: Number(taxAmount.toFixed(2)),
          total: Number(total.toFixed(2)),
          unit: unit,
          isNewItem: false,
          discountType: "PERCENT",
          discountValue: 0,
          sku: sku,
        };
      });

      // 3. Update main form state
      setItems(nextItems);
      if (draft.invoiceNumber) setInvoiceNo(draft.invoiceNumber);
      if (draft.invoiceDate) {
        const parsedDate = new Date(draft.invoiceDate);
        if (!isNaN(parsedDate.getTime())) setDate(parsedDate.toISOString().split("T")[0]);
      }
      if (draft.dueDate) {
        const parsedDueDate = new Date(draft.dueDate);
        if (!isNaN(parsedDueDate.getTime())) setDueDate(parsedDueDate.toISOString().split("T")[0]);
      }
      if (draft.supplierGstin) setSupplierGstinInput(draft.supplierGstin);

      // Match supplier if found
      const existingSupplier = suppliers.find(
        (s: any) => s.name?.toLowerCase() === draft.vendorName?.toLowerCase() || (s.gstin && draft.supplierGstin && s.gstin.toLowerCase() === draft.supplierGstin.toLowerCase())
      );
      if (existingSupplier) {
        setSupplier(existingSupplier);
      }

      setExtractedInvoiceData(null);
      setEditableDraft(null);
      alert("Invoice data applied to form successfully.");
    } catch (error) {
      console.error(error);
      alert(error instanceof Error ? error.message : "Failed to apply invoice data.");
    } finally {
      setIsExtractingInvoice(false);
    }
  };

  const updateDraftLineItem = (index: number, field: string, value: any) => {
    setEditableDraft((prev) => {
      if (!prev) return prev;
      const newItems = prev.lineItems.map((item, i) => {
        if (i !== index) return item;
        const updated = { ...item, [field]: value };
        
        // Logical overrides for matching
        if (field === "matchedItemId" && value) {
          updated.isNewItem = false;
        }
        if (field === "isNewItem" && value === true) {
          updated.matchedItemId = undefined;
        }

        // Recalculate lineTotal
        const qty = Number(field === 'quantity' ? value : updated.quantity) || 0;
        const unitPrice = Number(field === 'unitPrice' ? value : updated.unitPrice) || 0;
        const tax = Number(field === 'taxPercentage' ? value : updated.taxPercentage) || 0;
        updated.lineTotal = Number((qty * unitPrice * (1 + tax / 100)).toFixed(2));
        return updated;
      });
      const newTotal = newItems.reduce((s, it) => s + (it.lineTotal || 0), 0);
      return { ...prev, lineItems: newItems, totalAmount: Number(newTotal.toFixed(2)) };
    });
  };

  const addDraftSupplierAsNew = async () => {
    if (!editableDraft?.vendorName?.trim()) {
      alert("No supplier name in extracted data.");
      return;
    }
    const name = editableDraft.vendorName.trim();
    const gstin = editableDraft.supplierGstin?.trim() || null;
    const token = localStorage.getItem("token");
    if (!token) { alert("Please login again."); return; }
    try {
      await addSupplier({ name, gstin } as any);
      await refreshSuppliers();
      setPendingSupplierSelectKey({
        nameKey: normalizeLookup(name),
        gstinKey: normalizeLookup(gstin || ""),
      });
      alert(`Supplier "${name}" added! It will be selected when you apply the invoice.`);
    } catch {
      alert("Failed to add supplier. Please add manually via Contacts > Suppliers.");
    }
  };
    const handleSave = async (isPost: boolean) => {
    if (!supplier || !invoiceNo) {
      alert("Please select a supplier and enter invoice number");
      return;
    }

    if (items.length === 0) {
      alert("Please add at least one line item.");
      return;
    }

    const invalidItems = items.filter((i) => !i.description?.trim());
    if (invalidItems.length > 0) {
      alert("Please ensure all line items have a valid Item Description/Name.");
      return;
    }

    const invalidQty = items.filter((i) => Number(i.qty) <= 0);
    if (invalidQty.length > 0) {
      alert("Please ensure all line items have a quantity greater than 0.");
      return;
    }

    const parsedInvoiceSupplierGstin = parseGstinFromText(
      supplierGstinInput || "",
    );
    if (parsedInvoiceSupplierGstin) {
      const duplicateGstinSupplier = suppliers.find(
        (s) =>
          normalizeLookup(s.gstin || "") ===
            normalizeLookup(parsedInvoiceSupplierGstin) &&
          String(s.id) !== String(supplier.id),
      );
      if (duplicateGstinSupplier) {
        alert(
          `GSTIN ${parsedInvoiceSupplierGstin} already exists under supplier "${duplicateGstinSupplier.name}". Please select that supplier or correct GSTIN.`,
        );
        return;
      }
    }
    // Relaxed validation: Only enforce if isPost is true AND we're not in a "Manual Entry" state
    // For now, let's just make it optional if the user has filled in items manually.
    if (requiresPdfAttachment && isPost) {
      if (!attachment && items.length === 0) {
        alert("Import supplier invoice document or add items manually before posting.");
        return;
      }
      if (attachment) {
        const isAcceptedDoc =
          attachment.type === "application/pdf" ||
          attachment.name.toLowerCase().endsWith(".pdf") ||
          attachment.type.startsWith("image/");
        if (!isAcceptedDoc) {
          alert("Only PDF or invoice image upload is allowed.");
          return;
        }
      }
    }

    setIsSubmitting(true);

    try {
      const isEditing = Boolean(initialData?.id);
      let finalStatus: "PAID" | "PARTIAL" | "UNPAID" | "DRAFT" = isPost
        ? (paymentStatus === "DRAFT" ? "UNPAID" : paymentStatus)
        : "DRAFT";
      let finalPaidAmount = 0;

      if (finalStatus === "PAID") {
        finalPaidAmount = roundedTotal;
      } else if (finalStatus === "PARTIAL") {
        finalPaidAmount = Math.max(
          0,
          Math.min(Number(paidAmount) || 0, roundedTotal),
        );
        if (roundedTotal > 0 && finalPaidAmount >= roundedTotal) {
          finalStatus = "PAID";
          finalPaidAmount = roundedTotal;
        }
      }

      // 1. Handle Bulk Creation for Manual Items marked as "Add to Inventory"
      const manualItemsToCreate = items
        .filter(i => i.itemId === 'MANUAL' && i.isNewItem && i.description?.trim())
        .filter(i => {
          // Duplication Check
          const exists = inventoryItems.some(inv => 
            normalizeLookup(inv.name) === normalizeLookup(i.description)
          );
          return !exists;
        })
        .map(i => ({
          name: i.description,
          hsnCode: i.hsn,
          price: Number(i.price) || 0,
          taxRate: Number(i.gst) || 0,
          unit: i.unit || "PCS"
        }));

      let newlyCreatedItems: any[] = [];
      
      if (manualItemsToCreate.length > 0) {
        const token = localStorage.getItem("token");
        const res = await fetch(`${API_URL}/items/bulk`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(manualItemsToCreate),
        });

        if (res.ok) {
          const raw = await res.json();
          newlyCreatedItems = Array.isArray(raw) ? raw : [];
          // Update inventory items state to reflect newly created items
          setInventoryItems(prev => [...prev, ...newlyCreatedItems]);
        } else {
          const err = await res.json().catch(() => ({}));
          throw new Error("Failed to create new items: " + (err.message || res.statusText));
        }
      }

      const payloadItems = items.map((i) => {
        let resolvedItemId = resolveInventoryItemIdForSave(i, [...inventoryItems, ...newlyCreatedItems]);
        
        // If it was a newly created manual item, find its new ID
        if (i.itemId === 'MANUAL' && i.isNewItem) {
          const match = newlyCreatedItems.find(c => c.name === i.description);
          if (match) resolvedItemId = String(match.id);
        }

        const unit = i.unit || "PCS";

        let baseUnitPrice = Number(i.price);
        const disc =
          i.discountType === "PERCENT"
            ? (baseUnitPrice * (Number(i.discountValue) || 0)) / 100
            : (Number(i.discountValue) || 0) / (Number(i.qty) || 1);
        baseUnitPrice = baseUnitPrice - disc;
        if (shopDetails.gstMode === "inclusive") {
          baseUnitPrice = baseUnitPrice / (1 + (Number(i.gst) || 0) / 100);
        }

        return {
          itemId: resolvedItemId || "MANUAL",
          name: i.description,
          sourceLabel: i.sourceLabel || i.description,
          hsnCode: i.hsn,
          qty: roundQty(i.qty),
          unitPrice: baseUnitPrice,
          unit: unit,
          taxRate: Number(i.gst),
          taxAmount: Number(i.taxAmount),
          total: Number(i.total),
        };
      });
      const linkedInventoryLines = payloadItems.filter(
        (line) => line.itemId !== "MANUAL",
      ).length;
      if (payloadItems.length > 0 && linkedInventoryLines === 0) {
        const proceed = window.confirm(
          "No item is linked to inventory. Purchase will be saved, but stock will not increase. Continue?",
        );
        if (!proceed) return;
      }

      const payload = {
        invoiceNo,
        supplierId: supplier.id,
        supplierName: supplier.name,
        supplierGstin:
          parsedInvoiceSupplierGstin ||
          parseGstinFromText(supplier?.gstin || "") ||
          String(supplierGstinInput || supplier?.gstin || "")
            .trim()
            .toUpperCase(),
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
        paymentMode: finalStatus !== "UNPAID" ? paymentMode : null,
        paymentRef: finalStatus !== "UNPAID" ? paymentRef : null,
        attachmentUrl:
          standaloneAttachmentUrl ||
          initialData?.attachmentUrl ||
          undefined,
      };

      const success = await onSubmit(payload);

      if (success) {
        try {
          // Auto-add any new unknown units to the shop's activeUnits array
          const newUnits = items
            .map((i) => i.unit?.toUpperCase().trim())
            .filter((u) => !!u)
            .filter((u) => !shopDetails.activeUnits?.includes(u as string));
          
          if (newUnits.length > 0 && updateShopDetails) {
            const uniqueNewUnits = Array.from(new Set(newUnits));
            await updateShopDetails({
              activeUnits: [...(shopDetails.activeUnits || []), ...uniqueNewUnits] as string[],
            });
          }
        } catch (err) {
          console.error("Failed to auto-update active units settings:", err);
        }

        alert(`Saved Successfully!`);
        router.push(backPath);
      } else {
        alert("Failed to save invoice. Please try again.");
      }
    } catch (error) {
      console.error(error);
      alert("An error occurred while saving.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const lineItemGridTemplate =
    "minmax(300px, 1fr) 110px 80px 100px 140px 90px 150px 50px";

  return (
    <div className="flex flex-col h-[calc(100vh-64px)] w-full bg-[var(--dashboard-page-bg)] overflow-hidden -mt-6 -mx-8">
      {/* ── top bar ─────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--card-border)] bg-white shrink-0 shadow-sm z-10 print:hidden">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => router.back()}
            className="p-2 rounded-full hover:bg-[var(--bg-secondary)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
          >
            <ArrowLeft size={20} />
          </button>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-widest bg-[var(--primary)]/10 text-[var(--primary)]">
                New Document
              </span>
              <span className="text-xs text-[var(--text-muted)] font-mono">
                {date}
              </span>
            </div>
            <h1 className="text-xl font-black text-[var(--text-primary)] leading-tight">
              {title}
            </h1>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.push(backPath)}
            className="hidden sm:flex items-center gap-2 h-10 px-5 rounded-xl border border-[var(--card-border)] bg-white text-sm font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] hover:border-[var(--text-muted)] transition-all"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => handleSave(false)}
            disabled={isSubmitting}
            className="hidden sm:flex items-center gap-2 h-10 px-5 rounded-xl border border-[var(--card-border)] bg-white text-sm font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] hover:border-[var(--text-muted)] transition-all disabled:opacity-50"
          >
            <Save size={16} /> {isSubmitting ? "Saving..." : "Save Draft"}
          </button>
          <button
            type="button"
            onClick={() => handleSave(true)}
            disabled={isSubmitting}
            className="flex items-center gap-2 h-10 px-6 rounded-xl bg-gradient-to-r from-[var(--primary)] to-teal-600 text-white text-sm font-black hover:shadow-lg hover:shadow-[var(--primary)]/20 hover:-translate-y-0.5 transition-all disabled:opacity-60"
          >
            <Send size={16} /> {isSubmitting ? "Posting..." : "Post Invoice"}
          </button>
        </div>
      </div>

      {editableDraft && (
        <PortalModal isOpen={!!editableDraft} onClose={() => { setExtractedInvoiceData(null); setEditableDraft(null); }} title="📋 Review Extracted Invoice — Edit Before Applying" size="full">
          <div style={{ padding: "20px", maxHeight: "80vh", overflowY: "auto" }}>
            {/* Header info row */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "12px", marginBottom: "16px" }}>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] block mb-1.5">Invoice No</label>
                <input
                  type="text"
                  value={editableDraft.invoiceNumber || ""}
                  onChange={e => setEditableDraft(prev => prev ? { ...prev, invoiceNumber: e.target.value } : prev)}
                  className="w-full h-[42px] rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] px-3 font-mono font-bold uppercase outline-none focus:ring-4 focus:ring-[var(--primary)]/10 focus:border-[var(--primary)] text-sm shadow-sm transition-all"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] block mb-1.5">Invoice Date</label>
                <input
                  type="date"
                  value={editableDraft.invoiceDate || ""}
                  onChange={e => setEditableDraft(prev => prev ? { ...prev, invoiceDate: e.target.value } : prev)}
                  className="w-full h-[42px] rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] px-3 font-bold outline-none focus:ring-4 focus:ring-[var(--primary)]/10 focus:border-[var(--primary)] text-sm shadow-sm transition-all"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] block mb-1.5">Due Date</label>
                <input
                  type="date"
                  value={editableDraft.dueDate || ""}
                  onChange={e => setEditableDraft(prev => prev ? { ...prev, dueDate: e.target.value } : prev)}
                  className="w-full h-[42px] rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] px-3 font-bold outline-none focus:ring-4 focus:ring-[var(--primary)]/10 focus:border-[var(--primary)] text-sm shadow-sm transition-all"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] block mb-1.5">Total Amount</label>
                <input
                  type="number"
                  value={editableDraft.totalAmount || 0}
                  readOnly
                  className="w-full h-[42px] rounded-xl border border-[var(--card-border)] bg-[var(--bg-secondary)] px-3 font-black text-right outline-none text-sm shadow-sm"
                />
              </div>
            </div>

            {/* Supplier row */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr auto", gap: "12px", alignItems: "flex-end", marginBottom: "16px", padding: "12px", background: "var(--bg-secondary)", borderRadius: "10px" }}>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] block mb-1.5">Supplier Name</label>
                <input
                  type="text"
                  value={editableDraft.vendorName || ""}
                  onChange={e => setEditableDraft(prev => prev ? { ...prev, vendorName: e.target.value } : prev)}
                  className="w-full h-[42px] rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] px-3 font-bold outline-none focus:ring-4 focus:ring-[var(--primary)]/10 focus:border-[var(--primary)] text-sm shadow-sm transition-all"
                />
                {editableDraft.vendorName && !suppliers.find((s: any) => s.name?.toLowerCase() === editableDraft.vendorName?.toLowerCase()) && (
                  <p style={{ fontSize: "11px", color: "#f59e0b", marginTop: "4px", fontWeight: 600 }}>⚠ Supplier not found in your list</p>
                )}
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] block mb-1.5">Supplier GSTIN</label>
                <input
                  type="text"
                  value={editableDraft.supplierGstin || ""}
                  onChange={e => setEditableDraft(prev => prev ? { ...prev, supplierGstin: e.target.value.toUpperCase() } : prev)}
                  className="w-full h-[42px] rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] px-3 font-mono font-bold uppercase tracking-wider outline-none focus:ring-4 focus:ring-[var(--primary)]/10 focus:border-[var(--primary)] text-sm shadow-sm transition-all"
                />
              </div>
              <div>
                {editableDraft.vendorName && !suppliers.find((s: any) => s.name?.toLowerCase() === editableDraft.vendorName?.toLowerCase()) && (
                  <button
                    onClick={addDraftSupplierAsNew}
                    className="h-[42px] px-4 bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs rounded-xl shadow-sm transition-colors whitespace-nowrap"
                  >
                    + Add as New Supplier
                  </button>
                )}
              </div>
            </div>

            {/* Line items section */}
            <h3 className="text-xs font-black uppercase tracking-[0.12em] text-[var(--text-primary)] mb-3">Line Items (all fields editable)</h3>
            
            <div className="flex flex-col border border-[var(--card-border)] rounded-xl overflow-hidden bg-white">
              {/* Header */}
              <div 
                className="grid gap-4 bg-[var(--bg-secondary)] px-4 py-3 border-b border-[var(--card-border)] text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]"
                style={{ gridTemplateColumns: "1.5fr 1.5fr 0.8fr 1fr 1fr 0.8fr 1fr" }}
              >
                <span>extracted Description</span>
                <span>Inventory Selection</span>
                <span className="text-center">HSN</span>
                <span className="text-center">Qty / Unit</span>
                <span className="text-right">Rate(₹)</span>
                <span className="text-center">GST%</span>
                <span className="text-right">Total(₹)</span>
              </div>

              {/* Rows */}
              <div className="divide-y divide-[var(--card-border)]">
                {editableDraft.lineItems.map((item, idx) => (
                  <div 
                    key={idx} 
                    className="grid gap-4 px-4 py-3 items-center hover:bg-slate-50/50 transition-colors"
                    style={{ gridTemplateColumns: "1.5fr 1.5fr 0.8fr 1fr 1fr 0.8fr 1fr" }}
                  >
                    {/* Description */}
                    <input 
                      type="text" 
                      value={item.description || ""} 
                      onChange={e => updateDraftLineItem(idx, "description", e.target.value)}
                      className="w-full h-8 px-2.5 rounded-lg border border-[var(--card-border)] bg-[var(--card-bg)] text-[12.5px] font-medium outline-none focus:ring-4 focus:ring-[var(--primary)]/10 focus:border-[var(--primary)] transition-all" 
                    />

                    {/* Inventory Match Area */}
                    <div className="flex items-center gap-2">
                      <div className="flex-1">
                        {!item.isNewItem ? (
                          <div className="rounded-lg overflow-hidden border border-[var(--card-border)] h-8">
                            <Combobox
                              options={inventoryItems.map((p) => ({
                                value: String(p.id),
                                label: p.name,
                                searchTexts: [p.sku || (p as any).itemCode, p.hsnCode || (p as any).hsn],
                              }))}
                              value={item.matchedItemId || ""}
                              onChange={(val) => updateDraftLineItem(idx, "matchedItemId", val)}
                              placeholder="Search..."
                            />
                          </div>
                        ) : (
                          <div className="h-8 flex items-center px-3 bg-amber-50 border border-amber-100 rounded-lg text-amber-700 font-bold text-[10px] uppercase tracking-[0.12em] whitespace-nowrap">
                            New Item
                          </div>
                        )}
                      </div>
                      {/* Side Toggle */}
                      <div className="flex flex-col gap-1.5 border-l border-slate-100 pl-2">
                         <label className="flex items-center gap-1.5 cursor-pointer group">
                           <input type="radio" checked={!item.isNewItem} onChange={() => updateDraftLineItem(idx, "isNewItem", false)} className="w-3 h-3" />
                           <span className={`text-[8px] font-black uppercase ${!item.isNewItem ? "text-[var(--primary)]" : "text-slate-400"}`}>Link</span>
                         </label>
                         <label className="flex items-center gap-1.5 cursor-pointer group">
                           <input type="radio" checked={!!item.isNewItem} onChange={() => updateDraftLineItem(idx, "isNewItem", true)} className="w-3 h-3" />
                           <span className={`text-[8px] font-black uppercase ${item.isNewItem ? "text-orange-600" : "text-slate-400"}`}>New</span>
                         </label>
                      </div>
                    </div>

                    {/* HSN */}
                    <input 
                      type="text" 
                      value={item.hsnCode || ""} 
                      onChange={e => updateDraftLineItem(idx, "hsnCode", e.target.value)}
                      className="w-full h-8 px-2.5 text-center font-mono text-[12.5px] rounded-lg border border-[var(--card-border)] bg-[var(--card-bg)] outline-none focus:ring-4 focus:ring-[var(--primary)]/10 focus:border-[var(--primary)]" 
                    />

                    {/* Qty/UQC */}
                    <div className="flex items-center gap-1 h-8">
                      <input 
                        type="number" 
                        value={item.quantity ?? ""} 
                        onChange={e => updateDraftLineItem(idx, "quantity", parseFloat(e.target.value) || 0)}
                        className="w-1/2 h-full text-right font-bold text-[12.5px] rounded-lg border border-[var(--card-border)] bg-[var(--card-bg)] px-2 outline-none focus:ring-4 focus:ring-[var(--primary)]/10 focus:border-[var(--primary)]" 
                      />
                      <select
                        value={item.unit || shopDetails.defaultUnit || "PCS"}
                        onChange={e => updateDraftLineItem(idx, "unit", e.target.value)}
                        className="w-1/2 h-full text-center font-bold text-[11px] rounded-lg border border-[var(--card-border)] bg-[var(--bg-secondary)] outline-none"
                      >
                        {(shopDetails.activeUnits?.length ? shopDetails.activeUnits : ["PCS", "NOS", "KGS", "GMS", "LTR", "MTR"]).map((u) => (
                          <option key={u} value={u}>{u}</option>
                        ))}
                      </select>
                    </div>

                    {/* Rate */}
                    <div className="relative h-8">
                      <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] font-black text-[9px]">₹</span>
                      <input 
                        type="number" 
                        value={item.unitPrice ?? ""} 
                        onChange={e => updateDraftLineItem(idx, "unitPrice", parseFloat(e.target.value) || 0)}
                        className="w-full h-full pl-5 pr-2 text-right font-bold text-sm rounded-lg border border-[var(--card-border)] bg-white outline-none" 
                      />
                    </div>

                    {/* GST */}
                    <select
                      value={item.taxPercentage || 0}
                      onChange={(e) => updateDraftLineItem(idx, "taxPercentage", Number(e.target.value))}
                      className="w-full h-[42px] text-center font-bold text-sm rounded-lg border border-[var(--card-border)] bg-gray-50/50 outline-none focus:bg-white"
                    >
                      {buildGstRateOptions(gstRates, item.taxPercentage).map((g) => (
                        <option key={g} value={g}>{g}%</option>
                      ))}
                    </select>

                    {/* Total */}
                    <div className="text-right">
                      <span className="text-sm font-black text-[var(--primary)]">
                        ₹{Number(item.lineTotal || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>

                  </div>
                ))}
              </div>
            </div>
            {/* Actions */}
            <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-[var(--card-border)]">
              <button 
                onClick={() => { setExtractedInvoiceData(null); setEditableDraft(null); }}
                className="px-6 h-[42px] rounded-xl border border-[var(--card-border)] text-sm font-bold text-[var(--text-secondary)] hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button 
                onClick={applyExtractedInvoice}
                className="px-6 h-[42px] rounded-xl bg-[var(--primary)] text-white text-sm font-black uppercase tracking-wider shadow-lg shadow-[var(--primary)]/20 hover:scale-[1.02] active:scale-[0.98] transition-all"
              >
                Apply to Purchase Form
              </button>
            </div>
          </div>
        </PortalModal>
      )}
      <div className="flex-1 flex overflow-hidden w-full">
        {/* LEFT COLUMN */}
        <div className="flex-1 overflow-y-auto custom-scrollbar bg-[var(--dashboard-page-bg)]">
          <div className="p-6 space-y-6 w-full px-6 max-w-none mx-auto">
            {/* ── SUPPLIER + INVOICE META ── */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Supplier card */}
              <div className="rounded-2xl border border-[var(--card-border)] bg-white p-5 shadow-sm hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded bg-[var(--primary)]/10 flex items-center justify-center text-[var(--primary)]">
                      <Users size={14} />
                    </div>
                    <p className="block text-xs font-black uppercase tracking-wider text-[var(--text-secondary)]">
                      Supplier Details
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openAddSupplierInline({})}
                    className="flex items-center gap-1 text-[11px] font-bold text-[var(--primary)] hover:underline bg-[var(--primary)]/5 px-2 py-1 rounded"
                  >
                    + Add Supplier
                  </button>
                </div>
                <Combobox
                  options={suppliers.map((s) => ({
                    value: String(s.id),
                    label: s.name,
                    full: s,
                  }))}
                  value={supplier?.id ? String(supplier.id) : ""}
                  onChange={(val: string) =>
                    setSupplier(suppliers.find((s) => String(s.id) === val))
                  }
                  placeholder="Search supplier..."
                />
                {supplier && (
                  <div className="mt-4 pt-4 border-t border-[var(--card-border)]/60 flex items-start gap-3">
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[var(--primary)] to-teal-600 text-white flex items-center justify-center font-black text-lg shadow-sm shrink-0">
                      {supplier.name.substring(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-black text-[var(--text-primary)] text-base truncate">
                        {supplier.name}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-0.5">
                        {supplier.phone && (
                          <p className="text-xs text-[var(--text-secondary)] font-medium">
                            📞 {supplier.phone}
                          </p>
                        )}
                        {supplier.gstin && (
                          <p className="text-[11px] text-[var(--text-secondary)] font-mono bg-[var(--bg-secondary)] px-1.5 py-0.5 rounded border border-[var(--card-border)]">
                            GST: {supplier.gstin}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Invoice meta */}
              <div className="rounded-2xl border border-[var(--card-border)] bg-white p-5 shadow-sm hover:shadow-md transition-shadow">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-6 h-6 rounded bg-amber-500/10 flex items-center justify-center text-amber-600">
                    <FileText size={14} />
                  </div>
                  <p className="block text-xs font-black uppercase tracking-wider text-[var(--text-secondary)]">
                    Invoice Details
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-[var(--text-muted)] mb-1.5 ml-1">
                      Invoice No.
                    </label>
                    <input
                      value={invoiceNo}
                      onChange={(e) => setInvoiceNo(e.target.value)}
                      placeholder="INV-001"
                      className="w-full h-[42px] rounded-xl border border-[var(--card-border)] bg-gray-50/50 px-3 text-sm font-bold text-[var(--text-primary)] outline-none focus:bg-white focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--primary)]/10 transition-all uppercase font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-[var(--text-muted)] mb-1.5 ml-1">
                      Invoice Date
                    </label>
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full h-[42px] rounded-xl border border-[var(--card-border)] bg-gray-50/50 px-3 text-sm font-bold text-[var(--text-primary)] outline-none focus:bg-white focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--primary)]/10 transition-all"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-[var(--text-muted)] mb-1.5 ml-1">
                      Due Date
                    </label>
                    <input
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="w-full h-[42px] rounded-xl border border-[var(--card-border)] bg-gray-50/50 px-3 text-sm font-bold text-[var(--text-primary)] outline-none focus:bg-white focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--primary)]/10 transition-all"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-[var(--text-muted)] mb-1.5 ml-1">
                      Supplier GSTIN
                    </label>
                    <input
                      value={supplierGstinInput}
                      onChange={(e) =>
                        setSupplierGstinInput(e.target.value.toUpperCase())
                      }
                      placeholder="22AAAAA0000A1Z5"
                      className="w-full h-[42px] rounded-xl border border-[var(--card-border)] bg-gray-50/50 px-3 text-sm font-bold text-[var(--text-primary)] outline-none focus:bg-white focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--primary)]/10 transition-all font-mono"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* ── LINE ITEMS TABLE ── */}
            <div className="rounded-2xl border border-[var(--card-border)] bg-white shadow-sm hover:shadow-md transition-shadow overflow-hidden flex flex-col">
              {/* Import Banner */}
              <div className="px-5 py-4 border-b border-[var(--card-border)] bg-slate-50 flex items-center justify-between">
                <div className="flex gap-3 items-center">
                  <div className="w-10 h-10 rounded-xl bg-teal-600 flex items-center justify-center shrink-0 shadow-sm shadow-teal-500/20">
                    <FileText size={20} className="text-white" />
                  </div>
                  <div>
                    <p className="text-base font-black text-[var(--text-primary)]">
                      Invoice Line Items
                    </p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-xs font-bold text-[var(--text-secondary)]">
                        {items.length} item(s)
                      </span>
                      <span className="text-[10px] text-[var(--text-muted)]">
                        •
                      </span>
                      <span className="text-xs text-[var(--text-secondary)] truncate max-w-[200px]">
                        {attachment ? attachment.name : "No OCR attached"}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleImportDocFile}
                    accept="application/pdf,.pdf,image/*,.jpg,.jpeg,.png,.tiff,.tif,.bmp,.webp"
                    className="hidden"
                    disabled={isExtractingInvoice}
                  />
                  <div className="relative" ref={importMenuRef}>
                    <button
                      type="button"
                      onClick={() => setShowImportMenu(!showImportMenu)}
                      disabled={isExtractingInvoice}
                      className="h-9 px-4 rounded-lg bg-[var(--primary)] text-white text-sm font-bold hover:opacity-90 transition-all flex items-center gap-2 shadow-sm"
                    >
                      <FileDown size={16} />
                      {isExtractingInvoice ? "Processing..." : "Import Invoice"}
                      <ChevronDown size={14} className={`transition-transform ${showImportMenu ? 'rotate-180' : ''}`} />
                    </button>

                    {showImportMenu && (
                      <div className="absolute right-0 mt-2 w-56 rounded-xl bg-white shadow-xl border border-[var(--card-border)] py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-200">
                        <button
                          type="button"
                          onClick={() => {
                            setIsUploadOnly(true);
                            setShowImportMenu(false);
                            fileInputRef.current?.click();
                          }}
                          className="w-full px-4 py-2.5 text-left text-sm font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] flex items-center gap-2 transition-colors"
                        >
                           <FileDown size={14} className="text-gray-400" />
                          Upload Only
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIsUploadOnly(false);
                            setShowImportMenu(false);
                            fileInputRef.current?.click();
                          }}
                          className="w-full px-4 py-2.5 text-left text-sm font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] flex items-center gap-2 transition-colors"
                        >
                          <RefreshCw size={14} className="text-teal-500" />
                          Extract & Upload
                        </button>
                      </div>
                    )}
                  </div>

                  {attachment && !isExtractingInvoice && !extractedInvoiceData && (
                    <button
                      type="button"
                      onClick={() => handleExtractInvoice()}
                      className="h-9 px-4 rounded-lg bg-teal-50 text-teal-700 text-sm font-bold hover:bg-teal-100 transition-all flex items-center gap-2 border border-teal-200"
                    >
                      Review & Apply
                    </button>
                  )}
                </div>
              </div>
              {isExtractingInvoice && (
                <div className="px-5 py-2 text-xs font-bold text-teal-700 bg-teal-50 border-b border-teal-100 flex items-center gap-2">
                  <RefreshCw size={14} className="animate-spin" /> Running OCR
                  extraction. Please wait...
                </div>
              )}

              {/* table header */}
              <div
                className="grid text-[11px] font-black uppercase tracking-widest text-[var(--text-muted)] border-b border-[var(--card-border)] px-4 py-3 bg-white gap-3"
                style={{
                  gridTemplateColumns: lineItemGridTemplate,
                }}
              >
                <span>Item / Service</span>
                <span>HSN/SAC</span>
                <span className="text-center">Qty</span>
                <span className="text-center">Unit</span>
                <span className="text-center">Price(₹)</span>
                <span className="text-center">Tax %</span>
                <span className="text-right">Total</span>
                <span className="text-center">Actions</span>
              </div>

              {/* rows */}
              <div className="flex-1 min-h-[200px]">
                {items.map((item, idx) => (
                  <div
                    key={item.id}
                    className="grid items-center px-4 py-3 gap-3 border-b border-[var(--card-border)]/40 hover:bg-teal-50/50 transition-colors group"
                    style={{
                      gridTemplateColumns: lineItemGridTemplate,
                    }}
                  >
                    {item.description && item.itemId ? (
                      <div className="flex flex-col gap-1 overflow-hidden">
                        <div className="flex items-center justify-between gap-2 bg-[var(--bg-secondary)]/50 px-3 py-1.5 rounded-lg border border-[var(--card-border)]">
                          <span className="text-sm font-bold text-[var(--text-primary)]">
                            {item.description}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateItemFields(item.id, {
                                itemId: "",
                                description: "",
                                hsn: "",
                                price: 0,
                                isNewItem: false,
                              })
                            }
                            className="text-[11px] text-teal-600 hover:text-teal-700 hover:underline font-bold shrink-0"
                          >
                            Change
                          </button>
                        </div>
                        {item.itemId === "MANUAL" && (
                          <div className="flex items-center gap-1.5 ml-1 mt-1">
                            <input
                              type="checkbox"
                              id={`new-item-${item.id}`}
                              checked={!!item.isNewItem}
                              onChange={(e) => updateItem(item.id, "isNewItem", e.target.checked)}
                              className="w-3 h-3 rounded border-gray-300 text-[var(--primary)] focus:ring-[var(--primary)]/20"
                            />
                            <label htmlFor={`new-item-${item.id}`} className="text-[10px] font-bold text-teal-600 cursor-pointer hover:underline uppercase tracking-tight">
                              Add to Inventory
                            </label>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="flex flex-col gap-1 overflow-hidden">
                        <Combobox
                          options={inventoryItems.map((p) => ({
                            value: String(p.id),
                            label: `${p.name} (${p.unit || "PCS"})`,
                            searchTexts: [p.sku || (p as any).itemCode, p.hsnCode || (p as any).hsn, p.unit],
                            full: p,
                          }))}
                          value={item.itemId === "MANUAL" ? "" : item.itemId}
                          onChange={(val: string) => {
                            const prod = inventoryItems.find(
                              (p) => String(p.id) === val,
                            );
                            if (prod) {
                              updateItemFields(item.id, {
                                itemId: String(prod.id),
                                description: prod.name,
                                hsn: prod.hsn || prod.hsnCode || "",
                                unit: prod.unit || "PCS",
                                price: Number(
                                  prod.standardCost ??
                                    prod.purchasePrice ??
                                    prod.price ??
                                    0,
                                ).toFixed(2),
                                gst: Number(
                                  prod.gst ??
                                    prod.taxRate ??
                                    prod.gstRate ??
                                    defaultGstRate,
                                ),
                                isNewItem: false,
                              });
                            } else if (val) {
                              // Manual entry
                              const cleanVal = val.startsWith("CUSTOM::") ? val.replace("CUSTOM::", "") : val;
                              updateItemFields(item.id, {
                                itemId: "MANUAL",
                                description: cleanVal,
                                isNewItem: false,
                              });
                            }
                          }}
                          placeholder="Select or type..."
                          allowCustom={true}
                        />
                        {item.itemId === "MANUAL" && item.description && (
                          <div className="flex items-center gap-1.5 ml-1 mt-1">
                            <input
                              type="checkbox"
                              id={`new-item-main-${item.id}`}
                              checked={!!item.isNewItem}
                              onChange={(e) => updateItem(item.id, "isNewItem", e.target.checked)}
                              className="w-3 h-3 rounded border-gray-300 text-[var(--primary)] focus:ring-[var(--primary)]/20"
                            />
                            <label htmlFor={`new-item-main-${item.id}`} className="text-[10px] font-bold text-teal-600 cursor-pointer hover:underline uppercase tracking-tight">
                              Add to Inventory
                            </label>
                          </div>
                        )}
                      </div>
                    )}
                    <input
                      value={item.hsn}
                      onChange={(e) =>
                        updateItem(item.id, "hsn", e.target.value)
                      }
                      placeholder="HSN"
                      className="v-input-sm text-center font-mono font-bold h-[42px] w-full"
                    />
                    <input
                      value={
                        qtyDrafts[String(item.id)] ??
                        (item.qty > 0
                          ? String(item.qty)
                          : item.qty === 0
                            ? "0"
                            : "")
                      }
                      onChange={(e) => handleQtyChange(item.id, e.target.value)}
                      onBlur={() => handleQtyBlur(item.id)}
                      className="v-input-sm text-center font-black w-full h-[42px]"
                    />
                    <select
                      value={item.unit || shopDetails.defaultUnit || "PCS"}
                      onChange={(e) => updateItem(item.id, "unit", e.target.value)}
                      className="v-select-sm text-center font-black w-full h-[42px]"
                      title={item.unit?.trim() && (!shopDetails.activeUnits || !shopDetails.activeUnits.includes(item.unit)) ? "Not in settings. Add it in settings." : ""}
                    >
                      {(() => {
                        const baseUnits: string[] = allUQCs.length > 0
                          ? allUQCs
                          : (shopDetails.activeUnits?.length
                              ? shopDetails.activeUnits
                              : ["PCS", "KGS", "NOS", "SET", "BOX", "MTR", "PKT", "BAG", "UNT", "ROL", "CAN", "BTL"]);
                        const currentUnit = (item.unit || "").trim().toUpperCase();
                        const allUnits = currentUnit && !baseUnits.map(u => u.toUpperCase()).includes(currentUnit)
                          ? [currentUnit, ...baseUnits]
                          : baseUnits;
                        return allUnits.map(u => (
                          <option key={u} value={u}>
                            {u}{currentUnit && u === currentUnit && !baseUnits.map(b => b.toUpperCase()).includes(currentUnit) ? " ⚠️" : ""}
                          </option>
                        ));
                      })()}
                    </select>
                    <div className="relative h-[42px] w-full">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] font-black text-[10px] pointer-events-none">
                        ₹
                      </span>
                      <input
                        value={priceDrafts[String(item.id)] ?? (item.price > 0 ? String(item.price) : "")}
                        onChange={(e) => handlePriceChange(item.id, e.target.value)}
                        onBlur={() => handlePriceBlur(item.id)}
                        className="v-input-sm text-right font-bold pl-7 pr-3 h-[42px] w-full"
                        placeholder="0.00"
                      />
                    </div>
                    <select
                      value={item.gst}
                      onChange={(e) => updateItem(item.id, "gst", Number(e.target.value))}
                      className="v-select-sm text-center font-bold h-[42px] w-full"
                    >
                      {buildGstRateOptions(gstRates, item.gst).map((g) => (
                        <option key={g} value={g}>
                          {g}%
                        </option>
                      ))}
                    </select>
                    <div className="flex items-center justify-end h-[42px] px-2 overflow-hidden">
                       <span className="text-[14px] font-black text-right text-[var(--primary)] truncate" title={Number(item.total).toFixed(2)}>
                         ₹{Number(item.total).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                       </span>
                    </div>
                    <div className="flex items-center justify-center h-[42px]">
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        className="text-[var(--text-muted)] hover:text-red-500 hover:bg-red-50 transition-colors flex items-center justify-center w-9 h-9 rounded-lg opacity-50 group-hover:opacity-100"
                        title="Remove Item"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="p-3 border-t border-[var(--card-border)] bg-slate-50/50">
                <button
                  type="button"
                  onClick={addItem}
                  className="flex items-center gap-2 h-9 px-4 rounded-lg bg-teal-50 text-teal-700 text-sm font-bold hover:bg-teal-100 border border-teal-200 transition-all shadow-sm"
                >
                  <Plus size={16} /> Add Row
                </button>
              </div>
            </div>
            {/* ── SUMMARY & PAYMENT ── */}
            <div className="rounded-2xl border-2 border-[var(--primary)]/20 bg-teal-50/10 p-6 grid grid-cols-1 lg:grid-cols-2 gap-8 items-start w-full print:hidden mt-6 shadow-sm mb-8">
              {/* Left Column: Summary */}
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <p className="text-[10px] font-black uppercase text-[var(--text-muted)] ml-1">Summary</p>
                  
                  <div className="rounded-xl bg-[var(--bg-secondary)] p-4 space-y-2 text-sm border border-[var(--card-border)]/50 shadow-sm">
                    <div className="flex justify-between items-center text-[var(--text-secondary)]">
                      <span className="text-sm font-medium text-[var(--text-muted)] uppercase tracking-tight">Subtotal</span>
                      <div className="flex items-center gap-2">
                        <span className="text-[var(--text-muted)] font-black text-[10px] w-4">₹</span>
                        <span className="font-bold text-[var(--text-primary)] text-right min-w-[100px]">
                          {subtotal.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                    </div>
                    <div className="flex justify-between items-center text-[var(--text-secondary)]">
                      <span className="text-sm font-medium text-[var(--text-muted)] uppercase tracking-tight">CGST</span>
                      <div className="flex items-center gap-2">
                        <span className="text-[var(--text-muted)] font-black text-[10px] w-4">₹</span>
                        <span className="font-bold text-[var(--text-primary)] text-right min-w-[100px]">
                          {cgst.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                    </div>
                    <div className="flex justify-between items-center text-[var(--text-secondary)]">
                      <span className="text-sm font-medium text-[var(--text-muted)] uppercase tracking-tight">SGST</span>
                      <div className="flex items-center gap-2">
                        <span className="text-[var(--text-muted)] font-black text-[10px] w-4">₹</span>
                        <span className="font-bold text-[var(--text-primary)] text-right min-w-[100px]">
                          {sgst.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                    </div>
                    <div className="flex justify-between items-center text-[var(--text-secondary)]">
                      <span className="text-sm font-medium text-[var(--text-muted)] uppercase tracking-tight">IGST</span>
                      <div className="flex items-center gap-2">
                        <span className="text-[var(--text-muted)] font-black text-[10px] w-4">₹</span>
                        <span className="font-bold text-[var(--text-primary)] text-right min-w-[100px]">
                          {igst.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                    </div>
                    <div className="h-px bg-[var(--card-border)] my-1"></div>
                    <div className="flex justify-between items-center text-[var(--text-muted)]">
                      <span className="text-xs font-medium uppercase tracking-tight">Rounding Off</span>
                      <div className="flex items-center gap-2">
                        <span className="text-[var(--text-muted)] font-black text-[10px] w-4">₹</span>
                        <span className="text-xs font-bold font-mono text-right min-w-[100px]">
                          {rounding.toFixed(2)}
                        </span>
                      </div>
                    </div>
                    <div className="border-t border-[var(--primary)]/20 pt-3 flex justify-between items-center text-base">
                      <span className="font-black text-[var(--text-primary)] uppercase tracking-widest">Total Payable</span>
                      <div className="flex items-center gap-4">
                        <span className="text-[var(--primary)] font-black text-xs w-4">₹</span>
                        <span className="text-2xl font-black text-[var(--primary)] text-right min-w-[120px]">
                          {roundedTotal.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Payment & Save */}
              <div className="space-y-6">
                <div className="space-y-3">
                  <p className="text-[10px] font-black uppercase text-[var(--text-muted)] ml-1">Payment Status</p>
                  <div className="grid grid-cols-3 gap-2">
                    {["PAID", "PARTIAL", "UNPAID"].map((status) => (
                      <button
                        type="button"
                        key={status}
                        onClick={() => {
                          setPaymentStatus(status as any);
                          if (status === "PAID") setPaidAmount(String(roundedTotal));
                          if (status === "UNPAID") setPaidAmount("0");
                        }}
                        className={`py-2 px-2 rounded-lg border text-[10px] font-black uppercase tracking-wider transition-all ${paymentStatus === status ? "bg-[var(--primary)] border-[var(--primary)] text-white shadow-lg" : "border-[var(--card-border)] text-[var(--text-secondary)] bg-[var(--card-bg)] hover:border-[var(--primary)]"}`}
                      >
                        {status}
                      </button>
                    ))}
                  </div>
                  {paymentStatus === "DRAFT" && (
                    <p className="text-[10px] text-orange-600 font-bold italic ml-1">
                      * This is a Draft. Select a status above to Post this invoice.
                    </p>
                  )}

                  {paymentStatus !== "UNPAID" && (
                    <div className="space-y-3 pt-3 animate-in fade-in slide-in-from-top-2 duration-300">
                      {paymentStatus === "PARTIAL" && (
                        <div className="p-4 bg-orange-50 border border-orange-200 rounded-xl space-y-2">
                          <p className="text-[10px] font-black text-orange-600 uppercase tracking-widest">
                            Paid Amount
                          </p>
                          <div className="relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-orange-500 font-bold text-sm">
                              ₹
                            </span>
                            <input
                              type="number"
                              value={paidAmount}
                              onChange={(e) => setPaidAmount(e.target.value)}
                              className="w-full h-[42px] rounded-lg border border-orange-300 bg-white pl-8 pr-3 text-base font-black text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-orange-400/50 transition-shadow"
                            />
                          </div>
                        </div>
                      )}
                      
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="text-[10px] uppercase font-bold text-[var(--text-muted)] ml-1">
                            Mode of Payment
                          </label>
                          <select
                            value={paymentMode}
                            onChange={(e) => setPaymentMode(e.target.value)}
                            className="w-full h-[42px] rounded-xl border border-[var(--card-border)] bg-gray-50/50 px-3 text-sm font-bold text-[var(--text-primary)] outline-none focus:bg-white focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--primary)]/10 transition-all cursor-pointer"
                          >
                            <option value="CASH">Cash</option>
                            <option value="UPI">UPI / QR</option>
                            <option value="BANK">Bank Transfer</option>
                            <option value="CHEQUE">Cheque</option>
                            <option value="CARD">Credit / Debit Card</option>
                          </select>
                        </div>
                        <div className="space-y-1.5">
                          <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase text-[var(--text-muted)] ml-1">Supplier Invoice Number</label>
                            <input
                              value={invoiceNo}
                              onChange={(e) => setInvoiceNo(e.target.value)}
                              placeholder="INV-2024-001"
                              className="w-full h-[42px] rounded-xl border border-[var(--card-border)] bg-gray-50/50 px-3 text-sm font-bold text-[var(--text-primary)] outline-none focus:bg-white focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--primary)]/10 transition-all"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase text-[var(--text-muted)] ml-1">Invoice Date</label>
                            <input
                              type="date"
                              value={date}
                              onChange={(e) => setDate(e.target.value)}
                              className="w-full h-[42px] rounded-xl border border-[var(--card-border)] bg-gray-50/50 px-3 text-sm font-bold text-[var(--text-primary)] outline-none focus:bg-white focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--primary)]/10 transition-all font-mono"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase text-[var(--text-muted)] ml-1">Reference / Note</label>
                            <input
                              value={paymentRef}
                              onChange={(e) => setPaymentRef(e.target.value)}
                              placeholder="Transaction ID / Cheque No"
                              className="w-full h-[42px] rounded-xl border border-[var(--card-border)] bg-gray-50/50 px-3 text-sm font-bold text-[var(--text-primary)] outline-none focus:bg-white focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--primary)]/10 transition-all"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-4 border-t border-[var(--card-border)] space-y-3">
                  <button
                    type="button"
                    onClick={() => handleSave(true)}
                    disabled={isSubmitting}
                    className="w-full h-14 rounded-2xl bg-gradient-to-r from-[var(--primary)] to-teal-600 text-white font-black text-base flex items-center justify-center gap-3 hover:shadow-lg hover:shadow-[var(--primary)]/20 hover:-translate-y-0.5 transition-all disabled:opacity-60 disabled:hover:translate-y-0"
                  >
                    {isSubmitting ? <RefreshCw size={20} className="animate-spin" /> : <Send size={20} />}
                    {initialData?.status === "DRAFT" ? "Post Invoice" : title.includes("Edit") ? "Update Invoice" : "Post Invoice"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSave(false)}
                    disabled={isSubmitting}
                    className="w-full h-11 rounded-xl border-2 border-[var(--card-border)] bg-white text-[var(--text-secondary)] font-bold text-sm flex items-center justify-center gap-2 hover:bg-[var(--bg-secondary)] hover:border-[var(--text-muted)] transition-all disabled:opacity-60"
                  >
                    <Save size={16} /> {isSubmitting ? "Saving..." : "Save as Draft"}
                  </button>
                </div>
              </div>
            </div>
            {requiresPdfAttachment && !attachment && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex gap-3 text-amber-800 shadow-sm mt-4">
                <div className="mt-0.5"><Upload size={16} /></div>
                <div>
                  <p className="text-sm font-bold">Attachment Required</p>
                  <p className="text-xs opacity-90 mt-0.5">Please import the original supplier invoice document before posting this bill.</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>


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
              <label className="text-xs font-bold text-[var(--text-secondary)] uppercase">
                Supplier Name *
              </label>
              <input
                className="w-full bg-[var(--bg-secondary)] border border-[var(--card-border)] rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[var(--primary)]"
                value={newSupplierName}
                onChange={(e) => setNewSupplierName(e.target.value)}
                placeholder="Supplier name"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-[var(--text-secondary)] uppercase">
                GSTIN
              </label>
              <input
                className="w-full bg-[var(--bg-secondary)] border border-[var(--card-border)] rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[var(--primary)] font-mono"
                value={newSupplierGstin}
                onChange={(e) =>
                  setNewSupplierGstin(e.target.value.toUpperCase())
                }
                placeholder="22AAAAA0000A1Z5"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">
                Phone *
              </label>
              <input
                className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 outline-none focus:border-teal-500 text-[var(--text-primary)]"
                value={newSupplierPhone}
                maxLength={10}
                onChange={(e) =>
                  setNewSupplierPhone(
                    e.target.value.replace(/[^0-9]/g, "").slice(0, 10),
                  )
                }
                placeholder="10-digit number"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">
                Email
              </label>
              <input
                className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 outline-none focus:border-teal-500 text-[var(--text-primary)]"
                value={newSupplierEmail}
                onChange={(e) => setNewSupplierEmail(e.target.value)}
                placeholder="email@example.com"
              />
            </div>
            <div className="space-y-1 md:col-span-2">
              <label className="text-xs font-bold text-[var(--text-secondary)] uppercase">
                Address
              </label>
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
              {isSavingSupplier ? "Saving..." : "Save Supplier"}
            </Button>
          </div>
        </div>
      </PortalModal>
    </div>
  );
}
