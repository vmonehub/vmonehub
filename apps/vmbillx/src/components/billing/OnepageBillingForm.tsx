"use client";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Switch } from "@/components/ui/Switch";
import { PortalModal } from "@/components/ui/PortalModal";
import { OriginalInvoiceDocument } from "@/components/invoices/OriginalInvoiceDocument";
import {
  ArrowLeft,
  CheckCircle,
  CircleHelp,
  ChevronDown,
  FileText,
  Mail,
  Paperclip,
  Plus,
  Search,
  Share2,
  Trash2,
  User,
  X,
  Zap,
  Save,
  RefreshCw,
} from "lucide-react";
import { useBillingState } from "@/hooks/useBillingState";
import { useProducts } from "@/hooks/useProducts";
import { useShop } from "@/context/ShopContext";
import { useSystemState } from "@/context/SystemStateContext";
import { useCustomers } from "@/context/CustomerContext";
import { appNotify, appPrompt, appAlert, appConfirm } from "@/lib/appDialog";
import { printElementById } from "@/utils/print";
import {
  resolveBuyerPlaceOfSupply,
  resolveDefaultPlaceOfSupply,
  normalizeStateCode,
  resolveStateCodeFromStateName,
  getStateLabelFromCode,
} from "@/utils/gstState";
import {
  buildGstRateOptions,
  normalizeGstRate,
  normalizeGstRates,
  resolveDefaultGstRate,
} from "@/utils/gstRates";
import {
  Product,
  Customer,
  DiscountType,
  InvoiceAttachment,
  PaymentMethod,
  BillingType,
  PoReference,
} from "./types";

// ─── tiny helpers ───────────────────────────────────────────────────────────
const fmt = (v: number) =>
  `₹${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const round2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;
const todayStr = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const normDiscType = (v: unknown): DiscountType => {
  const s = String(v || "").toUpperCase();
  return s === "PERCENT" || s === "AMOUNT" ? s : "NONE";
};
const normDiscValue = (v: unknown, t: DiscountType): number => {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return t === "PERCENT" ? Math.min(100, n) : n;
};
const resolveDiscount = (base: number, t: DiscountType, val: number) => {
  if (!base || !val) return 0;
  if (t === "PERCENT") return Math.min(base, (base * Math.min(100, val)) / 100);
  if (t === "AMOUNT") return Math.min(base, val);
  return 0;
};

const resolveLineDescription = (item: {
  name?: string | null;
  description?: string | null;
}) => {
  const name = String(item.name || "").trim();
  const description = String(item.description || "")
    .replace(/\r\n?/g, "\n")
    .trim();
  if (!description) return name || "Unknown Item";
  if (!name) return description;
  if (description.toLowerCase() === name.toLowerCase()) return name;
  return `${name}\n${description}`;
};

const makeAttachmentIdentity = (attachment: InvoiceAttachment) =>
  [
    String(attachment.name || "").trim(),
    Number(attachment.size || 0),
    String(attachment.url || "").trim(),
    String(attachment.type || "").trim(),
  ].join("::");

const dedupeInvoiceAttachments = (attachments: InvoiceAttachment[]) => {
  const seen = new Set<string>();
  return attachments.filter((attachment) => {
    const key = makeAttachmentIdentity(attachment);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

const upsertPoReferenceEntry = (
  references: PoReference[],
  poNumber: string,
  attachments: InvoiceAttachment[],
  editingIndex: number | null = null,
) => {
  const normalizedPoNumber = String(poNumber || "").trim();
  if (!normalizedPoNumber) return references;

  const normalizedAttachments = dedupeInvoiceAttachments(attachments);
  const next = references.filter((_, index) => index !== editingIndex);
  const duplicateIndex = next.findIndex(
    (reference) =>
      reference.poNumber.trim().toLowerCase() === normalizedPoNumber.toLowerCase(),
  );

  if (duplicateIndex >= 0) {
    const existing = next[duplicateIndex];
    next[duplicateIndex] = {
      ...existing,
      poNumber: normalizedPoNumber,
      attachments: dedupeInvoiceAttachments([
        ...(Array.isArray(existing.attachments) ? existing.attachments : []),
        ...normalizedAttachments,
      ]),
    };
    return next;
  }

  const insertAt =
    editingIndex === null ? next.length : Math.min(Math.max(editingIndex, 0), next.length);
  next.splice(insertAt, 0, {
    poNumber: normalizedPoNumber,
    attachments: normalizedAttachments,
  });
  return next;
};

const flattenPoReferenceAttachments = (references: PoReference[]) =>
  dedupeInvoiceAttachments(
    references.flatMap((reference) =>
      Array.isArray(reference.attachments) ? reference.attachments : [],
    ),
  );

type PayMode = PaymentMethod;
const PAY_MODES: PayMode[] = [
  "Cash",
  "UPI/QR",
  "Bank Transfer",
  "Partial",
  "Due",
];

type BillingTypeConfig = {
  type: BillingType;
  title: string;
  shortLabel: string;
  documentType: "INV" | "QUO" | "PROFORMA" | "DN";
  queryValue: string;
  isDraft: boolean;
  supportsPayment: boolean;
};

const BILLING_TYPE_OPTIONS: BillingTypeConfig[] = [
  {
    type: "Invoice",
    title: "Sales Invoice",
    shortLabel: "Invoice",
    documentType: "INV",
    queryValue: "invoice",
    isDraft: false,
    supportsPayment: true,
  },
  {
    type: "Quotation",
    title: "Quotation",
    shortLabel: "Quotation",
    documentType: "QUO",
    queryValue: "quotation",
    isDraft: true,
    supportsPayment: false,
  },
  {
    type: "Proforma Invoice",
    title: "Proforma Invoice",
    shortLabel: "Proforma",
    documentType: "PROFORMA",
    queryValue: "proforma",
    isDraft: true,
    supportsPayment: false,
  },
  {
    type: "Delivery Challan",
    title: "Delivery Challan",
    shortLabel: "Challan",
    documentType: "DN",
    queryValue: "delivery-challan",
    isDraft: true,
    supportsPayment: false,
  },
];

const getBillingTypeConfig = (type: BillingType) =>
  BILLING_TYPE_OPTIONS.find((option) => option.type === type) || BILLING_TYPE_OPTIONS[0];

const resolveBillingTypeFromQuery = (value: string | null): BillingType => {
  const normalized = String(value || "").trim().toLowerCase();
  const matched = BILLING_TYPE_OPTIONS.find(
    (option) => option.queryValue === normalized,
  );
  return matched?.type || "Invoice";
};

export const ONEPAGE_PRINT_ROOT_ID = "onepage-billing-print-root";
const INVOICE_COPY_VARIANTS = [
  { key: "original", label: "ORIGINAL FOR RECIPIENT" },
  { key: "duplicate", label: "DUPLICATE" },
  { key: "triplicate", label: "TRIPLICATE" },
] as const;

const INVOICE_COPY_PAGE_BREAK_STYLE = `
  @media print {
    .invoice-copy-page-break {
      page-break-after: always;
      break-after: page;
    }
    .invoice-copy-page-break:last-child {
      page-break-after: auto;
      break-after: auto;
    }
  }
`;


// ─── component ───────────────────────────────────────────────────────────────
export function OnepageBillingForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { shopDetails } = useShop();
  const billing = useBillingState();
  const {
    customers: allCustomers,
    loading: custLoading,
    addCustomer,
    refreshCustomers,
  } = useCustomers();

  const API_URL = process.env.NEXT_PUBLIC_API_URL || "/api";
  const getToken = () => localStorage.getItem("token");

  /* ── auth role ── */
  const [actorRole, setActorRole] = useState("");
  useEffect(() => {
    try {
      const tok = getToken();
      if (!tok) return;
      const payload = JSON.parse(
        atob(tok.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")),
      );
      setActorRole(String(payload?.role || ""));
    } catch {
      setActorRole("");
    }
  }, []);

  /* ── products ── */
  const { products, loading: productsLoading, defaultGstRate } = useProducts();
  const configuredGstRates = useMemo(
    () => normalizeGstRates(shopDetails.gstRates),
    [shopDetails.gstRates],
  );
  const isGstMode = useMemo(
    () => String(shopDetails.taxMode || "GST").toUpperCase() !== "NON_GST",
    [shopDetails.taxMode],
  );

  /* ── GST rate from HSN ── */
  const fetchGstRate = useCallback(
    async (hsn: string): Promise<number> => {
      if (!isGstMode || !hsn) return defaultGstRate;
      try {
        const res = await fetch(`${API_URL}/master/hsn/${hsn}`, {
          headers: { Authorization: `Bearer ${getToken()}` },
        });
        if (res.ok) {
          const d = await res.json();
          return normalizeGstRate(d.gstRate) ?? defaultGstRate;
        }
      } catch {}
      return defaultGstRate;
    },
    [API_URL, defaultGstRate, isGstMode],
  );

  /* ── invoice meta ── */
  const [invoiceDate, setInvoiceDate] = useState(todayStr());
  const [paymentDays, setPaymentDays] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [activeSuggestions, setActiveSuggestions] = useState<string | null>(null);

  useEffect(() => {
    if (!invoiceDate) return;
    const days = parseInt(paymentDays);
    if (isNaN(days)) return;
    const d = new Date(invoiceDate);
    d.setDate(d.getDate() + days);
    setDueDate(d.toISOString().split("T")[0]);
  }, [paymentDays, invoiceDate]);
  const [billingType, setBillingType] = useState<BillingType>("Invoice");
  const billingTypeConfig = useMemo(
    () => getBillingTypeConfig(billingType),
    [billingType],
  );
  const isDraftBillingType = billingTypeConfig.isDraft;
  const isInvoiceBillingType = billingTypeConfig.supportsPayment;
  const paymentMethod = billing.paymentMethod;
  const partialAmount = billing.partialAmount;
  const invoiceNote = billing.invoiceNote;
  const setPaymentMethod = billing.setPaymentMethod;
  const setPartialAmount = billing.setPartialAmount;
  const setInvoiceNote = billing.setInvoiceNote;
  const setPaymentRef = billing.setPaymentRef;
  const poNumber = billing.transportDetails.poNumber;
  const vehicleNo = billing.transportDetails.vehicleNumber;
  const paymentRef = billing.paymentRef;
  const setPoNumber = useCallback((val: string) => {
    billing.setTransportDetails((prev) => ({ ...prev, poNumber: val }));
  }, [billing]);
  const setVehicleNo = useCallback((val: string) => {
    billing.setTransportDetails((prev) => ({ ...prev, vehicleNumber: val }));
  }, [billing]);
  const singlePoAttachmentInputRef = useRef<HTMLInputElement>(null);
  const modalPoAttachmentInputRef = useRef<HTMLInputElement>(null);
  const [isUploadingAttachments, setIsUploadingAttachments] = useState(false);
  const [isMultiPoEnabled, setIsMultiPoEnabled] = useState(false);
  const [showPoManager, setShowPoManager] = useState(false);
  const [draftPoAttachments, setDraftPoAttachments] = useState<InvoiceAttachment[]>([]);
  const [poReferences, setPoReferences] = useState<PoReference[]>([]);
  const [modalPoNumber, setModalPoNumber] = useState("");
  const [modalPoAttachments, setModalPoAttachments] = useState<InvoiceAttachment[]>([]);
  const [editingPoReferenceIndex, setEditingPoReferenceIndex] = useState<number | null>(
    null,
  );
  const invoiceAttachments = useMemo(
    () =>
      poReferences.length > 0
        ? flattenPoReferenceAttachments(poReferences)
        : dedupeInvoiceAttachments(draftPoAttachments),
    [draftPoAttachments, poReferences],
  );
  const poAttachmentFieldValue = useMemo(() => {
    if (isUploadingAttachments) return "Uploading PO attachment...";
    if (draftPoAttachments.length === 0) return "Choose PO attachment";
    if (draftPoAttachments.length === 1) {
      return draftPoAttachments[0]?.name || "1 file attached";
    }
    const firstName =
      String(draftPoAttachments[0]?.name || "").trim() || "PO attachment";
    return `${firstName} +${draftPoAttachments.length - 1} more`;
  }, [draftPoAttachments, isUploadingAttachments]);
  const modalPoAttachmentFieldValue = useMemo(() => {
    if (isUploadingAttachments) return "Uploading PO attachment...";
    if (modalPoAttachments.length === 0) return "Choose PO attachment";
    if (modalPoAttachments.length === 1) {
      return modalPoAttachments[0]?.name || "1 file attached";
    }
    const firstName =
      String(modalPoAttachments[0]?.name || "").trim() || "PO attachment";
    return `${firstName} +${modalPoAttachments.length - 1} more`;
  }, [isUploadingAttachments, modalPoAttachments]);
  const hasPendingMultiPoDraft = Boolean(
    String(modalPoNumber || "").trim() || modalPoAttachments.length > 0,
  );
  const multiPoSummaryValue = useMemo(() => {
    const draftPoNumber = String(modalPoNumber || "").trim();
    if (poReferences.length === 0) {
      if (draftPoNumber) return `${draftPoNumber} (draft)`;
      if (modalPoAttachments.length > 0) return "PO draft pending";
      return "No PO references added";
    }

    const firstReference = String(poReferences[0]?.poNumber || "PO Reference").trim();
    const extraSavedCount = Math.max(poReferences.length - 1, 0);
    const draftSuffix = hasPendingMultiPoDraft ? " + draft" : "";
    return extraSavedCount > 0
      ? `${firstReference} +${extraSavedCount} more${draftSuffix}`
      : `${firstReference}${draftSuffix}`;
  }, [hasPendingMultiPoDraft, modalPoAttachments.length, modalPoNumber, poReferences]);
  const multiPoStatusText = useMemo(() => {
    const draftCount = hasPendingMultiPoDraft ? 1 : 0;
    const totalEntries = poReferences.length + draftCount;
    if (totalEntries === 0) return "No entries yet.";
    return `${totalEntries} PO entr${totalEntries === 1 ? "y" : "ies"}`;
  }, [hasPendingMultiPoDraft, poReferences.length]);

  useEffect(() => {
    const nextType = resolveBillingTypeFromQuery(searchParams.get("doc"));
    setBillingType((current) => (current === nextType ? current : nextType));
  }, [searchParams]);

  const handleBillingTypeChange = useCallback(
    (nextType: BillingType) => {
      setBillingType(nextType);
      const params = new URLSearchParams(searchParams.toString());
      const nextQuery = getBillingTypeConfig(nextType).queryValue;
      if (nextQuery === "invoice") params.delete("doc");
      else params.set("doc", nextQuery);
      const query = params.toString();
      router.replace(query ? `/portal/billing?${query}` : "/portal/billing");
    },
    [router, searchParams],
  );

  /* ── customer panel ── */
  const defaultPos = resolveDefaultPlaceOfSupply(shopDetails);
  const [custSearch, setCustSearch] = useState("");
  const [showCustPanel, setShowCustPanel] = useState(false);
  const customer = billing.customer;
  const custPanelRef = useRef<HTMLDivElement>(null);

  const filteredCustomers = useMemo(() => {
    const q = custSearch.toLowerCase();
    return (Array.isArray(allCustomers) ? allCustomers : []).filter(
      (c) =>
        c.name?.toLowerCase().includes(q) ||
        c.phone?.includes(q) ||
        c.gstin?.toLowerCase().includes(q),
    );
  }, [allCustomers, custSearch]);

  const resolvePos = useCallback(
    (c: Partial<Customer>) => {
      const sc =
        normalizeStateCode(c.stateCode || "") ||
        resolveStateCodeFromStateName(c.stateName || "");
      if (sc) return getStateLabelFromCode(sc);
      return resolveBuyerPlaceOfSupply(
        c.gstin || "",
        c.placeOfSupply || defaultPos,
        shopDetails,
      );
    },
    [defaultPos, shopDetails],
  );

  const selectCustomer = useCallback(
    (c: any) => {
      const mapped: Customer = {
        ...c,
        billingAddress: c.billing || c.billingAddress || "",
        shippingAddress: c.delivery || c.shippingAddress || "",
        isWalkin: false,
        sameAsBilling: !c.delivery || c.delivery === c.billing,
        placeOfSupply: resolvePos(c),
      };
      billing.setCustomer(mapped);
      setShowCustPanel(false);
    },
    [billing, resolvePos],
  );

  const selectWalkin = useCallback(() => {
    const w: Customer = {
      name: "Walk-in Customer",
      isWalkin: true,
      phone: "",
      billingAddress: "Fast Counter Sale",
      sameAsBilling: true,
      placeOfSupply: defaultPos,
    };
    billing.setCustomer(w);
    setShowCustPanel(false);
  }, [billing, defaultPos]);

  /* close panel on outside click */
  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (
        custPanelRef.current &&
        !custPanelRef.current.contains(e.target as Node)
      )
        setShowCustPanel(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  /* ── add customer modal ── */
  const [showAddCust, setShowAddCust] = useState(false);
  const [newCust, setNewCust] = useState({
    name: "",
    phone: "",
    billingAddress: "",
    gstin: "",
  });
  const [addCustLoading, setAddCustLoading] = useState(false);

  const handleAddCustomer = async () => {
    if (!newCust.name.trim() || !newCust.phone.trim()) {
      appNotify("Name and phone required", "error");
      return;
    }
    setAddCustLoading(true);
    try {
      await addCustomer({
        name: newCust.name.trim(),
        phone: newCust.phone.trim(),
        billingAddress: newCust.billingAddress.trim(),
        gstin: newCust.gstin.trim(),
        billing: newCust.billingAddress.trim(),
      } as any);
      await refreshCustomers();
      setShowAddCust(false);
      setNewCust({ name: "", phone: "", billingAddress: "", gstin: "" });
      appNotify("Customer added!", "success");
    } catch {
      appNotify("Failed to add customer", "error");
    } finally {
      setAddCustLoading(false);
    }
  };

  const uploadPoFiles = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return [] as InvoiceAttachment[];

      const token = getToken();
      if (!token) {
        appNotify("Login required to upload PO files.", "error");
        return [] as InvoiceAttachment[];
      }

      const formData = new FormData();
      files.forEach((file) => formData.append("files", file));
      setIsUploadingAttachments(true);

      try {
        const response = await fetch(`${API_URL}/invoices/attachments/upload`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
          body: formData,
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          const message = Array.isArray(payload?.message)
            ? payload.message.join(", ")
            : payload?.message || "Failed to upload PO files.";
          throw new Error(message);
        }

        const uploaded = Array.isArray(payload?.files)
          ? payload.files
              .map((file: any): InvoiceAttachment | null => {
                const name = String(file?.name || "").trim();
                if (!name) return null;
                return {
                  name,
                  size: Number.isFinite(Number(file?.size))
                    ? Number(file.size)
                    : 0,
                  type: String(file?.type || "").trim() || undefined,
                  lastModified: Number.isFinite(Number(file?.lastModified))
                    ? Number(file.lastModified)
                    : Date.now(),
                  url: String(file?.url || "").trim() || undefined,
                };
              })
              .filter(
                (file: InvoiceAttachment | null): file is InvoiceAttachment =>
                  Boolean(file),
              )
          : [];

        appNotify(`${uploaded.length || files.length} PO file(s) uploaded.`, "success");
        return uploaded;
      } catch (error: any) {
        appNotify(
          String(error?.message || "Unable to upload PO files."),
          "error",
        );
        return [] as InvoiceAttachment[];
      } finally {
        setIsUploadingAttachments(false);
      }
    },
    [API_URL, appNotify],
  );

  const handleAttachSinglePoFiles = useCallback(() => {
    singlePoAttachmentInputRef.current?.click();
  }, []);

  const handleAttachModalPoFiles = useCallback(() => {
    modalPoAttachmentInputRef.current?.click();
  }, []);

  const handleSinglePoFilesChange = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(event.target.files || []);
      event.currentTarget.value = "";
      const uploaded = await uploadPoFiles(files);
      if (uploaded.length === 0) return;
      setDraftPoAttachments((prev) =>
        dedupeInvoiceAttachments([...(prev || []), ...uploaded]),
      );
    },
    [uploadPoFiles],
  );

  const handleModalPoFilesChange = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(event.target.files || []);
      event.currentTarget.value = "";
      const uploaded = await uploadPoFiles(files);
      if (uploaded.length === 0) return;
      setModalPoAttachments((prev) =>
        dedupeInvoiceAttachments([...(prev || []), ...uploaded]),
      );
    },
    [uploadPoFiles],
  );

  const clearSinglePoDraft = useCallback(() => {
    setPoNumber("");
    setDraftPoAttachments([]);
  }, []);

  const clearModalPoDraft = useCallback(() => {
    setModalPoNumber("");
    setModalPoAttachments([]);
    setEditingPoReferenceIndex(null);
  }, []);

  const handleSavePoReferenceDraft = useCallback(() => {
    const normalizedPoNumber = String(modalPoNumber || "").trim();
    if (!normalizedPoNumber) {
      appNotify("Enter a PO number before saving it.", "error");
      return;
    }

    setPoReferences((prev) =>
      upsertPoReferenceEntry(
        prev,
        normalizedPoNumber,
        modalPoAttachments,
        editingPoReferenceIndex,
      ),
    );
    clearModalPoDraft();
  }, [
    appNotify,
    clearModalPoDraft,
    editingPoReferenceIndex,
    modalPoAttachments,
    modalPoNumber,
  ]);

  const removePoReference = useCallback((index: number) => {
    setPoReferences((prev) => prev.filter((_, referenceIndex) => referenceIndex !== index));
  }, []);

  const removePoReferenceAttachment = useCallback(
    (referenceIndex: number, attachmentIndex: number) => {
      setPoReferences((prev) =>
        prev.map((reference, currentIndex) => {
          if (currentIndex !== referenceIndex) return reference;
          return {
            ...reference,
            attachments: reference.attachments.filter(
              (_, currentAttachmentIndex) =>
                currentAttachmentIndex !== attachmentIndex,
            ),
          };
        }),
      );
    },
    [],
  );

  const startEditingPoReference = useCallback(
    (index: number) => {
      const reference = poReferences[index];
      if (!reference) return;
      setModalPoNumber(reference.poNumber);
      setModalPoAttachments(
        Array.isArray(reference.attachments) ? [...reference.attachments] : [],
      );
      setEditingPoReferenceIndex(index);
      setShowPoManager(true);
    },
    [poReferences],
  );

  const handleMultiplePoToggle = useCallback(
    async (checked: boolean) => {
      if (checked) {
        setIsMultiPoEnabled(true);
        setShowPoManager(true);
        if (
          (String(poNumber || "").trim() || draftPoAttachments.length > 0) &&
          !String(modalPoNumber || "").trim() &&
          modalPoAttachments.length === 0 &&
          editingPoReferenceIndex === null
        ) {
          setModalPoNumber(String(poNumber || "").trim());
          setModalPoAttachments(draftPoAttachments);
          setPoNumber("");
          setDraftPoAttachments([]);
        }
        return;
      }

      const normalizedModalPoNumber = String(modalPoNumber || "").trim();
      const resolvedReferences =
        normalizedModalPoNumber || modalPoAttachments.length > 0
          ? upsertPoReferenceEntry(
              poReferences,
              normalizedModalPoNumber,
              modalPoAttachments,
              editingPoReferenceIndex,
            )
          : poReferences;

      if (resolvedReferences.length > 1) {
        const confirmed = await appConfirm(
          "Switching off Multiple PO will keep only the first PO entry on this invoice.",
          {
            title: "Turn Off Multiple PO",
            confirmLabel: "Keep First PO",
          },
        );
        if (!confirmed) return;
      }

      const firstReference = resolvedReferences[0];
      setIsMultiPoEnabled(false);
      setShowPoManager(false);
      setPoReferences([]);
      setEditingPoReferenceIndex(null);
      setModalPoNumber("");
      setModalPoAttachments([]);
      setPoNumber(firstReference?.poNumber || normalizedModalPoNumber);
      setDraftPoAttachments(
        firstReference?.attachments || dedupeInvoiceAttachments(modalPoAttachments),
      );
    },
    [
      draftPoAttachments,
      editingPoReferenceIndex,
      modalPoAttachments,
      modalPoNumber,
      poNumber,
      poReferences,
    ],
  );

  /* ── product search ── */
  const [searchQuery, setSearchQuery] = useState("");
  const [showResults, setShowResults] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const searchRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const itemNameInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const [pendingFocusItemId, setPendingFocusItemId] = useState<string | null>(
    null,
  );

  const filteredProducts = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase();
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.sku || "").toLowerCase().includes(q) ||
        (p.hsn || "").toLowerCase().includes(q),
    );
  }, [searchQuery, products]);

  useEffect(() => {
    setShowResults(filteredProducts.length > 0);
    setSelectedIndex(-1);
  }, [filteredProducts]);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node))
        setShowResults(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  const setItemNameInputRef = useCallback(
    (itemId: string, node: HTMLInputElement | null) => {
      if (node) {
        itemNameInputRefs.current[itemId] = node;
      } else {
        delete itemNameInputRefs.current[itemId];
      }
    },
    [],
  );

  useEffect(() => {
    if (!pendingFocusItemId) return;
    const input = itemNameInputRefs.current[pendingFocusItemId];
    if (!input) return;
    input.focus();
    input.select();
    setActiveSuggestions(pendingFocusItemId);
    setPendingFocusItemId(null);
  }, [billing.cart, pendingFocusItemId]);

  const addToCart = useCallback(
    async (product: Product) => {
      if (!String(product.id).startsWith("custom-")) {
        const available = Number(product.stock) || 0;
        const existingItem = billing.cart.find((p) => p.id === product.id);
        const currentQty = existingItem ? Number(existingItem.qty) || 0 : 0;
        const newQty = currentQty + 1;
        
        if (newQty > available) {
          if (available <= 0) {
            appAlert(`Out of Stock!\n\n${product.name} has 0 quantity available.`, { type: "error" });
            return;
          } else {
            appAlert(`Insufficient Stock!\n\nOnly ${available} available for ${product.name}. Cannot add more.`, { type: "warning" });
            return;
          }
        }
      }

      const taxRate = normalizeGstRate((product as any).taxRate);
      const gstRate = isGstMode
        ? (taxRate ?? (await fetchGstRate(product.hsn)))
        : 0;
      await billing.addToCart(product, gstRate);
      setSearchQuery("");
      setShowResults(false);
      searchInputRef.current?.focus();
    },
    [billing, fetchGstRate, isGstMode],
  );

  const addCustomItem = useCallback(async () => {
    const itemId = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    await billing.addToCart(
      {
        id: itemId,
        name: "",
        description: "",
        sku: "",
        hsn: "",
        price: 0,
        stock: 0,
        unit: "PCS",
      },
      isGstMode ? defaultGstRate : 0,
    );
    setPendingFocusItemId(String(itemId));
  }, [billing, defaultGstRate, isGstMode]);

  /* ── inline editing helpers ── */
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [qtyDrafts, setQtyDrafts] = useState<Record<string, string>>({});

  /* ── totals — use the hook's built-in calculateTotals ── */
  const billingTotals = billing.totals; // comes from useBillingState
  const totals = useMemo(
    () => ({
      grossTotal: billingTotals.grossTotal,
      subtotal: billingTotals.subtotal,
      taxableAmount: billingTotals.taxableAmount,
      itemDisc: billingTotals.itemDiscountAmount,
      billDisc: billingTotals.billDiscountAmount,
      taxTotal: billingTotals.totalTax,
      cgst: billingTotals.cgst,
      sgst: billingTotals.sgst,
      igst: billingTotals.igst,
      grand: billingTotals.grandTotal,
      interState: Boolean(
        customer?.gstin &&
        shopDetails.gstin &&
        customer.gstin.substring(0, 2) !== shopDetails.gstin.substring(0, 2),
      ),
      roundOff: billingTotals.roundOff,
    }),
    [billingTotals, customer, shopDetails.gstin],
  );

  /* ── generate invoice ── */
  const [isProcessing, setIsProcessing] = useState(false);
  const [generatedInfo, setGeneratedInfo] = useState<{
    id: string;
    number: string;
  } | null>(null);
  const [isSharing, setIsSharing] = useState(false);
  const [stockOverrideEnabled, setStockOverrideEnabled] = useState(false);
  const [stockOverrideReason, setStockOverrideReason] = useState("");

  const canOverrideNegativeStock = useMemo(
    () =>
      shopDetails.allowNegativeStock &&
      (actorRole === "TENANT_ADMIN" || actorRole === "SUPER_ADMIN"),
    [shopDetails.allowNegativeStock, actorRole],
  );

  const handleGenerate = useCallback(
    async (saveAndNew = false) => {
      if (!billing.cart.length) {
        appNotify("Add at least one item", "error");
        return;
      }
      const token = getToken();
      if (!token) {
        appNotify("Auth required");
        return;
      }
      setIsProcessing(true);
      try {
        const normalizedPoNumber = String(poNumber || "").trim();
        const normalizedModalPoNumber = String(modalPoNumber || "").trim();
        if (!isMultiPoEnabled && !normalizedPoNumber && draftPoAttachments.length > 0) {
          appNotify("Enter a PO number before saving attached PO files.", "error");
          setIsProcessing(false);
          return;
        }
        if (isMultiPoEnabled && !normalizedModalPoNumber && modalPoAttachments.length > 0) {
          appNotify("Enter a PO number before saving the current PO draft.", "error");
          setIsProcessing(false);
          return;
        }

        const resolvedPoReferences = isMultiPoEnabled
          ? normalizedModalPoNumber
            ? upsertPoReferenceEntry(
                poReferences,
                normalizedModalPoNumber,
                modalPoAttachments,
                editingPoReferenceIndex,
              )
            : poReferences
          : normalizedPoNumber
            ? [
                {
                  poNumber: normalizedPoNumber,
                  attachments: dedupeInvoiceAttachments(draftPoAttachments),
                },
              ]
            : poReferences.slice(0, 1);
        const resolvedInvoiceAttachments =
          flattenPoReferenceAttachments(resolvedPoReferences);
        const primaryPoNumber = resolvedPoReferences[0]?.poNumber || normalizedPoNumber;
        const isDraftDocument = billingTypeConfig.isDraft;
        const grandTotal = totals.grand;
        let amountPaid = 0;
        if (billingTypeConfig.supportsPayment) {
          if (paymentMethod === "Due") amountPaid = 0;
          else if (paymentMethod === "Partial")
            amountPaid = round2(Number(partialAmount) || 0);
          else amountPaid = round2(grandTotal);
        }
        const balanceDue = round2(grandTotal - amountPaid);
        const body: any = {
          customerId: customer.isWalkin ? null : customer.id,
          customerName: customer.isWalkin ? "Walk-in Customer" : customer.name,
          customerPhone: customer.phone || "",
          customerAddress: customer.billingAddress || "",
          customerGstin: isGstMode ? customer.gstin : undefined,
          paymentMode: billingTypeConfig.supportsPayment
            ? paymentMethod === "Partial"
              ? "Partial"
              : paymentMethod
            : "Due",
          date: invoiceDate,
          amountPaid,
          balanceDue,
          paymentRef,
          status: isDraftDocument ? "QUOTATION" : "PAID",
          documentType: billingTypeConfig.documentType,
          poNumber: primaryPoNumber || undefined,
          poReferences: resolvedPoReferences,
          vehicleNumber: vehicleNo,
          placeOfSupply: isGstMode
            ? resolveBuyerPlaceOfSupply(
                customer.gstin || "",
                customer.placeOfSupply || defaultPos,
                shopDetails,
              )
            : undefined,
          dueDate: dueDate ? new Date(dueDate).toISOString() : undefined,
          invoiceNote,
          invoiceAttachments: resolvedInvoiceAttachments,
          cgstTotal: isGstMode ? totals.cgst : 0,
          sgstTotal: isGstMode ? totals.sgst : 0,
          igstTotal: isGstMode ? totals.igst : 0,
          taxMode: isGstMode ? "GST" : "NON_GST",
          roundOff: billing.roundOff ?? true,
          billDiscountType: billing.isBillDiscountEnabled
            ? billing.billDiscountType
            : "NONE",
          billDiscountValue: billing.isBillDiscountEnabled
            ? billing.billDiscountValue
            : 0,
          billDiscountAmount: totals.billDisc,
          itemDiscountAmount: totals.itemDisc,
          stockOverride:
            billingTypeConfig.supportsPayment && stockOverrideEnabled
              ? {
                  allowNegative: true,
                  reason: stockOverrideReason.trim() || "Manual Override",
                }
              : undefined,
          items: billing.cart.map((item) => {
            const line = (Number(item.price) || 0) * (Number(item.qty) || 0);
            const dt = normDiscType(item.itemDiscountType);
            const dv = normDiscValue(item.itemDiscountValue, dt);
            const lineDisc = resolveDiscount(line, dt, dv);
            const lineNet = round2(line - lineDisc);
            const rate = isGstMode ? Number(item.gstRate) || 0 : 0;
            const tax = (lineNet * rate) / 100;
            return {
              id: item.id,
              sku: item.sku,
              name: item.name,
              description: resolveLineDescription(item),
              price: round2(Number(item.price) || 0),
              quantity: item.qty,
              taxRate: isGstMode ? rate : 0,
              discountType: dt,
              discountValue: round2(dv),
              discountAmount: round2(lineDisc),
              cgst: isGstMode && !totals.interState ? round2(tax / 2) : 0,
              sgst: isGstMode && !totals.interState ? round2(tax / 2) : 0,
              igst: isGstMode && totals.interState ? round2(tax) : 0,
              hsnCode: isGstMode ? item.hsn : undefined,
              unit: item.unit || "PCS",
              total: round2(lineNet + tax),
            };
          }),
        };
        const res = await fetch(`${API_URL}/invoices`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(body),
        });
        if (res.ok) {
          const data = await res.json();
          const id = String(data?.id || "");
          const number = String(
            data?.number || data?.invoiceNumber || id || "DRAFT",
          );
          if (saveAndNew) {
            billing.resetBilling();
            billing.setCustomer({
              name: "",
              requirePhoneForBill: true,
              placeOfSupply: defaultPos,
            });
            setInvoiceDate(todayStr());
            setDueDate("");
            setInvoiceNote("");
            setIsMultiPoEnabled(false);
            setShowPoManager(false);
            setPoNumber("");
            setDraftPoAttachments([]);
            setPoReferences([]);
            setModalPoNumber("");
            setModalPoAttachments([]);
            setEditingPoReferenceIndex(null);
            setVehicleNo("");
            appNotify(`${billingTypeConfig.title} #${number} saved!`, "success");
          } else {
            setIsMultiPoEnabled(isMultiPoEnabled || resolvedPoReferences.length > 1);
            setShowPoManager(false);
            setPoReferences(resolvedPoReferences);
            setPoNumber(resolvedPoReferences.length > 1 ? "" : primaryPoNumber || "");
            setDraftPoAttachments(
              resolvedPoReferences.length > 1
                ? []
                : Array.isArray(resolvedPoReferences[0]?.attachments)
                  ? resolvedPoReferences[0].attachments
                  : [],
            );
            setModalPoNumber("");
            setModalPoAttachments([]);
            setEditingPoReferenceIndex(null);
            setGeneratedInfo({ id, number });
          }
        } else {
          const err = await res.json().catch(() => ({}));
          const msg = Array.isArray(err?.message)
            ? err.message.join(", ")
            : err?.message || "Unknown error";
          const isStockErr = err?.code === "INSUFFICIENT_STOCK" || msg.toLowerCase().includes("insufficient stock");
          if (isStockErr) {
            const shortages = Array.isArray(err?.shortages) ? err.shortages : [];
            const shortageText = shortages.length > 0 
              ? shortages.slice(0, 5).map((s: any) => `${s.itemName || 'Item'}: ${s.availableQty} avail / ${s.requiredQty} req`).join("\n")
              : msg;
            
            if ((err?.canOverride || shortages.length > 0) && canOverrideNegativeStock) {
              const confirm = await appConfirm(
                `Stock Shortage Detected:\n\n${shortageText}\n\nWould you like to enable Negative Stock Override? (Admin access detected)`,
                { title: "Inventory Restriction", confirmLabel: "Enable Override", intent: "danger" }
              );
              if (confirm) {
                setStockOverrideEnabled(true);
                const reason = await appPrompt("Enter override reason:", "Manual stock adjustment", { title: "Stock Override" });
                if (reason !== null) {
                  setStockOverrideReason(reason);
                  appNotify("Override enabled. Please click Save again.", "success");
                }
              }
            } else {
              await appAlert(`Inventory Error:\n\n${shortageText}`, { type: "error" });
            }
          } else {
            await appAlert(`Saving Failed:\n\n${msg}`, { type: "error" });
          }
        }
      } catch {
        appNotify("Network error. Check connection.");
      } finally {
        setIsProcessing(false);
      }
    },
    [
      API_URL,
      appAlert,
      appConfirm,
      billing,
      billingTypeConfig,
      canOverrideNegativeStock,
      customer,
      defaultPos,
      draftPoAttachments,
      editingPoReferenceIndex,
      dueDate,
      invoiceNote,
      isMultiPoEnabled,
      isGstMode,
      modalPoAttachments,
      modalPoNumber,
      partialAmount,
      paymentMethod,
      paymentRef,
      poReferences,
      poNumber,
      shopDetails,
      appNotify,
      appPrompt,
      stockOverrideEnabled,
      stockOverrideReason,
      totals,
      vehicleNo,
    ],
  );

  /* ── share ── */
  const handleShare = useCallback(
    async (channel: "EMAIL" | "WHATSAPP") => {
      if (!generatedInfo) return;
      const token = getToken();
      if (!token) return;
      setIsSharing(true);
      try {
        if (channel === "WHATSAPP") {
          const phone = String(customer.phone || "")
            .replace(/\D/g, "")
            .slice(-10);
          if (!phone) {
            appNotify("No phone for WhatsApp", "error");
            return;
          }
          const linkRes = await fetch(
            `${API_URL}/invoices/${generatedInfo.id}/share-link`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
              },
            },
          );
          const lp = await linkRes.json().catch(() => ({}));
          const link =
            lp?.publicUrl ||
            `${window.location.origin}/invoice/shared/${lp?.token}`;
          const msg = `Dear ${customer.name || "Customer"},\n${billingTypeConfig.title} #${generatedInfo.number}\nTotal: ${fmt(totals.grand)}\n${link}`;
          window.open(
            `https://wa.me/91${phone}?text=${encodeURIComponent(msg)}`,
            "_blank",
            "noopener",
          );
        } else {
          const target =
            String(customer.email || "").trim() ||
            (await appPrompt("Enter email:", "", {
              title: `Share ${billingTypeConfig.shortLabel}`,
              placeholder: "Email",
              required: true,
            })) ||
            "";
          if (!target) return;
          await fetch(`${API_URL}/invoices/${generatedInfo.id}/share`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              channels: ["EMAIL"],
              customerEmail: target,
            }),
          });
          appNotify("Shared via email!", "success");
        }
      } catch {
        appNotify("Share failed", "error");
      } finally {
        setIsSharing(false);
      }
    },
    [API_URL, appNotify, appPrompt, billingTypeConfig, customer, generatedInfo, totals.grand],
  );

  // ─── UI ─────────────────────────────────────────────────────────────────
  const inputCls =
    "w-full h-[42px] rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] px-4 text-sm font-medium text-[var(--text-primary)] outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--primary)]/10 transition-all duration-200";
  const labelCls =
    "block text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] mb-2 ml-1";
  const compactInvoiceLabelCls =
    "block text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)] mb-0.5 ml-0.5";
  const compactInvoiceFieldCls =
    `${inputCls} h-8 rounded-lg px-2.5 text-[12.5px]`;
  const lineItemGridTemplate = isGstMode
    ? "minmax(300px, 1fr) 100px 75px 90px 130px 100px 80px 140px 50px"
    : "minmax(300px, 1fr) 100px 75px 90px 130px 100px 140px 50px";
  const previewAmountPaid = isInvoiceBillingType
    ? paymentMethod === "Due"
      ? 0
      : paymentMethod === "Partial"
        ? Number(partialAmount) || 0
        : totals.grand
    : 0;
  const previewBalanceDue = Math.max(0, totals.grand - previewAmountPaid);

  return (
    <div className="flex flex-col h-full w-full bg-[var(--bg-primary)] overflow-hidden">
      {/* ── top bar ─────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between px-4 py-1.5 border-b border-[var(--card-border)] bg-[var(--card-bg)] shrink-0 print:hidden">
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => router.back()}
            className="p-2 rounded-lg hover:bg-[var(--bg-secondary)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
          >
            <ArrowLeft size={18} />
          </button>
          <div className="py-0">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
              New Document
            </p>
            <h1 className="text-base font-black text-[var(--text-primary)] leading-tight">
              Create {billingTypeConfig.title}
            </h1>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* doc type toggle */}
          <div className="hidden sm:flex flex-wrap rounded-lg border border-[var(--card-border)] bg-[var(--bg-secondary)] p-0.5">
            {BILLING_TYPE_OPTIONS.map((option) => (
              <button
                key={option.type}
                onClick={() => handleBillingTypeChange(option.type)}
                className={`px-2.5 py-1.5 text-[10px] font-black uppercase rounded-md transition-all ${billingType === option.type ? "bg-[var(--primary)] text-white shadow-sm" : "text-[var(--text-secondary)]"}`}
              >
                {option.shortLabel}
              </button>
            ))}
          </div>
          <button
            onClick={() => handleGenerate(true)}
            disabled={isProcessing}
            className="hidden sm:flex items-center gap-1.5 h-9 px-4 rounded-lg border border-[var(--card-border)] bg-[var(--card-bg)] text-sm font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] transition-colors disabled:opacity-50"
          >
            <Save size={14} /> Save & New
          </button>
          <button
            onClick={() => handleGenerate(false)}
            disabled={isProcessing}
            className="flex items-center gap-1.5 h-9 px-5 rounded-lg bg-[var(--primary)] text-white text-sm font-black hover:bg-[var(--primary-hover)] transition-colors disabled:opacity-60 shadow-sm"
          >
            {isProcessing ? (
              <RefreshCw size={14} className="animate-spin" />
            ) : (
              <Zap size={14} />
            )}
            Save {billingTypeConfig.shortLabel}
          </button>
        </div>
      </div>

      {/* ── main body ─────────────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto custom-scrollbar bg-[var(--bg-secondary)]/30">
        <div className="px-5 pt-4 pb-5 space-y-6 w-full max-w-none">
          {/* ── BILL TO + INVOICE META ── */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {/* Bill To card */}
              <div className="lg:col-span-8 flex flex-col rounded-[24px] border border-[var(--card-border)] bg-white p-5 shadow-sm hover:shadow-md transition-all duration-300 relative"
                ref={custPanelRef}
              >
                <div className="flex items-center justify-between mb-2 relative">
                  <p className={labelCls}>Bill To</p>
                  <div className="relative">
                    <button
                      onClick={() => setShowCustPanel((v) => !v)}
                      className="flex items-center gap-1 text-[10px] font-bold text-[var(--primary)] hover:underline"
                    >
                      Change Party <ChevronDown size={12} />
                    </button>
                    {showCustPanel && (
                  <div className="absolute top-10 right-0 mt-1 w-[340px] z-50 bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl shadow-2xl p-3 space-y-2">
                    <div className="relative">
                      <Search
                        size={14}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                      />
                      <input
                        autoFocus
                        value={custSearch}
                        onChange={(e) => setCustSearch(e.target.value)}
                        placeholder="Search customer..."
                        className={`${inputCls}`}
                        style={{ paddingLeft: '48px' }}
                      />
                    </div>
                    <div className="max-h-52 overflow-y-auto space-y-1">
                      <button
                        onClick={selectWalkin}
                        className={`w-full text-left px-3 py-2 rounded-lg text-sm font-bold hover:bg-[var(--bg-secondary)] transition-colors ${customer.isWalkin ? "bg-[var(--primary)]/10 text-[var(--primary)]" : "text-[var(--text-primary)]"}`}
                      >
                        <User size={12} className="inline mr-1.5" />
                        Walk-in Customer
                      </button>
                      {custLoading && (
                        <p className="text-xs text-center text-[var(--text-muted)] py-2">
                          Loading…
                        </p>
                      )}
                      {filteredCustomers.map((c) => (
                        <button
                          key={c.id || c.name}
                          onClick={() => selectCustomer(c)}
                          className={`w-full text-left px-3 py-2 rounded-lg text-sm hover:bg-[var(--bg-secondary)] transition-colors ${customer.id === c.id ? "bg-[var(--primary)]/10" : ""}`}
                        >
                          <p className="font-bold text-[var(--text-primary)] ">
                            {c.name}
                          </p>
                          <p className="text-[10px] text-[var(--text-muted)]">
                            {c.phone}
                            {c.gstin ? ` · ${c.gstin}` : ""}
                          </p>
                        </button>
                      ))}
                    </div>
                    <button
                      onClick={() => {
                        setShowCustPanel(false);
                        setShowAddCust(true);
                      }}
                      className="w-full h-8 flex items-center justify-center gap-1.5 text-xs font-black text-[var(--primary)] bg-[var(--primary)]/5 rounded-lg hover:bg-[var(--primary)]/10 transition-colors"
                    >
                      <Plus size={12} /> Add New Customer
                    </button>
                  </div>
                )}
                  </div>
                </div>

                {customer.name ? (
                  <div className="flex flex-col gap-3">
                    <div className="flex items-start gap-3 border-b border-[var(--card-border)] pb-2.5">
                        <div className="w-10 h-10 rounded-xl bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center font-black text-sm shrink-0">
                        {customer.isWalkin ? (
                            <User size={18} />
                        ) : (
                            customer.name.substring(0, 2).toUpperCase()
                        )}
                        </div>
                        <div className="min-w-0 flex-1">
                        <p className="font-black text-[var(--text-primary)] text-base ">
                            {customer.name}
                        </p>
                        {isGstMode && customer.gstin && (
                            <p className="text-[10px] font-bold text-[var(--primary)] font-mono mt-0.5">
                            GST: {customer.gstin}
                            </p>
                        )}
                        </div>
                    </div>
                    
                    {/* Editable customer fields */}
                    <div className="flex flex-col gap-2.5 text-xs w-full">
                        <div className="grid grid-cols-2 gap-2.5 w-full">
                            <div className="col-span-1">
                                <label className="text-[10px] uppercase text-[var(--text-muted)] font-black tracking-widest mb-1.5 block">Phone Number</label>
                                <input 
                                    value={customer.phone || ''} 
                                    onChange={e => {
                                        billing.setCustomer({...customer, phone: e.target.value});
                                    }}
                                    className="w-full h-8 rounded-lg border border-[var(--card-border)] bg-[var(--bg-secondary)] px-2 font-medium text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                                />
                            </div>
                            <div className="col-span-1">
                                <label className="text-[10px] uppercase text-[var(--text-muted)] font-black tracking-widest mb-1.5 block">Place of Supply</label>
                                {isGstMode ? (
                                    <input 
                                        value={customer.placeOfSupply || ''} 
                                        onChange={e => {
                                            billing.setCustomer({...customer, placeOfSupply: e.target.value});
                                        }}
                                        className="w-full h-8 rounded-lg border border-[var(--card-border)] bg-[var(--bg-secondary)] px-2 font-medium text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                                    />
                                ) : (
                                    <input disabled value="N/A" className="w-full h-8 rounded-lg border border-[var(--card-border)] bg-gray-100 px-2 font-medium text-[var(--text-muted)] cursor-not-allowed" />
                                )}
                            </div>
                        </div>
                        
                        <div className="grid grid-cols-2 gap-2.5 w-full">
                            <div className="col-span-1">
                                <div className="flex items-center justify-between mb-1.5 h-6"><label className="text-[10px] uppercase text-[var(--text-muted)] font-black tracking-widest">Billing Address</label></div>
                                <textarea 
                                    value={customer.billingAddress || ''} 
                                    onChange={e => {
                                        billing.setCustomer({...customer, billingAddress: e.target.value});
                                    }}
                                    rows={1}
                                    className="w-full rounded-lg border border-[var(--card-border)] bg-[var(--bg-secondary)] px-2 py-1.5 text-xs font-medium text-[var(--text-primary)] outline-none focus:border-[var(--primary)] resize-none"
                                />
                            </div>
                            
                            <div className="col-span-1">
                                <div className="flex items-center justify-between mb-1.5 h-6">
                                    <label className="text-[10px] uppercase text-[var(--text-muted)] font-black tracking-widest">
                                        Shipping Address
                                    </label>
                                    <label className="inline-flex items-center gap-1.5 cursor-pointer group">
                                        <span className={`text-[10px] pr-2 font-black uppercase tracking-widest ${customer.sameAsBilling ? 'text-[var(--primary)]' : 'text-[var(--text-muted)]'}`}>
                                            Same as Billing
                                        </span>
                                        <Switch
                                            checked={!!customer.sameAsBilling}
                                            onChange={(checked) => {
                                                billing.setCustomer({...customer, sameAsBilling: checked, shippingAddress: checked ? customer.billingAddress : (customer.shippingAddress || '')});
                                            }}
                                            size="sm" ariaLabel="Toggle"
                                        /> 
                                    </label>
                                </div>
                                {!customer.sameAsBilling ? (
                                    <textarea 
                                        value={customer.shippingAddress || ''} 
                                        onChange={e => {
                                            billing.setCustomer({...customer, shippingAddress: e.target.value});
                                        }}
                                        rows={1}
                                        className="w-full rounded-lg border border-[var(--card-border)] bg-[var(--bg-secondary)] px-2 py-1.5 text-xs font-medium text-[var(--text-primary)] outline-none focus:border-[var(--primary)] resize-none"
                                    />
                                ) : (
                                    <textarea 
                                        value="Same as Billing" 
                                        disabled
                                        rows={1}
                                        className="w-full rounded-lg border border-[var(--card-border)] bg-gray-50 px-2 py-1.5 text-xs font-medium text-[var(--text-muted)] outline-none resize-none cursor-not-allowed"
                                    />
                                )}
                            </div>
                        </div>
                    </div>
                  </div>
                ) : (
                  <button
                    onClick={() => setShowCustPanel(true)}
                    className="w-full h-16 rounded-xl border-2 border-dashed border-[var(--card-border)] flex items-center justify-center gap-2 text-sm font-bold text-[var(--text-muted)] hover:border-[var(--primary)] hover:text-[var(--primary)] transition-colors"
                  >
                    <User size={16} /> + Add Party
                  </button>
                )}
              </div>
              {/* Document Details card */}
              <div className="lg:col-span-4 flex flex-col rounded-[24px] border border-[var(--card-border)] bg-white px-3 py-2.5 shadow-sm hover:shadow-md transition-all duration-300 space-y-2">
                <div className="flex items-center gap-1.5">
                  <div className="flex h-5 w-5 items-center justify-center rounded bg-amber-500/10 text-amber-600"><FileText size={12} /></div>
                  <p className="block text-[11px] font-black uppercase tracking-wider text-[var(--text-secondary)]">
                    Document Details
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-x-2 gap-y-1.5 flex-1">
                <div>
                  <label className={compactInvoiceLabelCls}>Document Date</label>
                  <input
                    type="date"
                    value={invoiceDate}
                    onChange={(e) => setInvoiceDate(e.target.value)}
                    className={compactInvoiceFieldCls}
                  />
                </div>
                <div>
                  <label className={compactInvoiceLabelCls}>Payment Days</label>
                  <input
                    type="number"
                    min="0"
                    value={paymentDays}
                    onChange={(e) => setPaymentDays(e.target.value)}
                    placeholder="e.g. 15"
                    className={compactInvoiceFieldCls}
                  />
                </div>
                <div>
                  <label className={compactInvoiceLabelCls}>Due Date</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => {
                      setDueDate(e.target.value);
                      setPaymentDays("");
                    }}
                    className={compactInvoiceFieldCls}
                  />
                </div>
                <div>
                  <label className={compactInvoiceLabelCls}>
                    {isMultiPoEnabled ? "PO References" : "PO Number"}
                  </label>
                  {isMultiPoEnabled ? (
                    <button
                      type="button"
                      onClick={() => setShowPoManager(true)}
                      className="flex h-8 w-full items-center gap-2 rounded-lg border border-[var(--card-border)] bg-[var(--card-bg)] px-2.5 text-left text-[12.5px] font-medium text-[var(--text-primary)] outline-none transition-all duration-200 hover:border-[var(--primary)]/30 focus-visible:border-[var(--primary)] focus-visible:ring-4 focus-visible:ring-[var(--primary)]/10"
                    >
                      <span className="min-w-0 flex-1 truncate">{multiPoSummaryValue}</span>
                      <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-[var(--primary)]">
                        Manage
                      </span>
                    </button>
                  ) : (
                    <input
                      type="text"
                      value={poNumber}
                      onChange={(e) => setPoNumber(e.target.value)}
                      placeholder="Optional"
                      className={compactInvoiceFieldCls}
                    />
                  )}
                </div>
                <div>
                  <label className={compactInvoiceLabelCls}>Vehicle No.</label>
                  <input
                    type="text"
                    value={vehicleNo}
                    onChange={(e) => setVehicleNo(e.target.value)}
                    placeholder="KA-01-AB-1234"
                    className={compactInvoiceFieldCls}
                  />
                </div>
                <div>
                  <label className={compactInvoiceLabelCls}>
                    {isMultiPoEnabled ? "PO Dialog" : "PO Attachment"}
                  </label>
                  {isMultiPoEnabled ? (
                    <button
                      type="button"
                      onClick={() => setShowPoManager(true)}
                      className="flex h-8 w-full items-center gap-2 rounded-lg border border-[var(--card-border)] bg-[var(--card-bg)] px-2.5 text-left text-[12.5px] font-medium text-[var(--text-primary)] outline-none transition-all duration-200 hover:border-[var(--primary)]/30 focus-visible:border-[var(--primary)] focus-visible:ring-4 focus-visible:ring-[var(--primary)]/10"
                    >
                      <span className="min-w-0 flex-1 truncate">{multiPoStatusText}</span>
                      <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-[var(--primary)]">
                        Open
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleAttachSinglePoFiles}
                      disabled={isUploadingAttachments}
                      aria-label="Upload purchase order attachment"
                      className={`w-full h-8 rounded-lg border border-[var(--card-border)] bg-[var(--card-bg)] px-2.5 text-[12.5px] font-medium outline-none transition-all duration-200 flex items-center gap-2 text-left focus-visible:border-[var(--primary)] focus-visible:ring-4 focus-visible:ring-[var(--primary)]/10 disabled:opacity-60 ${draftPoAttachments.length > 0 ? "border-[var(--primary)]/30 bg-[var(--primary)]/5 text-[var(--text-primary)]" : "text-[var(--text-muted)]"}`}
                    >
                      <span className="min-w-0 flex-1 truncate">
                        {poAttachmentFieldValue}
                      </span>
                      <span className={`shrink-0 text-[10px] font-semibold uppercase tracking-wider ${draftPoAttachments.length > 0 ? "text-[var(--primary)]" : "text-[var(--text-muted)]"}`}>
                        {draftPoAttachments.length > 0
                          ? `${draftPoAttachments.length} file${draftPoAttachments.length === 1 ? "" : "s"}`
                          : "Browse"}
                      </span>
                      <Paperclip
                        size={13}
                        className={draftPoAttachments.length > 0 ? "shrink-0 text-[var(--primary)]" : "shrink-0 text-[var(--text-muted)]"}
                      />
                    </button>
                  )}
                </div>
                <div className="col-span-2 flex items-center justify-between gap-2 rounded-lg border border-[var(--card-border)] bg-[var(--bg-secondary)]/35 px-2.5 py-1">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <p className="text-[10px] font-black uppercase tracking-wider text-[var(--text-secondary)]">
                        Multiple PO?
                      </p>
                      <CircleHelp size={12} className="text-[var(--text-muted)]" />
                    </div>
                    <p className="truncate text-[10px] text-[var(--text-muted)]">
                      {isMultiPoEnabled
                        ? multiPoStatusText
                        : "Only for multi-PO bills."}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {!isMultiPoEnabled && (poNumber.trim() || draftPoAttachments.length > 0) && (
                      <button
                        type="button"
                        onClick={clearSinglePoDraft}
                        className="inline-flex items-center gap-1 rounded-md border border-[var(--card-border)] px-2 py-1 text-[9px] font-black uppercase tracking-wider text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors"
                      >
                        Clear
                      </button>
                    )}
                    {isMultiPoEnabled && (
                      <button
                        type="button"
                        onClick={() => setShowPoManager(true)}
                        className="inline-flex items-center gap-1 rounded-md border border-[var(--card-border)] px-2 py-1 text-[9px] font-black uppercase tracking-wider text-[var(--primary)] hover:bg-[var(--primary)]/5 transition-colors"
                      >
                        Open
                      </button>
                    )}
                    <Switch
                      checked={isMultiPoEnabled}
                      onChange={(checked) => {
                        void handleMultiplePoToggle(checked);
                      }}
                      size="sm"
                      ariaLabel="Toggle multiple purchase orders"
                    />
                  </div>
                </div>
                <input
                  ref={singlePoAttachmentInputRef}
                  type="file"
                  multiple
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.csv,.doc,.docx,.xls,.xlsx"
                  className="hidden"
                  onChange={handleSinglePoFilesChange}
                />
                <input
                  ref={modalPoAttachmentInputRef}
                  type="file"
                  multiple
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.csv,.doc,.docx,.xls,.xlsx"
                  className="hidden"
                  onChange={handleModalPoFilesChange}
                />
              </div>
            </div>
          </div>

            {/* ── LINE ITEMS TABLE ── */}
            <div className="rounded-[24px] border border-[var(--card-border)] bg-[var(--card-bg)] shadow-sm">
              {/* search bar */}
              <div
                className="flex items-center gap-3 p-4 border-b border-[var(--card-border)] bg-[var(--bg-secondary)]/30 rounded-t-[24px]"
                ref={searchRef}
              >
                <div className="relative flex-1">
                  <Search
                    size={14}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                  />
                  <input
                    ref={searchInputRef}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onFocus={() => searchQuery && setShowResults(true)}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowDown") {
                        e.preventDefault();
                        setSelectedIndex((i) =>
                          Math.min(i + 1, filteredProducts.length - 1),
                        );
                      } else if (e.key === "ArrowUp") {
                        e.preventDefault();
                        setSelectedIndex((i) => Math.max(i - 1, 0));
                      } else if (e.key === "Enter" && selectedIndex >= 0) {
                        addToCart(filteredProducts[selectedIndex]);
                      } else if (e.key === "Escape") setShowResults(false);
                    }}
                    placeholder="Quick search: Type item name, SKU or HSN…"
                    className="w-full h-11 rounded-xl border border-[var(--card-border)] bg-white pr-4 text-sm font-medium text-[var(--text-primary)] outline-none focus:border-[var(--primary)] focus:shadow-[0_0_0_4px_var(--primary)/10] transition-all"
                    style={{ paddingLeft: '52px' }}
                  />
                  {/* dropdown */}
                  {showResults && filteredProducts.length > 0 && (
                    <div className="absolute top-full left-0 mt-1 w-full max-h-64 overflow-y-auto bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl shadow-xl z-50">
                      {filteredProducts.map((p, idx) => (
                        <button
                          key={String(p.id)}
                          onClick={() => addToCart(p)}
                          className={`w-full text-left px-4 py-2.5 flex items-center justify-between hover:bg-[var(--bg-secondary)] transition-colors ${idx === selectedIndex ? "bg-[var(--primary)]/10" : ""}`}
                        >
                          <div>
                            <p className="text-sm font-bold text-[var(--text-primary)]">
                              {p.name}
                            </p>
                            <p className="text-[10px] text-[var(--text-muted)]">
                              {p.sku}
                              {p.hsn ? ` · HSN: ${p.hsn}` : ""}
                            </p>
                          </div>
                          <div className="text-right shrink-0 ml-4">
                            <p className="text-sm font-black text-[var(--primary)]">
                              {fmt(p.price)}
                            </p>
                            <p className="text-[10px] font-bold text-[var(--primary)] bg-[var(--primary)]/5 px-2 py-0.5 rounded-full inline-block mt-1">Stock: {p.stock} {p.unit}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <button
                  onClick={addCustomItem}
                  className="flex items-center gap-1.5 h-9 px-3 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-black hover:bg-emerald-100 border border-emerald-200 transition-colors shrink-0"
                >
                  <Plus size={13} /> Add Row
                </button>
              </div>

              {/* table header */}
              <div
                className="grid gap-2.5 text-[11px] items-center font-bold uppercase tracking-[0.1em] text-[var(--text-muted)] border-b border-[var(--card-border)] px-4 py-3 bg-[var(--bg-secondary)]/50 backdrop-blur-sm"
                style={{
                  gridTemplateColumns: lineItemGridTemplate,
                }}
              >
                <span>Item / Service</span>
                <span className="text-center">HSN/SAC</span>
                <span className="text-center">Qty</span>
                <span className="text-center">Unit</span>
                <span className="text-center">Price (₹)</span>
                <span className="text-center">Disc.</span>
                {isGstMode && <span className="text-center">Tax %</span>}
                <span className="text-right">Amount</span>
                <span></span>
              </div>

              {/* rows */}
              {billing.cart.length === 0 ? (
                <div className="py-12 text-center text-[var(--text-muted)]">
                  <FileText size={32} className="mx-auto mb-2 opacity-30" />
                  <p className="text-sm font-bold">No items added yet</p>
                  <p className="text-xs mt-1">
                    Search above or click "Add Row"
                  </p>
                </div>
              ) : (
                <div>
                  {billing.cart.map((item, idx) => {
                    const lineTotal = round2(
                      (Number(item.price) || 0) * (Number(item.qty) || 0),
                    );
                    const dt = normDiscType(item.itemDiscountType);
                    const dv = normDiscValue(item.itemDiscountValue, dt);
                    const lineDisc = resolveDiscount(lineTotal, dt, dv);
                    const lineNet = lineTotal - lineDisc;
                    
                    // Display Net Amount (excluding tax) so sum of column equals Subtotal
                    // If inclusive, subtract the built-in tax to show base taxable value.
                    const rate = isGstMode ? Number(item.gstRate) || 0 : 0;
                    const taxInclusivePortion = shopDetails.gstMode === "inclusive" 
                      ? (lineNet * rate) / (100 + rate) 
                      : 0;
                      
                    const amount = round2(lineNet - taxInclusivePortion);
                    
                    const idKey = String(item.id);
                    return (
                      <div
                        key={idKey}
                        className={`grid items-start px-3 py-3 gap-2.5 border-b border-[var(--card-border)]/50 hover:bg-[var(--bg-secondary)]/50 transition-colors ${idx % 2 === 0 ? "" : "bg-[var(--bg-secondary)]/20"}`}
                        style={{
                          gridTemplateColumns: lineItemGridTemplate,
                        }}
                      >
                        <div className="space-y-1 self-start">
                          <div className="relative">
                          <input
                            ref={(node) => setItemNameInputRef(idKey, node)}
                            value={item.name}
                            onChange={(e) =>
                              billing.updateItem?.(idKey, {
                                name: e.target.value,
                              })
                              }
                              onFocus={() => setActiveSuggestions(idKey)}
                              onBlur={() => setTimeout(() => setActiveSuggestions(null), 200)}
                              placeholder="Type to search..."
                              className="w-full h-[42px] rounded-lg border border-[var(--card-border)] bg-[var(--bg-secondary)] px-3 text-sm font-medium text-[var(--text-primary)] outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/15 placeholder:text-[var(--text-muted)]"
                            />
                            {activeSuggestions === idKey && item.name && (
                              <div className="absolute top-10 left-0 w-[280px] mt-1 bg-white border border-[var(--card-border)] rounded shadow-xl z-50 max-h-68 overflow-y-auto">
                                 {products.filter(p => {
                                   const t = (item.name||"").toLowerCase();
                                   if(!t) return true;
                                   return (p.name||"").toLowerCase().includes(t) || 
                                          (p.sku||"").toLowerCase().includes(t) || 
                                          ((p as any).itemCode||"").toLowerCase().includes(t) || 
                                          (p.hsn || (p as any).hsnCode || "").toLowerCase().includes(t);
                                 }).slice(0, 10).map((p, i) => (
                                   <button
                                     key={p.id || i}
                                     className="w-full text-left px-3 py-1.5 hover:bg-[var(--primary)]/10 text-xs transition-colors border-b border-[var(--card-border)]/50 last:border-b-0"
                                     onClick={() => {
                                        billing.updateItem?.(idKey, {
                                          name: p.name,
                                          description: String(p.description || item.description || "").trim(),
                                          sku: p.sku || "",
                                          hsn: p.hsn || (p as any).hsnCode || "",
                                          price: p.price || 0,
                                          gstRate: normalizeGstRate(p.taxRate || (p as any).gstRate) || 0,
                                          unit: p.unit || shopDetails.defaultUnit || "PCS"
                                        });
                                        setActiveSuggestions(null);
                                     }}
                                   >
                                      <div className="font-bold text-[var(--text-primary)]">{p.name}</div>
                                      <div className="flex justify-between text-[10px] text-[var(--text-muted)] mt-0.5">
                                        <span>
                                          {p.sku || "-"}
                                          {p.hsn ? ` · HSN: ${p.hsn}` : ""}
                                        </span>
                                        <span className="font-bold">₹{p.price || 0}</span>
                                      </div>
                                   </button>
                                 ))}
                                 {products.filter(p => {
                                   const t = (item.name||"").toLowerCase();
                                   if(!t) return true;
                                   return (p.name||"").toLowerCase().includes(t) || 
                                          (p.sku||"").toLowerCase().includes(t) || 
                                          ((p as any).itemCode||"").toLowerCase().includes(t) || 
                                          (p.hsn || (p as any).hsnCode || "").toLowerCase().includes(t);
                                 }).length === 0 && (
                                   <div className="px-3 py-2 text-xs text-[var(--text-muted)]">No items found matching "{item.name}"</div>
                                 )}
                              </div>
                            )}
                          </div>
                          <textarea
                            rows={2}
                            value={String(item.description || "")}
                            onChange={(e) =>
                              billing.updateItem?.(idKey, {
                                description: e.target.value,
                              })
                            }
                            placeholder="Description (optional, multi-line)"
                            className="w-full resize-y min-h-[2.7rem] max-h-28 rounded-lg border border-[var(--card-border)] bg-[var(--bg-secondary)] px-3 py-1.5 text-[11px] leading-4 text-[var(--text-secondary)] outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/15 placeholder:text-[var(--text-muted)]"
                          />
                        </div>
                        <input
                          value={item.hsn || ""}
                          onChange={(e) =>
                            billing.updateItem?.(idKey, { hsn: e.target.value })
                          }
                          placeholder="HSN / SAC"
                          className="self-start w-full h-[42px] text-xs text-center font-mono font-medium text-[var(--text-primary)] bg-[var(--bg-secondary)] outline-none border border-[var(--card-border)] rounded-lg focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/15 placeholder:text-[var(--text-muted)]"
                        />
                        <input
                          value={qtyDrafts[idKey] ?? String(item.qty)}
                          onChange={(e) => {
                            const v = e.target.value.replace(/[^0-9.]/g, "");
                            setQtyDrafts((p) => ({ ...p, [idKey]: v }));
                            const n = Number(v);
                            if (Number.isFinite(n)) {
                              if (!String(item.id).startsWith("custom-")) {
                                const available = Number(item.stock) || 0;
                                if (n > available) {
                                  if (available <= 0) {
                                    appAlert(`Out of Stock!\n\n${item.name} has 0 quantity available.`, { type: "error" });
                                    billing.updateQty(idKey, 0);
                                    setQtyDrafts((p) => ({ ...p, [idKey]: "0" }));
                                    return;
                                  } else {
                                    appAlert(`Insufficient Stock!\n\nOnly ${available} available for ${item.name}. Applying available quantity.`, { type: "warning" });
                                    billing.updateQty(idKey, available);
                                    setQtyDrafts((p) => ({ ...p, [idKey]: String(available) }));
                                    return;
                                  }
                                }
                              }
                              billing.updateQty(idKey, n);
                            }
                          }}
                          onBlur={() =>
                            setQtyDrafts((p) => {
                              const n = { ...p };
                              delete n[idKey];
                              return n;
                            })
                          }
                          className="v-input-sm text-center font-bold px-1 w-full h-[42px]"
                        />
                        <select
                          value={item.unit || shopDetails.defaultUnit || "PCS"}
                          onChange={(e) => billing.updateItem?.(idKey, { unit: e.target.value })}
                          disabled={!String(item.id).startsWith("custom-")}
                          className={`v-select-sm text-center font-bold px-1 w-full h-[42px] ${!String(item.id).startsWith("custom-") ? "cursor-not-allowed opacity-80" : ""}`}
                        >
                          {(() => {
                            if (!String(item.id).startsWith("custom-")) {
                              const itemUnit = (item.unit || shopDetails.defaultUnit || "PCS").toUpperCase().trim();
                              return <option value={itemUnit}>{itemUnit}</option>;
                            }
                            const baseUnits: string[] = shopDetails.activeUnits?.length
                              ? shopDetails.activeUnits
                              : ["PCS", "KGS", "NOS", "SET", "BOX", "MTR", "PKT", "BAG", "UNT", "ROL", "CAN", "BTL"];
                            const itemUnit = (item.unit || "").toUpperCase().trim();
                            const allUnits = itemUnit && !baseUnits.map(u => u.toUpperCase()).includes(itemUnit)
                              ? [itemUnit, ...baseUnits]
                              : baseUnits;
                            return allUnits.map(u => <option key={u} value={u}>{u}</option>);
                          })()}
                        </select>
                        <div className="relative h-[42px]">
                          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] font-black text-[10px] pointer-events-none">
                            ₹
                          </span>
                          <input
                            value={priceDrafts[idKey] ?? String(item.price)}
                            onChange={(e) => {
                              const v = e.target.value.replace(/[^0-9.]/g, "");
                              setPriceDrafts((p) => ({ ...p, [idKey]: v }));
                              const n = Number(v);
                              if (Number.isFinite(n))
                                billing.updatePrice(idKey, n);
                            }}
                            onBlur={() =>
                              setPriceDrafts((p) => {
                                const n = { ...p };
                                delete n[idKey];
                                return n;
                              })
                            }
                             className="v-input-sm w-full text-right font-bold pl-7 pr-3 h-[42px]"
                          />
                        </div>

                        <div className="self-start h-[42px] w-full flex rounded-lg border border-[var(--card-border)] bg-[var(--bg-secondary)] focus-within:border-[var(--primary)] focus-within:ring-2 focus-within:ring-[var(--primary)]/15 text-sm overflow-hidden">
                          <input
                            value={item.itemDiscountValue || ""}
                            onChange={(e) => {
                              const v = Number(e.target.value);
                              billing.updateItem(idKey, {
                                itemDiscountType:
                                  item.itemDiscountType === "AMOUNT"
                                    ? "AMOUNT"
                                    : "PERCENT",
                                itemDiscountValue: v || 0,
                              });
                            }}
                            placeholder="0"
                            className="w-full text-center bg-transparent outline-none font-bold text-[var(--primary)] px-2"
                          />
                          <button
                            onClick={() =>
                              billing.updateItem(idKey, {
                                itemDiscountType:
                                  item.itemDiscountType === "AMOUNT"
                                    ? "PERCENT"
                                    : "AMOUNT",
                              })
                            }
                            className="text-[10px] font-black w-6 flex items-center justify-center shrink-0 opacity-50 hover:opacity-100"
                          >
                            {item.itemDiscountType === "AMOUNT" ? "₹" : "%"}
                          </button>
                        </div>

                        {isGstMode && (
                          <select
                            value={rate}
                            onChange={(e) =>
                              billing.updateItem?.(idKey, {
                                gstRate: Number(e.target.value),
                              })
                            }
                             className="v-select-sm w-full text-center font-bold px-1 h-[42px]"
                          >
                            {buildGstRateOptions(configuredGstRates, rate).map(
                              (r) => (
                                <option key={r} value={r}>
                                  {r}%
                                </option>
                              ),
                            )}
                          </select>
                        )}
                        <div className="self-start flex items-center justify-end w-full h-[42px] px-3 bg-[var(--bg-secondary)]/30 rounded-lg overflow-hidden">
                           <span className="text-[14px] font-black text-right text-[var(--primary)] truncate" title={fmt(amount)}>
                             {fmt(amount)}
                           </span>
                        </div>
                        <div className="flex items-center justify-center h-[42px]">
                          <button
                            type="button"
                            onClick={() => billing.removeItem(idKey)}
                            className="w-10 h-10 flex items-center justify-center text-red-500 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all duration-200 group-hover:scale-110 shadow-sm border border-transparent hover:border-red-100"
                            title="Remove Item"
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              <div className="p-3 border-t border-[var(--card-border)] bg-[var(--bg-secondary)]/40 rounded-b-[24px]">
                <button
                  type="button"
                  onClick={addCustomItem}
                  className="flex items-center gap-2 h-9 px-4 rounded-lg bg-emerald-50 text-emerald-700 text-sm font-bold hover:bg-emerald-100 border border-emerald-200 transition-all shadow-sm"
                >
                  <Plus size={16} /> Add Row
                </button>
              </div>
            </div>

            {/* ── SUMMARY & PAYMENT ── */}
            <div className="rounded-[32px] border-2 border-[var(--primary)]/10 bg-[var(--primary)]/[0.02] p-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start w-full print:hidden mt-8 mb-12 shadow-sm relative overflow-hidden">
              <div className="absolute top-0 right-0 w-64 h-64 bg-[var(--primary)]/5 blur-[100px] -mr-32 -mt-32 rounded-full pointer-events-none" />
              {/* Left Column: Summary & Notes */}
              <div className="lg:col-span-7 space-y-4">
                <div className="space-y-1.5">
                  <p className={labelCls}>Summary</p>
                  
                  {/* Bill-wide discount */}
                  <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] p-3 mb-2 flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-black uppercase text-[var(--text-secondary)]">
                        Overall Bill Disc.
                      </label>
                      <Switch
                        checked={billing.isBillDiscountEnabled}
                        onChange={(c) => billing.setIsBillDiscountEnabled(c)}
                        size="sm" ariaLabel="Toggle"
                      />
                    </div>
                    {billing.isBillDiscountEnabled && (
                      <div className="flex gap-2">
                        <select
                          value={billing.billDiscountType}
                          onChange={(e) => billing.setBillDiscountType(e.target.value as any)}
                          className="h-[42px] rounded-lg border border-[var(--card-border)] bg-[var(--bg-secondary)] text-xs font-black px-3 outline-none cursor-pointer hover:border-[var(--primary)] transition-colors"
                        >
                          <option value="PERCENT">% Percent</option>
                          <option value="AMOUNT">₹ Amount</option>
                        </select>
                        <input
                          type="number"
                          min="0"
                          value={billing.billDiscountValue || ""}
                          onChange={(e) => billing.setBillDiscountValue(Number(e.target.value) || 0)}
                          placeholder="0.00"
                          className="h-[42px] flex-1 rounded-lg border border-[var(--card-border)] bg-[var(--bg-secondary)] px-3 text-sm font-black text-[var(--primary)] outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/15 transition-all text-right"
                        />
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl bg-[var(--bg-secondary)] p-4 space-y-2 text-sm border border-[var(--card-border)]/50">
                    <div className="flex justify-between items-center text-[var(--text-secondary)]">
                      <span className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-tight">Subtotal</span>
                      <div className="flex items-center gap-2">
                        <span className="text-[var(--text-muted)] font-black text-[10px] w-4 text-center">₹</span>
                        <span className="font-bold text-[var(--text-primary)] text-right min-w-[100px]">
                          {Number((totals as any).grossTotal || totals.subtotal).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                    </div>
                    {totals.itemDisc > 0 && (
                      <div className="flex justify-between items-center text-emerald-600">
                        <span className="text-xs font-medium uppercase tracking-tight">Item Discount</span>
                        <div className="flex items-center gap-2">
                          <span className="font-black text-[10px] w-4 text-center">-</span>
                          <span className="font-bold text-right min-w-[100px]">
                            {Number(totals.itemDisc).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </div>
                      </div>
                    )}
                    {totals.billDisc > 0 && (
                      <div className="flex justify-between items-center text-emerald-600">
                        <span className="text-xs font-medium uppercase tracking-tight">Bill Discount</span>
                        <div className="flex items-center gap-2">
                          <span className="font-black text-[10px] w-4 text-center">-</span>
                          <span className="font-bold text-right min-w-[100px]">
                            {Number(totals.billDisc).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </div>
                      </div>
                    )}
                    {isGstMode && (
                      <div className="space-y-2 border-t border-[var(--card-border)]/30 pt-2">
                        {totals.interState ? (
                          <div className="flex justify-between items-center text-[var(--text-secondary)]">
                            <span className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-tight">IGST</span>
                            <div className="flex items-center gap-2">
                              <span className="text-[var(--text-muted)] font-black text-[10px] w-4 text-center">₹</span>
                              <span className="font-bold text-[var(--text-primary)] text-right min-w-[100px]">
                                {Number(totals.igst).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="flex justify-between items-center text-[var(--text-secondary)]">
                              <span className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-tight">CGST</span>
                              <div className="flex items-center gap-2">
                                <span className="text-[var(--text-muted)] font-black text-[10px] w-4 text-center">₹</span>
                                <span className="font-bold text-[var(--text-primary)] text-right min-w-[100px]">
                                  {Number(totals.cgst).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </span>
                              </div>
                            </div>
                            <div className="flex justify-between items-center text-[var(--text-secondary)]">
                              <span className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-tight">SGST</span>
                              <div className="flex items-center gap-2">
                                <span className="text-[var(--text-muted)] font-black text-[10px] w-4 text-center">₹</span>
                                <span className="font-bold text-[var(--text-primary)] text-right min-w-[100px]">
                                  {Number(totals.sgst).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </span>
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    )}
                    
                    <div className="flex justify-between items-center pt-1 border-t border-[var(--card-border)]/30">
                      <span className="text-[var(--text-muted)] text-xs font-bold">Round Off</span>
                      <Switch
                        checked={billing.roundOff}
                        onChange={(c) => billing.setRoundOff(c)}
                        size="sm" ariaLabel="Toggle"
                      />
                    </div>

                    <div className="border-t-2 border-[var(--primary)]/10 pt-4 flex justify-between items-end">
                      <span className="font-bold text-[var(--text-primary)] uppercase tracking-[0.2em] text-[10px] pb-1.5 opacity-60">Total Payable</span>
                      <div className="flex flex-col items-end">
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-[var(--primary)] font-black text-sm">₹</span>
                          <span className="text-4xl font-black tracking-tight text-[var(--primary)]">
                            {Number(totals.grand).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </div>
                        <p className="text-[9px] font-bold text-[var(--text-muted)] uppercase tracking-widest mt-1">Inclusive of all taxes</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] p-4">
                  <label className={`${labelCls} mb-2`}>Notes / Terms</label>
                  <textarea
                    value={invoiceNote}
                    onChange={(e) => setInvoiceNote(e.target.value)}
                    rows={2}
                    placeholder="Add invoice notes..."
                    className="w-full rounded-lg border border-[var(--card-border)] bg-[var(--bg-secondary)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all resize-none"
                  />
                  {poReferences.length > 0 && (
                    <div className="mt-3 space-y-2">
                      <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[var(--text-muted)]">
                        PO References ({poReferences.length})
                      </p>
                      {poReferences.map((reference, referenceIndex) => (
                        <div
                          key={`${reference.poNumber}-${referenceIndex}`}
                          className="rounded-lg border border-[var(--card-border)] bg-[var(--bg-secondary)] px-3 py-3"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-[10px] font-black uppercase tracking-wider text-[var(--text-muted)]">
                                PO Number
                              </p>
                              <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                                {reference.poNumber}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => removePoReference(referenceIndex)}
                              className="text-[var(--text-muted)] hover:text-red-500 transition-colors"
                              aria-label={`Remove ${reference.poNumber}`}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                          {reference.attachments.length > 0 ? (
                            <div className="mt-2 space-y-1.5">
                              {reference.attachments.map((file, attachmentIndex) => (
                                <div
                                  key={`${file.name}-${attachmentIndex}`}
                                  className="flex items-center justify-between gap-3 rounded-md border border-[var(--card-border)] bg-[var(--card-bg)] px-2.5 py-2"
                                >
                                  <div className="min-w-0">
                                    <p
                                      className="truncate text-xs font-semibold text-[var(--text-primary)]"
                                      title={file.name}
                                    >
                                      {file.name}
                                    </p>
                                    <p className="text-[10px] text-[var(--text-muted)]">
                                      {file.size > 0
                                        ? `${(file.size / 1024 / 1024).toFixed(2)} MB`
                                        : "Uploaded"}
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-3 shrink-0">
                                    {file.url && (
                                      <a
                                        href={file.url}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="text-[10px] font-bold uppercase tracking-wider text-[var(--primary)] hover:underline"
                                      >
                                        View
                                      </a>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() =>
                                        removePoReferenceAttachment(
                                          referenceIndex,
                                          attachmentIndex,
                                        )
                                      }
                                      className="text-[var(--text-muted)] hover:text-red-500 transition-colors"
                                      aria-label={`Remove ${file.name}`}
                                    >
                                      <X size={12} />
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="mt-2 text-[11px] text-[var(--text-muted)]">
                              No attachment linked to this PO.
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Payment & Save */}
              <div className="lg:col-span-5 space-y-6">
                {isInvoiceBillingType ? (
                  <div className="space-y-3">
                    <p className={labelCls}>Payment Method</p>
                    <div className="grid grid-cols-2 gap-2">
                      {PAY_MODES.map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setPaymentMethod(m)}
                          className={`h-11 px-3 rounded-xl border text-[11px] font-bold uppercase tracking-wider transition-all duration-200 flex items-center justify-center ${paymentMethod === m ? "bg-[var(--primary)] border-[var(--primary)] text-white shadow-lg shadow-[var(--primary)]/25 scale-[1.02]" : "border-[var(--card-border)] text-[var(--text-secondary)] bg-white hover:border-[var(--primary)] hover:bg-[var(--primary)]/[0.02]"}`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>

                    {paymentMethod === "Partial" && (
                      <div className="p-4 bg-orange-500/5 rounded-2xl border-2 border-orange-500/10 space-y-3">
                        <p className="text-[10px] font-black text-orange-600 uppercase tracking-widest">Partial Amount</p>
                        <div className="relative">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-orange-500 font-black">₹</span>
                          <input
                            type="number"
                            value={partialAmount}
                            onChange={(e) => setPartialAmount(e.target.value)}
                            className="w-full h-[42px] rounded-xl border border-orange-500/20 bg-white pl-8 pr-3 text-sm font-black text-orange-700 outline-none focus:ring-4 focus:ring-orange-500/10 transition-all"
                          />
                        </div>
                        <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-wider px-1">
                          <span className="text-orange-600/60">Balance Remaining</span>
                          <span className="text-orange-600">{fmt(Math.max(0, totals.grand - Number(partialAmount)))}</span>
                        </div>
                      </div>
                    )}

                    {(paymentMethod === "UPI/QR" || paymentMethod === "Bank Transfer") && (
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-[var(--text-muted)] uppercase px-1">Reference / UTR Number</label>
                        <input
                          type="text"
                          value={paymentRef}
                          onChange={(e) => setPaymentRef(e.target.value)}
                          placeholder="Enter transaction ID"
                          className={inputCls}
                        />
                      </div>
                    )}

                    <div className="rounded-xl bg-[var(--bg-secondary)] p-4 space-y-2 text-xs border border-[var(--card-border)]/50">
                      <div className="flex justify-between font-bold">
                        <span className="text-[var(--text-secondary)]">Amount Paid</span>
                        <span className="text-emerald-600">{fmt(previewAmountPaid)}</span>
                      </div>
                      <div className="flex justify-between font-bold">
                        <span className="text-[var(--text-secondary)]">Balance Due</span>
                        <span className="text-red-500">{fmt(previewBalanceDue)}</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-[var(--card-border)] bg-[var(--bg-secondary)] p-4 space-y-2">
                    <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[var(--primary)]">
                      {billingTypeConfig.documentType === "DN"
                        ? "Dispatch Document"
                        : "Non-Posting Document"}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {billingTypeConfig.documentType === "DN"
                        ? "Saving this delivery challan will issue stock now. Convert it to invoice later from the Sales Register."
                        : `Save this ${billingTypeConfig.shortLabel.toLowerCase()} now and convert it to an invoice later from the Sales Register.`}
                    </p>
                  </div>
                )}

                <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-wider text-[var(--text-muted)] p-1">
                  <span>{billing.cart.length} item{billing.cart.length !== 1 ? "s" : ""} in cart</span>
                  {billing.cart.length > 0 && (
                    <button type="button" onClick={() => billing.clearCart()} className="text-red-500 hover:text-red-700 hover:underline transition-all">Clear All</button>
                  )}
                </div>

                <div className="pt-4 border-t border-[var(--card-border)] space-y-3">
                  <button
                    type="button"
                    onClick={() => handleGenerate(false)}
                    disabled={isProcessing}
                    className="w-full h-14 rounded-2xl bg-[var(--primary)] text-white font-black text-base flex items-center justify-center gap-3 hover:bg-[var(--primary-hover)] transition-all disabled:opacity-50 shadow-xl shadow-[var(--primary)]/20 active:scale-[0.98]"
                  >
                    {isProcessing ? <RefreshCw size={20} className="animate-spin" /> : <Zap size={20} />}
                    Save {billingTypeConfig.shortLabel}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGenerate(true)}
                    disabled={isProcessing}
                    className="w-full h-11 rounded-xl border-2 border-[var(--card-border)] text-[var(--text-secondary)] font-bold text-sm flex items-center justify-center gap-2 hover:bg-[var(--bg-secondary)] hover:border-[var(--text-secondary)]/20 transition-all disabled:opacity-50"
                  >
                    <Save size={16} /> Save & Start New
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

      <PortalModal
        isOpen={showPoManager}
        onClose={() => setShowPoManager(false)}
        title="Multiple PO References"
        size="xl"
      >
        <div className="flex h-[calc(95vh-7.5rem)] min-h-0 flex-col md:h-[calc(90vh-8rem)]">
          <div className="min-h-0 flex-1 overflow-y-auto p-3.5 md:p-4">
            <div className="space-y-4">
          <div className="rounded-2xl border border-[var(--card-border)] bg-[var(--bg-secondary)]/35 p-3.5 space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-black text-[var(--text-primary)]">
                  {editingPoReferenceIndex === null ? "Add PO Reference" : "Edit PO Reference"}
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Add one PO and its file.
                </p>
              </div>
              {hasPendingMultiPoDraft && (
                <button
                  type="button"
                  onClick={clearModalPoDraft}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--card-border)] px-3 py-2 text-[10px] font-black uppercase tracking-wider text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] transition-colors"
                >
                  Clear Draft
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>PO Number</label>
                <input
                  type="text"
                  value={modalPoNumber}
                  onChange={(e) => setModalPoNumber(e.target.value)}
                  placeholder="Enter PO number"
                  className={`${inputCls} h-9 px-3`}
                />
              </div>
              <div>
                <label className={labelCls}>PO Attachment</label>
                <button
                  type="button"
                  onClick={handleAttachModalPoFiles}
                  disabled={isUploadingAttachments}
                  className={`w-full h-9 rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] px-3 text-sm font-medium outline-none transition-all duration-200 flex items-center gap-2 text-left focus-visible:border-[var(--primary)] focus-visible:ring-4 focus-visible:ring-[var(--primary)]/10 disabled:opacity-60 ${modalPoAttachments.length > 0 ? "border-[var(--primary)]/30 bg-[var(--primary)]/5 text-[var(--text-primary)]" : "text-[var(--text-muted)]"}`}
                >
                  <span className="min-w-0 flex-1 truncate">{modalPoAttachmentFieldValue}</span>
                  <span className={`shrink-0 text-[10px] font-semibold uppercase tracking-wider ${modalPoAttachments.length > 0 ? "text-[var(--primary)]" : "text-[var(--text-muted)]"}`}>
                    {modalPoAttachments.length > 0
                      ? `${modalPoAttachments.length} file${modalPoAttachments.length === 1 ? "" : "s"}`
                      : "Browse"}
                  </span>
                  <Paperclip
                    size={13}
                    className={modalPoAttachments.length > 0 ? "shrink-0 text-[var(--primary)]" : "shrink-0 text-[var(--text-muted)]"}
                  />
                </button>
              </div>
            </div>
            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={handleSavePoReferenceDraft}
                disabled={!String(modalPoNumber || "").trim()}
                className="inline-flex items-center gap-1 rounded-lg bg-[var(--primary)] px-3 py-1.5 text-[10px] font-black uppercase tracking-wider text-white hover:bg-[var(--primary-hover)] transition-colors disabled:opacity-50"
              >
                <Plus size={12} />
                {editingPoReferenceIndex === null ? "Save PO" : "Update PO"}
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[var(--text-muted)]">
                  Saved PO References ({poReferences.length})
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Stored with invoice and print.
                </p>
              </div>
            </div>
            {poReferences.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--card-border)] bg-[var(--bg-secondary)]/20 px-4 py-6 text-center text-sm text-[var(--text-muted)]">
                No PO references saved yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {poReferences.map((reference, referenceIndex) => (
                  <div
                    key={`${reference.poNumber}-${referenceIndex}`}
                    className="rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] px-3.5 py-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[10px] font-black uppercase tracking-wider text-[var(--text-muted)]">
                          PO Number
                        </p>
                        <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                          {reference.poNumber}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEditingPoReference(referenceIndex)}
                          className="text-[10px] font-black uppercase tracking-wider text-[var(--primary)] hover:underline"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => removePoReference(referenceIndex)}
                          className="text-[var(--text-muted)] hover:text-red-500 transition-colors"
                          aria-label={`Remove ${reference.poNumber}`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                    {reference.attachments.length > 0 ? (
                      <div className="mt-2 space-y-1.5">
                        {reference.attachments.map((file, attachmentIndex) => (
                          <div
                            key={`${file.name}-${attachmentIndex}`}
                            className="flex items-center justify-between gap-3 rounded-md border border-[var(--card-border)] bg-[var(--bg-secondary)] px-2.5 py-1.5"
                          >
                            <div className="min-w-0">
                              <p
                                className="truncate text-xs font-semibold text-[var(--text-primary)]"
                                title={file.name}
                              >
                                {file.name}
                              </p>
                              <p className="text-[10px] text-[var(--text-muted)]">
                                {file.size > 0
                                  ? `${(file.size / 1024 / 1024).toFixed(2)} MB`
                                  : "Uploaded"}
                              </p>
                            </div>
                            <div className="flex items-center gap-3 shrink-0">
                              {file.url && (
                                <a
                                  href={file.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-[10px] font-bold uppercase tracking-wider text-[var(--primary)] hover:underline"
                                >
                                  View
                                </a>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  removePoReferenceAttachment(referenceIndex, attachmentIndex)
                                }
                                className="text-[var(--text-muted)] hover:text-red-500 transition-colors"
                                aria-label={`Remove ${file.name}`}
                              >
                                <X size={12} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-2 text-[11px] text-[var(--text-muted)]">
                        No attachment linked to this PO.
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

            </div>
          </div>

          <div className="shrink-0 border-t border-[var(--card-border)] bg-[var(--card-bg)] px-4 py-3">
            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={() => setShowPoManager(false)}
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--primary)] px-4 py-2.5 text-sm font-black text-white hover:bg-[var(--primary-hover)] transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      </PortalModal>

      {/* ── Add Customer Modal ── */}
      {showAddCust && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm print:hidden">
          <div className="bg-[var(--card-bg)] rounded-2xl border border-[var(--card-border)] shadow-2xl w-full max-w-sm mx-4 p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-black text-[var(--text-primary)]">
                New Customer
              </h3>
              <button
                onClick={() => setShowAddCust(false)}
                className="p-1.5 rounded-lg hover:bg-[var(--bg-secondary)] text-[var(--text-muted)]"
              >
                <X size={16} />
              </button>
            </div>
            <div className="space-y-3">
              {(["name", "phone", "billingAddress", "gstin"] as const).map(
                (field) => (
                  <div key={field}>
                    <label className={labelCls}>
                      {field === "billingAddress"
                        ? "Billing Address"
                        : field === "gstin"
                          ? "GSTIN (optional)"
                          : field.charAt(0).toUpperCase() + field.slice(1)}
                    </label>
                    <input
                      value={newCust[field]}
                      onChange={(e) =>
                        setNewCust((p) => ({ ...p, [field]: e.target.value }))
                      }
                      className={inputCls}
                      placeholder={field === "phone" ? "10-digit mobile" : ""}
                    />
                  </div>
                ),
              )}
            </div>
            <button
              onClick={handleAddCustomer}
              disabled={addCustLoading}
              className="mt-5 w-full h-10 rounded-xl bg-[var(--primary)] text-white font-black text-sm flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {addCustLoading ? (
                <RefreshCw size={14} className="animate-spin" />
              ) : (
                <Plus size={14} />
              )}{" "}
              Add Customer
            </button>
          </div>
        </div>
      )}


      {/* Hidden Print Container */}
      <div id={ONEPAGE_PRINT_ROOT_ID} className="hidden print:block">
        <style dangerouslySetInnerHTML={{ __html: INVOICE_COPY_PAGE_BREAK_STYLE }} />
        {generatedInfo && INVOICE_COPY_VARIANTS.map((copy, index) => (
          <div 
            key={copy.key}
            className={index < INVOICE_COPY_VARIANTS.length - 1 ? "invoice-copy-page-break" : ""}
          >
            <OriginalInvoiceDocument
              invoice={{
                id: generatedInfo.id,
                number: generatedInfo.number,
                type: billingTypeConfig.documentType,
                documentType: billingTypeConfig.documentType,
                date: invoiceDate,
                dueDate: dueDate || undefined,
                customer: {
                  name: customer.name || 'Walk-in Customer',
                  gstin: customer.gstin || '',
                  billing: customer.billingAddress || 'Fast Counter Sale',
                },
                customerName: customer.name,
                customerPhone: customer.phone,
                customerEmail: customer.email,
                customerAddress: customer.billingAddress,
                customerGstin: customer.gstin,
                placeOfSupply: customer.placeOfSupply,
                poNumber: poReferences[0]?.poNumber || poNumber,
                poReferences,
                vehicleNumber: vehicleNo,
                paymentMode: isInvoiceBillingType ? paymentMethod : "Due",
                amountPaid: previewAmountPaid,
                balanceDue: previewBalanceDue,
                status: isDraftBillingType ? "QUOTATION" : "PAID",
                taxMode: isGstMode ? "GST" : "NON_GST",
                subtotal: totals.subtotal,
                taxTotal: totals.taxTotal,
                cgstTotal: totals.cgst,
                sgstTotal: totals.sgst,
                igstTotal: totals.igst,
                grandTotal: totals.grand,
                roundOffAmount: totals.roundOff ? (totals.grand - (totals.taxableAmount + totals.taxTotal)) : 0,
                billDiscountAmount: totals.billDisc || 0,
                itemDiscountAmount: totals.itemDisc || 0,
                discountTotal: (totals.itemDisc || 0) + (totals.billDisc || 0),
                invoiceNote,
                invoiceAttachments,
                items: billing.cart.map(item => {
                  const qty = Number(item.qty) || 0;
                  const price = Number(item.price) || 0;
                  const taxRate = Number(item.gstRate || 0);
                  const lineTotalBeforeDisc = qty * price;
                  
                  const disc = resolveDiscount(lineTotalBeforeDisc, item.itemDiscountType, item.itemDiscountValue);
                  const taxable = lineTotalBeforeDisc - disc;
                  
                  // Same factor as overall bill discount to stay consistent with document totals
                  const billDiscAmount = totals.subtotal > 0 ? (taxable / totals.subtotal) * totals.billDisc : 0;
                  const netTaxable = taxable - billDiscAmount;
                  
                  const gst = (netTaxable * taxRate) / 100;
                  const cgst = !totals.interState ? gst / 2 : 0;
                  const sgst = !totals.interState ? gst / 2 : 0;
                  const igst = totals.interState ? gst : 0;
                  
                  return {
                    sku: item.sku,
                    hsnCode: item.hsn,
                    name: item.name,
                    description: resolveLineDescription(item),
                    unitPrice: price,
                    quantity: qty,
                    unit: item.unit,
                    taxRate: taxRate,
                    cgst,
                    sgst,
                    igst,
                    total: taxable + gst, // Display line total before bill discount spread if desired, or net?
                    discountValue: item.itemDiscountValue,
                    discountType: item.itemDiscountType
                  };
                })
              } as any}
              copyLabel={copy.label}
            />
          </div>
        ))}
      </div>

      
      {/* ── Success overlay ── */}
      {generatedInfo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm print:hidden">
          <div className="relative bg-[var(--card-bg)] rounded-3xl shadow-2xl border border-[var(--card-border)] w-full max-w-md p-8 text-center m-4 animate-in fade-in zoom-in-95">
            <button
              type="button"
              onClick={() => {
                setGeneratedInfo(null);
                billing.resetBilling();
                router.replace("/portal/dashboard");
              }}
              aria-label="Close and go to dashboard"
              className="absolute top-4 right-4 p-2 rounded-lg border border-[var(--card-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors"
            >
              <X size={16} />
            </button>
            <div className="w-20 h-20 bg-[var(--bg-secondary)] text-[var(--primary)] border border-[var(--card-border)] rounded-full flex items-center justify-center mx-auto mb-6">
              <CheckCircle size={40} />
            </div>
            <h2 className="text-2xl font-black text-[var(--text-primary)] mb-2">
              {billingTypeConfig.title} Saved!
            </h2>
            <p className="text-sm font-medium text-[var(--text-secondary)] mb-8">
              Document <span className="font-bold text-[var(--text-primary)]">#{generatedInfo?.number}</span> has been successfully saved to your system.
            </p>

            <div className="space-y-3">
              <button
                onClick={() =>
                  printElementById(ONEPAGE_PRINT_ROOT_ID, {
                    title: `${billingTypeConfig.title} ${generatedInfo?.number}`,
                  })
                }
                className="w-full h-12 flex items-center justify-center gap-2 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white rounded-xl font-bold tracking-wider transition-colors"
              >
                <FileText size={18} />
                Print Document
              </button>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => handleShare("WHATSAPP")}
                  disabled={isSharing}
                  className="h-12 flex items-center justify-center gap-2 border border-[var(--card-border)] text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)] rounded-xl font-bold transition-colors disabled:opacity-50"
                >
                  <Share2 size={16} />
                  WhatsApp
                </button>
                <button
                  onClick={() => handleShare("EMAIL")}
                  disabled={isSharing}
                  className="h-12 flex items-center justify-center gap-2 border border-[var(--card-border)] text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)] rounded-xl font-bold transition-colors disabled:opacity-50"
                >
                  <Mail size={16} />
                  Email
                </button>
              </div>
            </div>

            <button
              onClick={() => {
                setGeneratedInfo(null);
                billing.resetBilling();
                billing.setCustomer({
                    name: "",
                    requirePhoneForBill: true,
                    placeOfSupply: defaultPos,
                });
                setInvoiceDate(todayStr());
                setDueDate("");
                setInvoiceNote("");
                setPoNumber("");
                setDraftPoAttachments([]);
                setPoReferences([]);
                setVehicleNo("");
              }}
              className="mt-8 text-sm font-bold text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
            >
              Start New Billing
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
