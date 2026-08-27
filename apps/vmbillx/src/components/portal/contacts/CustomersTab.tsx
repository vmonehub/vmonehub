'use client';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { useEffect, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { useCustomers } from '@/context/CustomerContext';
import CustomerLedgerModal from '@/components/portal/CustomerLedgerModal';
import { GlassTable } from '@/components/ui/GlassTable';
import { EmptyState } from '@/components/system-states/EmptyState';
import { ErrorState } from '@/components/system-states/ErrorState';
import { Download, Upload, Plus, Trash2, FileText, Search, Pencil, ChevronLeft, ChevronRight, Users, ShieldCheck, Zap, Globe } from 'lucide-react';
import { appConfirm } from '@/lib/appDialog';
import { useTaxMode } from '@/hooks/useTaxMode';

const PREMIUM_INPUT_CLASS = "w-full h-[42px] px-3 bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl text-sm font-medium outline-none focus:ring-4 focus:ring-[var(--primary)]/10 focus:border-[var(--primary)] transition-all shadow-sm";
const LABEL_CLASS = "text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] block mb-1.5";

export default function CustomersTab({ canBulkImport = true }: { canBulkImport?: boolean }) {
    const { isGstMode } = useTaxMode();
    const { customers, loading, error, addCustomer, updateCustomer, addBulkCustomers, deleteCustomer, deleteBulkCustomers, refreshCustomers } = useCustomers();
    const [search, setSearch] = useState('');
    const [showModal, setShowModal] = useState(false);
    const [editingCustomerId, setEditingCustomerId] = useState<string | null>(null);
    const [showImportMenu, setShowImportMenu] = useState(false);
    const [showExportMenu, setShowExportMenu] = useState(false);
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [isImporting, setIsImporting] = useState(false);
    const [activeLedgerCustomer, setActiveLedgerCustomer] = useState<any>(null);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(20);
    const importExportMenuRef = useRef<HTMLDivElement>(null);

    // Form State
    const getInitialFormData = () => ({
        name: '',
        customerCode: '',
        phone: '',
        email: '',
        billing: '',
        delivery: '',
        gstin: '',
        pan: '',
        stateCode: '',
        stateName: '',
        creditLimit: '',
        paymentDays: '',
        defaultBillDiscountType: 'NONE' as 'NONE' | 'PERCENT' | 'AMOUNT',
        defaultBillDiscountValue: '',
        isActive: true,
        contactPerson: '',
        bankName: '',
        accountNumber: '',
        ifscCode: ''
    });
    const [formData, setFormData] = useState(getInitialFormData());

    const searchParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const initialId = searchParams?.get('id');

    useEffect(() => {
        if (initialId && customers.length > 0) {
            const customer = customers.find(c => c.id === initialId);
            if (customer) {
                setActiveLedgerCustomer(customer);
            }
        }
    }, [initialId, customers]);

    const handleBulkDelete = async () => {
        if (selectedIds.length === 0) return;
        const confirmed = await appConfirm(
            `Are you sure you want to delete ${selectedIds.length} customers?`,
            {
                title: 'Delete Customers',
                confirmLabel: 'Delete',
                intent: 'danger',
            },
        );
        if (!confirmed) return;
        await deleteBulkCustomers(selectedIds);
        setSelectedIds([]);
    };

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (!importExportMenuRef.current) return;
            if (!importExportMenuRef.current.contains(event.target as Node)) {
                setShowImportMenu(false);
                setShowExportMenu(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleBulkExport = () => {
        if (selectedIds.length === 0) return;
        const selectedCustomers = customers.filter(c => selectedIds.includes(c.id));
        handleExport(selectedCustomers);
    };

    const handleExport = (dataset = customers) => {
        const headers = [
            "Customer Code",
            "Name",
            "Phone",
            "Email",
            "Billing Address",
            "Delivery Address",
            "PAN",
            ...(isGstMode ? ["GSTIN"] : []),
            ...(isGstMode ? ["State Code", "State Name"] : []),
            "Credit Limit",
            "Payment Due in Days",
            "Default Bill Discount Type",
            "Default Bill Discount Value",
            "Is Active"
        ];

        // Helper to escape CSV fields
        const escapeCsv = (str: string) => {
            if (!str) return '';
            const val = String(str);
            if (val.includes(',') || val.includes('"') || val.includes('\n')) {
                return `"${val.replace(/"/g, '""')}"`;
            }
            return val;
        };

        const rows = dataset.map(c => [
            escapeCsv(c.customerCode || ''),
            escapeCsv(c.name),
            escapeCsv(c.phone),
            escapeCsv(c.email || ''),
            escapeCsv(c.billing || ''),
            escapeCsv(c.delivery || ''),
            escapeCsv(c.pan || ''),
            ...(isGstMode ? [escapeCsv(c.gstin || '')] : []),
            ...(isGstMode ? [escapeCsv(c.stateCode || ''), escapeCsv(c.stateName || '')] : []),
            escapeCsv(c.creditLimit?.toString() || ''),
            escapeCsv(c.paymentDays?.toString() || ''),
            escapeCsv(c.defaultBillDiscountType || 'NONE'),
            escapeCsv(c.defaultBillDiscountValue?.toString() || '0'),
            escapeCsv(typeof c.isActive === 'boolean' ? (c.isActive ? 'Yes' : 'No') : 'Yes')
        ]);

        const csvContent = "data:text/csv;charset=utf-8,"
            + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");

        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", dataset.length === customers.length ? "customers.csv" : "selected_customers.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const handleExportTally = () => {
        let xmlContent = `<ENVELOPE>\n <HEADER>\n  <TALLYREQUEST>Import Data</TALLYREQUEST>\n </HEADER>\n <BODY>\n  <IMPORTDATA>\n   <REQUESTDESC>\n    <REPORTNAME>All Masters</REPORTNAME>\n   </REQUESTDESC>\n   <REQUESTDATA>\n    <TALLYMESSAGE xmlns:UDF="TallyUDF">\n`;

        customers.forEach(c => {
            xmlContent += `     <LEDGER NAME="${c.name}" RESERVEDNAME="">
      <NAME>${c.name}</NAME>
      <PARENT>Sundry Debtors</PARENT>
      <MAILINGNAME>${c.name}</MAILINGNAME>
      <ADDRESS>${c.billing || ''}</ADDRESS>
      <STATENAME>Tamil Nadu</STATENAME>
      <PINCODE></PINCODE>
      <INCOMETAXNUMBER>${c.gstin || ''}</INCOMETAXNUMBER>
      <OPENINGBALANCE>0</OPENINGBALANCE>
     </LEDGER>\n`;
        });

        xmlContent += `    </TALLYMESSAGE>\n   </REQUESTDATA>\n  </IMPORTDATA>\n </BODY>\n</ENVELOPE>`;

        const blob = new Blob([xmlContent], { type: 'text/xml' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = "tally_customer_masters.xml";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
    };

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (isImporting) return;
        setShowImportMenu(false);
        setShowExportMenu(false);
        const file = e.target.files?.[0];
        if (!file) return;
        setIsImporting(true);

        const reader = new FileReader();
        const isExcel = file.name.endsWith('.xlsx') || file.name.endsWith('.xls');

        reader.onload = async (evt) => {
            const data = evt.target?.result;
            let rows: any[] = [];

            if (file.name.endsWith('.xml')) {
                // Parse Tally XML for Ledgers
                const content = data as string;
                const parser = new DOMParser();
                const xmlDoc = parser.parseFromString(content, "text/xml");
                const ledgers = xmlDoc.getElementsByTagName("LEDGER");
                for (const ledger of Array.from(ledgers)) {
                    const name = ledger.getAttribute("NAME") || "Unknown";
                    const address = ledger.getElementsByTagName("ADDRESS")[0]?.textContent || "";
                    const gstin = ledger.getElementsByTagName("INCOMETAXNUMBER")[0]?.textContent || "";

                    await Promise.resolve(addCustomer({
                        name: name,
                        phone: "",
                        email: "",
                        billing: address,
                        delivery: address,
                        gstin
                    }));
                }
                alert(`Imported ${ledgers.length} customers from Tally XML`);
                setIsImporting(false);
                return;
            } else if (isExcel) {
                const workbook = XLSX.read(data, { type: 'binary' });
                const firstSheetName = workbook.SheetNames[0];
                const worksheet = workbook.Sheets[firstSheetName];
                rows = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
            } else {
                // Parse CSV
                rows = parseCSV(data as string);
            }

            const headers = rows[0]?.map((h: any) => h?.toString().toLowerCase().trim()) || [];

            const getColumnIndex = (possibleNames: string[], exclude: string[] = []) => {
                return headers.findIndex((h: string | undefined) => {
                    if (!h) return false;
                    const matchesPossible = possibleNames.some(p => h.includes(p));
                    if (!matchesPossible) return false;
                    const matchesExclude = exclude.some(e => h.includes(e));
                    return !matchesExclude;
                });
            };

            const nameIdx = getColumnIndex(['name', 'customer', 'client'], ['code', 'id', 'no', 'num']);
            const customerCodeIdx = getColumnIndex(['customer code', 'code', 'id', 'ref']);
            const phoneIdx = getColumnIndex(['phone', 'mobile', 'contact'], ['person', 'name']);
            const emailIdx = getColumnIndex(['email', 'mail']);
            const billingAddrIdx = getColumnIndex(['billing address', 'address', 'location', 'street']);
            const billingAddress1Idx = getColumnIndex(['billing address line 1']);
            const billingAddress2Idx = getColumnIndex(['billing address line 2']);
            const billingCityIdx = getColumnIndex(['billing city']);
            const billingStateIdx = getColumnIndex(['billing state']);
            const billingPincodeIdx = getColumnIndex(['billing pincode', 'billing pin']);

            const deliveryAddrIdx = getColumnIndex(['delivery address']);
            const deliveryAddress1Idx = getColumnIndex(['delivery address line 1']);
            const deliveryAddress2Idx = getColumnIndex(['delivery address line 2']);
            const deliveryCityIdx = getColumnIndex(['delivery city']);
            const deliveryStateIdx = getColumnIndex(['delivery state']);
            const deliveryPincodeIdx = getColumnIndex(['delivery pincode', 'delivery pin']);

            const gstinIdx = getColumnIndex(['gstin', 'gst']);
            const panIdx = getColumnIndex(['pan']);
            const stateCodeIdx = getColumnIndex(['state code']);
            const stateNameIdx = getColumnIndex(['state name']);
            const creditLimitIdx = getColumnIndex(['credit limit']);
            const paymentDaysIdx = getColumnIndex(['payment terms', 'payment days', 'due days']);
            const defaultBillDiscountTypeIdx = getColumnIndex(['default bill discount type', 'bill discount type']);
            const defaultBillDiscountValueIdx = getColumnIndex(['default bill discount value', 'bill discount value']);
            const isActiveIdx = getColumnIndex(['is active', 'active']);
            const contactPersonIdx = getColumnIndex(['contact person', 'person', 'contact name']);
            const bankNameIdx = getColumnIndex(['bank name']);
            const accountNumberIdx = getColumnIndex(['account number', 'acc no', 'account no']);
            const ifscCodeIdx = getColumnIndex(['ifsc', 'ifsc code']);

            const isHeaderMissing = nameIdx === -1;
            const startIdx = isHeaderMissing ? 0 : 1;

            const customersToImport: any[] = [];
            let skipped = 0;

            rows.slice(startIdx).forEach((row: any) => {
                const name = nameIdx !== -1 ? row[nameIdx] : row[0];
                const customerCode = customerCodeIdx !== -1 ? row[customerCodeIdx] : '';
                const phone = phoneIdx !== -1 ? row[phoneIdx] : (isHeaderMissing ? row[1] : '');
                const email = emailIdx !== -1 ? row[emailIdx] : (isHeaderMissing ? row[2] : '');
                const billingAddress = billingAddrIdx !== -1 ? row[billingAddrIdx] : (isHeaderMissing ? row[3] : '');
                const gstin = gstinIdx !== -1 ? row[gstinIdx] : (isHeaderMissing ? row[4] : '');
                const pan = panIdx !== -1 ? row[panIdx] : '';
                const stateCode = stateCodeIdx !== -1 ? row[stateCodeIdx] : '';
                const stateName = stateNameIdx !== -1 ? row[stateNameIdx] : '';
                const creditLimit = creditLimitIdx !== -1 ? row[creditLimitIdx] : '';
                const paymentDays = paymentDaysIdx !== -1 ? row[paymentDaysIdx] : '';
                const defaultBillDiscountType = defaultBillDiscountTypeIdx !== -1 ? row[defaultBillDiscountTypeIdx] : 'NONE';
                const defaultBillDiscountValue = defaultBillDiscountValueIdx !== -1 ? row[defaultBillDiscountValueIdx] : '';
                const isActive = isActiveIdx !== -1 ? row[isActiveIdx] : 'Yes';
                const contactPerson = contactPersonIdx !== -1 ? row[contactPersonIdx] : '';
                const bankName = bankNameIdx !== -1 ? row[bankNameIdx] : '';
                const accountNumber = accountNumberIdx !== -1 ? row[accountNumberIdx] : '';
                const ifscCode = ifscCodeIdx !== -1 ? row[ifscCodeIdx] : '';

                const buildAddress = (parts: any[]) =>
                    parts
                        .map((part) => (part ?? '').toString().trim())
                        .filter(Boolean)
                        .join(', ');

                const normalizedBilling = buildAddress([
                    billingAddress,
                    row[billingAddress1Idx],
                    row[billingAddress2Idx],
                    row[billingCityIdx],
                    row[billingStateIdx],
                    row[billingPincodeIdx]
                ]);
                const normalizedDelivery = buildAddress([
                    row[deliveryAddrIdx],
                    row[deliveryAddress1Idx],
                    row[deliveryAddress2Idx],
                    row[deliveryCityIdx],
                    row[deliveryStateIdx],
                    row[deliveryPincodeIdx]
                ]);

                const cleanName = name ? name.toString().trim() : '';
                if (cleanName) {
                    customersToImport.push({
                        name: cleanName,
                        customerCode: customerCode ? customerCode.toString() : "",
                        phone: phone ? phone.toString() : "",
                        email: email ? email.toString() : "",
                        billing: normalizedBilling,
                        delivery: normalizedDelivery || normalizedBilling,
                        gstin: gstin ? gstin.toString() : "",
                        pan: pan ? pan.toString() : "",
                        stateCode: stateCode ? stateCode.toString() : "",
                        stateName: stateName ? stateName.toString() : "",
                        creditLimit: creditLimit ? Number(creditLimit) || 0 : undefined,
                        paymentDays: paymentDays ? Number(paymentDays) || 0 : undefined,
                        defaultBillDiscountType: String(defaultBillDiscountType || 'NONE').toUpperCase(),
                        defaultBillDiscountValue: defaultBillDiscountValue ? Number(defaultBillDiscountValue) || 0 : 0,
                        isActive: !['no', 'false', '0', 'inactive'].includes((isActive || '').toString().trim().toLowerCase()),
                        contactPerson: contactPerson ? contactPerson.toString().trim() : "",
                        bankName: bankName ? bankName.toString().trim() : "",
                        accountNumber: accountNumber ? accountNumber.toString().trim() : "",
                        ifscCode: ifscCode ? ifscCode.toString().trim().toUpperCase() : ""
                    });
                } else if (row.some((cell: any) => cell)) {
                    skipped++;
                }
            });

            if (customersToImport.length > 0) {
                await Promise.resolve(addBulkCustomers(customersToImport));
                alert(`Imported ${customersToImport.length} customers${skipped ? `. Skipped ${skipped} rows without names.` : ''}`);
            } else {
                alert("No valid customers found in file. Please ensure Name column is present.");
            }
            setIsImporting(false);
        };

        reader.onerror = () => {
            setIsImporting(false);
        };

        if (isExcel) {
            reader.readAsBinaryString(file);
        } else {
            reader.readAsText(file);
        }
    };

    // Helper: Parse CSV with Quote Handling
    const parseCSV = (text: string) => {
        const rows = [];
        let currentRow = [];
        let currentField = '';
        let insideQuotes = false;

        for (let i = 0; i < text.length; i++) {
            const char = text[i];
            const nextChar = text[i + 1];

            if (char === '"') {
                if (insideQuotes && nextChar === '"') {
                    currentField += '"';
                    i++; // Skip escaped quote
                } else {
                    insideQuotes = !insideQuotes;
                }
            } else if (char === ',' && !insideQuotes) {
                currentRow.push(currentField);
                currentField = '';
            } else if ((char === '\n' || char === '\r') && !insideQuotes) {
                if (currentField || currentRow.length > 0) {
                    currentRow.push(currentField);
                    rows.push(currentRow);
                }
                currentRow = [];
                currentField = '';
                if (char === '\r' && nextChar === '\n') i++; // Handle \r\n
            } else {
                currentField += char;
            }
        }
        if (currentField || currentRow.length > 0) {
            currentRow.push(currentField);
            rows.push(currentRow);
        }
        return rows;
    };

    const resetModal = () => {
        setShowModal(false);
        setEditingCustomerId(null);
        setFormData(getInitialFormData());
    };

    const openAddModal = () => {
        setEditingCustomerId(null);
        setFormData(getInitialFormData());
        setShowModal(true);
    };

    const openEditModal = (customer: any) => {
        setEditingCustomerId(customer.id);
        setFormData({
            name: customer.name || '',
            customerCode: customer.customerCode || '',
            phone: customer.phone || '',
            email: customer.email || '',
            billing: customer.billing || '',
            delivery: customer.delivery || '',
            gstin: customer.gstin || '',
            pan: customer.pan || '',
            stateCode: customer.stateCode || '',
            stateName: customer.stateName || '',
            creditLimit: customer.creditLimit !== null && customer.creditLimit !== undefined ? String(customer.creditLimit) : '',
            paymentDays: customer.paymentDays !== null && customer.paymentDays !== undefined ? String(customer.paymentDays) : '',
            defaultBillDiscountType: (customer.defaultBillDiscountType || 'NONE') as 'NONE' | 'PERCENT' | 'AMOUNT',
            defaultBillDiscountValue: customer.defaultBillDiscountValue !== null && customer.defaultBillDiscountValue !== undefined
                ? String(customer.defaultBillDiscountValue)
                : '',
            isActive: customer.isActive !== false,
            contactPerson: customer.contactPerson || '',
            bankName: customer.bankName || '',
            accountNumber: customer.accountNumber || '',
            ifscCode: customer.ifscCode || ''
        });
        setShowModal(true);
    };

    const handleSave = async () => {
        const name = formData.name.trim();
        const customerCode = formData.customerCode.trim();
        const phone = formData.phone.trim();
        const email = formData.email.trim();
        const gstin = formData.gstin.trim().toUpperCase();
        const pan = formData.pan.trim().toUpperCase();
        const stateCode = formData.stateCode.trim();
        const stateName = formData.stateName.trim();
        const creditLimit = formData.creditLimit.trim();
        const paymentDays = formData.paymentDays.trim();
        const defaultBillDiscountType = String(formData.defaultBillDiscountType || 'NONE').toUpperCase() as 'NONE' | 'PERCENT' | 'AMOUNT';
        const defaultBillDiscountValue = formData.defaultBillDiscountValue.trim();

        if (!name) {
            alert("Customer Name is required");
            return;
        }

        const billing = formData.billing.trim();
        if (!billing) {
            alert("Billing Address is required");
            return;
        }

        if (phone && !/^\d{10}$/.test(phone)) {
            alert("Phone number must be exactly 10 digits");
            return;
        }

        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            alert("Invalid Email Address");
            return;
        }

        const gstRegex = /^\d{2}[A-Z]{5}\d{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
        if (gstin && !gstRegex.test(gstin)) {
            alert("Invalid GSTIN Format. Example: 22AAAAA0000A1Z5");
            return;
        }

        const panRegex = /^[A-Z]{5}\d{4}[A-Z]{1}$/;
        if (pan && !panRegex.test(pan)) {
            alert("Invalid PAN format. Example: ABCDE1234F");
            return;
        }

        if (creditLimit && Number.isNaN(Number(creditLimit))) {
            alert("Credit Limit must be a valid number");
            return;
        }

        if (paymentDays && (!Number.isInteger(Number(paymentDays)) || Number(paymentDays) < 0)) {
            alert("Payment Due in Days must be a non-negative whole number");
            return;
        }
        if (defaultBillDiscountValue && Number.isNaN(Number(defaultBillDiscountValue))) {
            alert("Default bill discount must be a valid number");
            return;
        }
        if (Number(defaultBillDiscountValue || 0) < 0) {
            alert("Default bill discount cannot be negative");
            return;
        }
        if (defaultBillDiscountType === 'PERCENT' && Number(defaultBillDiscountValue || 0) > 100) {
            alert("Default bill discount percentage cannot exceed 100");
            return;
        }

        const formattedName = name.replace(/^\w/, (c) => c.toUpperCase());

        const payload = {
            name: formattedName,
            customerCode,
            phone,
            email,
            billing,
            delivery: formData.delivery.trim() || billing,
            pan,
            creditLimit: creditLimit ? Number(creditLimit) : undefined,
            paymentDays: paymentDays ? Number(paymentDays) : undefined,
            defaultBillDiscountType: Number(defaultBillDiscountValue || 0) > 0 ? defaultBillDiscountType : 'NONE',
            defaultBillDiscountValue: Number(defaultBillDiscountValue || 0) > 0 ? Number(defaultBillDiscountValue) : 0,
            isActive: formData.isActive,
            contactPerson: formData.contactPerson.trim(),
            bankName: formData.bankName.trim(),
            accountNumber: formData.accountNumber.trim(),
            ifscCode: formData.ifscCode.trim().toUpperCase(),
            ...(isGstMode ? {
                gstin,
                stateCode,
                stateName,
            } : {}),
        };

        if (editingCustomerId) {
            await updateCustomer(editingCustomerId, payload);
        } else {
            await addCustomer(payload);
        }

        resetModal();
    };

    const formatInr = (value: number) => `INR ${value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    const getDueBadge = (nextDueDate?: string) => {
        if (!nextDueDate) return null;
        const dueDate = new Date(nextDueDate);
        if (Number.isNaN(dueDate.getTime())) return null;
        const today = new Date();
        const startToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
        const startDue = new Date(dueDate.getFullYear(), dueDate.getMonth(), dueDate.getDate()).getTime();
        const dayDiff = Math.round((startDue - startToday) / (1000 * 60 * 60 * 24));
        if (dayDiff < 0) return { text: `Overdue by ${Math.abs(dayDiff)} day(s)`, className: 'bg-rose-100 text-rose-700' };
        if (dayDiff === 0) return { text: 'Due today', className: 'bg-amber-100 text-amber-700' };
        return { text: `Due in ${dayDiff} day(s)`, className: 'bg-amber-100 text-amber-700' };
    };

    const filtered = customers.filter(c => {
        const baseMatch =
            c.name.toLowerCase().includes(search.toLowerCase()) ||
            (c.phone || '').includes(search) ||
            (c.customerCode || '').toLowerCase().includes(search.toLowerCase());
        if (baseMatch) return true;
        if (!isGstMode) return false;
        return (c.gstin || '').toLowerCase().includes(search.toLowerCase());
    });

    const totalPages = Math.ceil(filtered.length / pageSize);
    const startIndex = (currentPage - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    const paginatedCustomers = filtered.slice(startIndex, endIndex);

    useEffect(() => {
        setCurrentPage(1);
    }, [search]);

    if (error && !loading && customers.length === 0) {
        return (
            <div className="flex items-center justify-center h-full">
                <ErrorState onRetry={() => { void refreshCustomers(); }} />
            </div>
        );
    }

    if (loading && customers.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center h-64 gap-4">
                <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-slate-900"></div>
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-muted">Loading contacts...</p>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full space-y-6">
            {/* Actions Bar */}
            <div className="mb-6 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
                <div className="relative flex-1 sm:max-w-md">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" size={16} />
                    <input
                        type="text"
                        placeholder="Search contact..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full h-[42px] pl-10 pr-3 bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl text-sm font-medium outline-none focus:ring-4 focus:ring-[var(--primary)]/10 focus:border-[var(--primary)] transition-all shadow-sm placeholder:text-slate-400"
                    />
                </div>

                <div className="flex flex-wrap items-center gap-3 sm:ml-4 w-full sm:w-auto">
                    {selectedIds.length > 0 && (
                        <div className="flex items-center gap-3 animate-fade-in px-4 py-2 bg-indigo-50 rounded-xl border border-indigo-100">
                            <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-indigo-600">{selectedIds.length} selected</span>
                            <div className="h-4 w-px bg-indigo-200 mx-1" />
                            <Button variant="ghost" size="sm" onClick={handleBulkExport} className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] h-8" leftIcon={<Upload size={12} />}>Export</Button>
                            <Button variant="ghost" size="sm" onClick={handleBulkDelete} className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] h-8 text-rose-600 hover:text-rose-700" leftIcon={<Trash2 size={12} />}>Purge</Button>
                        </div>
                    )}

                    {selectedIds.length === 0 && (
                        <div className="flex gap-3" ref={importExportMenuRef}>
                            {canBulkImport && (
                                <div className="relative">
                                    <Button
                                        variant="ghost"
                                        onClick={() => {
                                            if (isImporting) return;
                                            setShowImportMenu(prev => !prev);
                                            setShowExportMenu(false);
                                        }}
                                        className="h-[42px] px-4 rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] shadow-sm text-xs font-bold"
                                        leftIcon={<Download size={14} />}
                                        disabled={isImporting}
                                    >
                                        {isImporting ? 'IMPORTING...' : 'IMPORT'}
                                    </Button>
                                    {showImportMenu && (
                                        <div className="absolute top-full right-0 mt-2 w-48 bg-background rounded-lg shadow-xl border border-border p-2 z-20">
                                             <label className={`block w-full text-left px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-slate-600 hover:bg-surface transition-all rounded-xl ${isImporting ? 'opacity-50 pointer-events-none' : 'cursor-pointer'}`}>
                                                Excel/CSV Cluster
                                                <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={handleFileUpload} disabled={isImporting} />
                                            </label>
                                            <label className={`block w-full text-left px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-slate-600 hover:bg-surface transition-all rounded-xl ${isImporting ? 'opacity-50 pointer-events-none' : 'cursor-pointer'}`}>
                                                Tally XML Protocol
                                                <input type="file" accept=".xml" className="hidden" onChange={handleFileUpload} disabled={isImporting} />
                                            </label>
                                        </div>
                                    )}
                                </div>
                            )}

                            <div className="relative">
                                <Button
                                    variant="ghost"
                                    onClick={() => {
                                        setShowExportMenu(prev => !prev);
                                        setShowImportMenu(false);
                                    }}
                                    className="h-[42px] px-4 rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] shadow-sm text-xs font-bold"
                                    leftIcon={<Upload size={14} />}
                                >
                                    EXPORT
                                </Button>
                                {showExportMenu && (
                                    <div className="absolute top-full right-0 mt-2 w-48 bg-background rounded-lg shadow-xl border border-border p-2 z-20">
                                        <button onClick={() => handleExport()} className="block w-full text-left px-3 py-2 text-sm text-muted hover:bg-surface rounded">
                                            Export to CSV
                                        </button>
                                        <button onClick={handleExportTally} className="block w-full text-left px-3 py-2 text-sm text-muted hover:bg-surface rounded">
                                            Export Tally XML
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    <Button variant="cosmos" onClick={openAddModal} className="h-[42px] px-5 rounded-xl text-xs font-bold shadow-sm bg-[var(--primary)] text-white" leftIcon={<Plus size={14} />}>
                        Add Customer
                    </Button>
                </div>
            </div>

            <div className="flex-1 flex flex-col overflow-hidden">
                <GlassCard className="flex-1 flex flex-col overflow-hidden rounded-[32px] border-border bg-background/40 shadow-xl shadow-black/5 p-4">
                    <div className="flex-1 overflow-auto flex flex-col">
                        {filtered.length === 0 ? (
                            <div className="flex-1 flex items-center justify-center p-10">
                                <EmptyState
                                    title={search ? "No Customers Found" : "No Records Found"}
                                    message={search ? `No results for "${search}".` : "There are no entries to display."}
                                    action={!search && (
                                        <Button variant="cosmos" onClick={openAddModal} leftIcon={<Plus size={16} />}>
                                            Add First Customer
                                        </Button>
                                    )}
                                />
                            </div>
                        ) : (
                            <GlassTable
                                data={paginatedCustomers}
                                columns={[
                                    {
                                        header: (
                                            <input
                                                type="checkbox"
                                                checked={filtered.length > 0 && selectedIds.length === filtered.length}
                                                onChange={(e) => {
                                                    if (e.target.checked) setSelectedIds(filtered.map(c => c.id));
                                                    else setSelectedIds([]);
                                                }}
                                                className="w-4 h-4 rounded border-border-hover text-foreground focus:ring-slate-900"
                                            />
                                        ),
                                        render: (row) => (
                                            <input
                                                type="checkbox"
                                                checked={selectedIds.includes(row.id)}
                                                onChange={(e) => {
                                                    if (e.target.checked) setSelectedIds([...selectedIds, row.id]);
                                                    else setSelectedIds(selectedIds.filter(id => id !== row.id));
                                                }}
                                                className="w-4 h-4 rounded border-border-hover text-foreground focus:ring-slate-900"
                                            />
                                        ),
                                        className: "w-10"
                                    },
                                    {
                                        header: <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Entity / Metadata</span>,
                                        accessorKey: 'name',
                                        render: (row) => (
                                            <div className="flex items-center gap-4">

                                                <div className="min-w-0">
                                                    <div className="font-black text-foreground text-sm uppercase tracking-tight truncate">{row.name}</div>
                                                    <div className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-[0.12em] mt-0.5 truncate">
                                                        {isGstMode
                                                            ? (row.customerCode ? `${row.customerCode} • ` : '') + (row.gstin || 'UNREGISTERED')
                                                            : (row.customerCode || row.phone || 'WALK-IN')}
                                                    </div>
                                                    <div className="mt-1 flex flex-wrap gap-1">
                                                        {Number(row.creditLimit || 0) > 0 &&
                                                            Number(row.totalOutstanding || 0) > Number(row.creditLimit || 0) && (
                                                                <span className="inline-flex rounded-full px-2 py-0.5 text-[8px] font-black uppercase tracking-widest bg-rose-50 text-rose-600 border border-rose-100">
                                                                    OVER LIMIT: {formatInr(Number(row.totalOutstanding || 0) - Number(row.creditLimit || 0))}
                                                                </span>
                                                            )}
                                                        {(() => {
                                                            const dueBadge = getDueBadge(row.nextDueDate);
                                                            if (!dueBadge) return null;
                                                            return (
                                                                <span className={`inline-flex rounded-full px-2 py-0.5 text-[8px] font-black uppercase tracking-widest border ${dueBadge.className.replace('100', '100').replace('700', '700')} bg-amber-50 text-amber-700 border-amber-100`}>
                                                                    {dueBadge.text.toUpperCase()}
                                                                </span>
                                                            );
                                                        })()}
                                                    </div>
                                                </div>
                                            </div>
                                        )
                                    },
                                    { 
                                        header: <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Contact</span>, 
                                        render: (row) => (
                                            <div className="space-y-1">
                                                <div className="text-xs font-bold text-foreground uppercase tracking-widest">{row.phone || 'N/A'}</div>
                                                <div className="text-[11px] text-[var(--text-muted)]">{row.email || ''}</div>
                                            </div>
                                        )
                                    },
                                    { 
                                        header: <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Fiscal Limits</span>, 
                                        render: (row) => (
                                            <div className="space-y-1">
                                                <div className="text-xs font-black text-foreground uppercase tracking-widest">{formatInr(Number(row.creditLimit || 0))}</div>
                                                <div className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-[0.12em] mt-0.5">NET {row.paymentDays ?? 0} DAYS</div>
                                            </div>
                                        )
                                    },
                                    {
                                        header: <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Discount Vector</span>,
                                        render: (row) => {
                                            const type = String(row.defaultBillDiscountType || 'NONE').toUpperCase();
                                            const value = Number(row.defaultBillDiscountValue || 0);
                                            if (!value || type === 'NONE') return <span className="text-[11px] font-bold text-slate-300">NONE</span>;
                                            return (
                                                <div className="text-xs font-black text-foreground uppercase tracking-widest">
                                                    {type === 'PERCENT'
                                                        ? `${value.toFixed(2)}%`
                                                        : formatInr(value)}
                                                </div>
                                            );
                                        }
                                    },
                                    {
                                        header: <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Operations</span>,
                                        render: (row) => (
                                            <div className="flex items-center gap-2">
                                                <button onClick={() => setActiveLedgerCustomer(row)} className="p-2 hover:bg-surface rounded-xl text-muted hover:text-foreground transition-all" title="View Ledger">
                                                    <FileText size={16} />
                                                </button>
                                                <button onClick={() => openEditModal(row)} className="p-2 hover:bg-surface rounded-xl text-muted hover:text-foreground transition-all" title="Edit Customer">
                                                    <Pencil size={16} />
                                                </button>
                                                <button
                                                    onClick={async () => {
                                                        const confirmed = await appConfirm('Delete customer identity?', {
                                                            title: 'Purge Customer',
                                                            confirmLabel: 'Discard',
                                                            intent: 'danger',
                                                        });
                                                        if (confirmed) {
                                                            await deleteCustomer(row.id);
                                                        }
                                                    }}
                                                    className="p-2 hover:bg-rose-50 rounded-xl text-muted hover:text-rose-600 transition-all"
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            </div>
                                        )
                                    }
                                ]}
                            />
                        )}
                    </div>
                </GlassCard>
            </div>

            {filtered.length > 0 && (
                <div className="flex items-center justify-between p-4 bg-slate-100/50 border border-slate-100 rounded-[24px] mt-4 shadow-inner">
                    <div className="flex items-center gap-4">
                        <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-muted">
                             IDENTIFIED {startIndex + 1}-{Math.min(endIndex, filtered.length)} of {filtered.length} selected
                        </span>
                        <select
                            value={pageSize}
                            onChange={(e) => {
                                setPageSize(Number(e.target.value));
                                setCurrentPage(1);
                            }}
                            className="bg-background border border-border text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] px-3 py-1.5 rounded-xl outline-none focus:ring-4 focus:ring-slate-50 focus:border-slate-900 transition-all"
                        >
                            <option value={10}>10 VECTORS</option>
                            <option value={20}>20 VECTORS</option>
                            <option value={50}>50 VECTORS</option>
                            <option value={100}>100 VECTORS</option>
                        </select>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                            disabled={currentPage === 1}
                            className="w-10 h-10 flex items-center justify-center rounded-xl border border-border bg-background text-muted hover:text-foreground hover:border-slate-900 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                        >
                            <ChevronLeft size={16} />
                        </button>
                        <div className="flex items-center gap-1.5">
                            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                                let pageNum;
                                if (totalPages <= 5) pageNum = i + 1;
                                else if (currentPage <= 3) pageNum = i + 1;
                                else if (currentPage >= totalPages - 2) pageNum = totalPages - 4 + i;
                                else pageNum = currentPage - 2 + i;
                                
                                return (
                                    <button
                                        key={pageNum}
                                        onClick={() => setCurrentPage(pageNum)}
                                        className={`w-10 h-10 rounded-xl text-[11px] font-black transition-all ${
                                            currentPage === pageNum
                                                ? 'bg-slate-900 text-white shadow-lg shadow-slate-900/20'
                                                : 'bg-background border border-border text-muted hover:border-slate-900 hover:text-foreground'
                                        }`}
                                    >
                                        {pageNum}
                                    </button>
                                );
                            })}
                        </div>
                        <button
                            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                            disabled={currentPage === totalPages}
                            className="w-10 h-10 flex items-center justify-center rounded-xl border border-border bg-background text-muted hover:text-foreground hover:border-slate-900 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                        >
                            <ChevronRight size={16} />
                        </button>
                    </div>
                </div>
            )}

            {/* Ledger Modal */}
            {activeLedgerCustomer && (
                <CustomerLedgerModal
                    customer={activeLedgerCustomer}
                    onClose={() => setActiveLedgerCustomer(null)}
                />
            )}

            {showModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 backdrop-blur-md p-4 animate-fade-in">
                    <div className="bg-background rounded-[32px] shadow-2xl w-full max-w-2xl overflow-hidden border border-border">
                        <div className="px-8 py-6 border-b border-slate-50 flex justify-between items-center bg-surface/50">
                            <div>
                                <h2 className="font-black text-lg uppercase tracking-tight text-foreground">{editingCustomerId ? 'Modify Identity' : 'New Identity'}</h2>
                                <p className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-[0.12em] mt-0.5">Configure global contact protocol</p>
                            </div>
                            <button onClick={resetModal} className="w-10 h-10 rounded-full hover:bg-rose-50 hover:text-rose-600 text-muted transition-all flex items-center justify-center">✕</button>
                        </div>
                        <div className="p-8 space-y-8 max-h-[75vh] overflow-y-auto scroll-wrapper">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <label className={LABEL_CLASS}>Entity Name *</label>
                                    <input
                                        autoFocus
                                        className={PREMIUM_INPUT_CLASS}
                                        value={formData.name}
                                        onChange={e => setFormData({ ...formData, name: e.target.value })}
                                        placeholder="Legal Name"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className={LABEL_CLASS}>Entity ID / Code</label>
                                    <input
                                        className={PREMIUM_INPUT_CLASS}
                                        value={formData.customerCode}
                                        onChange={e => setFormData({ ...formData, customerCode: e.target.value })}
                                        placeholder="Internal Reference"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <label className={LABEL_CLASS}>Transmission Phone</label>
                                    <input
                                        className={PREMIUM_INPUT_CLASS}
                                        value={formData.phone}
                                        onChange={e => setFormData({ ...formData, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                                        placeholder="10-Digit Master"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className={LABEL_CLASS}>Communication Email</label>
                                    <input
                                        className={PREMIUM_INPUT_CLASS}
                                        value={formData.email}
                                        onChange={e => setFormData({ ...formData, email: e.target.value })}
                                        placeholder="ops@entity.com"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <label className={LABEL_CLASS}>Persistence Status</label>
                                    <select
                                        className={PREMIUM_INPUT_CLASS}
                                        value={formData.isActive ? 'active' : 'inactive'}
                                        onChange={e => setFormData({ ...formData, isActive: e.target.value === 'active' })}
                                    >
                                        <option value="active">Operational Active</option>
                                        <option value="inactive">Protocol Disabled</option>
                                    </select>
                                </div>
                                <div className="space-y-2">
                                    <label className={LABEL_CLASS}>Contact Authority</label>
                                    <input
                                        className={PREMIUM_INPUT_CLASS}
                                        value={formData.contactPerson}
                                        onChange={e => setFormData({ ...formData, contactPerson: e.target.value })}
                                        placeholder="Decision Maker Name"
                                    />
                                </div>
                            </div>

                            <div className="p-6 rounded-[24px] border border-border-hover/40 bg-slate-100/40 space-y-6 shadow-inner">
                                <h3 className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-foreground border-b border-border/60 pb-3 flex items-center gap-2">
                                    <Globe size={14} className="text-indigo-500" /> Geography & Logistics
                                </h3>
                                <div className="grid grid-cols-1 gap-6">
                                    <div className="space-y-2">
                                        <label className={LABEL_CLASS}>Billing Hub Address *</label>
                                        <textarea
                                            className={`${PREMIUM_INPUT_CLASS} h-24 py-4 resize-none`}
                                            value={formData.billing}
                                            onChange={e => setFormData({ ...formData, billing: e.target.value })}
                                            placeholder="Detailed office / warehouse headquarters"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label className={LABEL_CLASS}>Delivery Vector Address</label>
                                        <textarea
                                            className={`${PREMIUM_INPUT_CLASS} h-24 py-4 resize-none`}
                                            value={formData.delivery}
                                            onChange={e => setFormData({ ...formData, delivery: e.target.value })}
                                            placeholder="Leave empty if identical to billing"
                                        />
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 gap-6">
                                    <div className="space-y-2">
                                        <label className={LABEL_CLASS}>Jurisdiction State</label>
                                        <input
                                            className={PREMIUM_INPUT_CLASS}
                                            value={formData.stateName}
                                            onChange={e => setFormData({ ...formData, stateName: e.target.value })}
                                            placeholder="e.g. Tamil Nadu"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label className={LABEL_CLASS}>State Protocol Code</label>
                                        <input
                                            className={PREMIUM_INPUT_CLASS}
                                            value={formData.stateCode}
                                            onChange={e => setFormData({ ...formData, stateCode: e.target.value })}
                                            placeholder="e.g. 33"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="p-6 rounded-[24px] border border-border-hover/40 bg-slate-100/40 space-y-6 shadow-inner">
                                <h3 className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-foreground border-b border-border/60 pb-3 flex items-center gap-2">
                                    <ShieldCheck size={14} className="text-emerald-500" /> Fiscal Intelligence
                                </h3>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div className="space-y-2">
                                        <label className={LABEL_CLASS}>GSTIN Identification</label>
                                        <input
                                            className={`${PREMIUM_INPUT_CLASS} font-mono`}
                                            value={formData.gstin}
                                            onChange={e => setFormData({ ...formData, gstin: e.target.value.toUpperCase().slice(0, 15) })}
                                            placeholder="15 ALPHANUMERIC"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label className={LABEL_CLASS}>PAN Identification</label>
                                        <input
                                            className={`${PREMIUM_INPUT_CLASS} font-mono`}
                                            value={formData.pan}
                                            onChange={e => setFormData({ ...formData, pan: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10) })}
                                            placeholder="ABCDE1234F"
                                        />
                                    </div>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div className="space-y-2">
                                        <label className={LABEL_CLASS}>Credit Load Limit</label>
                                        <input
                                            type="number"
                                            className={PREMIUM_INPUT_CLASS}
                                            value={formData.creditLimit}
                                            onChange={e => setFormData({ ...formData, creditLimit: e.target.value })}
                                            placeholder="0.00"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label className={LABEL_CLASS}>Maturity Days (NET)</label>
                                        <input
                                            type="number"
                                            className={PREMIUM_INPUT_CLASS}
                                            value={formData.paymentDays}
                                            onChange={e => setFormData({ ...formData, paymentDays: e.target.value })}
                                            placeholder="0"
                                        />
                                    </div>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div className="space-y-2">
                                        <label className={LABEL_CLASS}>Auto-Discount Strategy</label>
                                        <select
                                            className={PREMIUM_INPUT_CLASS}
                                            value={formData.defaultBillDiscountType}
                                            onChange={e => setFormData({ ...formData, defaultBillDiscountType: e.target.value as 'NONE' | 'PERCENT' | 'AMOUNT' })}
                                        >
                                            <option value="NONE">Protocol Disabled</option>
                                            <option value="PERCENT">Percentage Value</option>
                                            <option value="AMOUNT">Fixed Amount Vector</option>
                                        </select>
                                    </div>
                                    <div className="space-y-2">
                                        <label className={LABEL_CLASS}>Discount Quota</label>
                                        <div className="relative">
                                            <input
                                                type="number"
                                                disabled={formData.defaultBillDiscountType === 'NONE'}
                                                className={`${PREMIUM_INPUT_CLASS} ${formData.defaultBillDiscountType === 'AMOUNT' ? 'pl-10' : ''} ${formData.defaultBillDiscountType === 'PERCENT' ? 'pr-10' : ''} disabled:opacity-30`}
                                                value={formData.defaultBillDiscountValue}
                                                onChange={e => setFormData({ ...formData, defaultBillDiscountValue: e.target.value })}
                                                placeholder="0.00"
                                            />
                                            {formData.defaultBillDiscountType === 'AMOUNT' && (
                                                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xs font-black text-foreground pointer-events-none z-10">₹</span>
                                            )}
                                            {formData.defaultBillDiscountType === 'PERCENT' && (
                                                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-black text-foreground pointer-events-none z-10">%</span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="p-6 rounded-[24px] border border-border-hover/40 bg-slate-100/40 space-y-6 shadow-inner">
                                <h3 className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-foreground border-b border-border/60 pb-3 flex items-center gap-2">
                                    <Zap size={14} className="text-blue-500" /> Settlement Protocols
                                </h3>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div className="space-y-2">
                                        <label className={LABEL_CLASS}>Banking Institution</label>
                                        <input
                                            className={PREMIUM_INPUT_CLASS}
                                            value={formData.bankName}
                                            onChange={e => setFormData({ ...formData, bankName: e.target.value })}
                                            placeholder="Institutional Name"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label className={LABEL_CLASS}>IFSC Identification</label>
                                        <input
                                            className={`${PREMIUM_INPUT_CLASS} font-mono`}
                                            value={formData.ifscCode}
                                            onChange={e => setFormData({ ...formData, ifscCode: e.target.value.toUpperCase() })}
                                            placeholder="BANK0001234"
                                        />
                                    </div>
                                    <div className="md:col-span-2 space-y-2">
                                        <label className={LABEL_CLASS}>Account Number (Persistence)</label>
                                        <input
                                            className={PREMIUM_INPUT_CLASS}
                                            value={formData.accountNumber}
                                            onChange={e => setFormData({ ...formData, accountNumber: e.target.value })}
                                            placeholder="Standard Bank Account Resolution"
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="p-8 border-t border-slate-50 flex items-center justify-end gap-3 bg-surface/30">
                            <Button variant="ghost" onClick={resetModal} className="px-5 rounded-xl border border-[var(--card-border)] h-9 text-[var(--text-primary)] hover:bg-[var(--bg-secondary)]">
                                Discard
                            </Button>
                            <Button onClick={handleSave} className="px-6 h-9 bg-[var(--primary)] text-white rounded-xl text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] hover:shadow-2xl hover:shadow-slate-900/20 transition-all">
                                {editingCustomerId ? 'Synchronize Identity' : 'Commit Identity'}
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
