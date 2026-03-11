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
import { Download, Upload, Plus, Trash2, FileText, Search, Pencil } from 'lucide-react';
import { appConfirm } from '@/lib/appDialog';
import { useTaxMode } from '@/hooks/useTaxMode';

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
            "Payment Terms (Days)",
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
            alert("Payment Terms (Days) must be a non-negative whole number");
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

    if (error && !loading && customers.length === 0) {
        return (
            <div className="flex items-center justify-center h-full">
                <ErrorState onRetry={() => { void refreshCustomers(); }} />
            </div>
        );
    }

    if (loading && customers.length === 0) {
        return (
            <div className="flex items-center justify-center h-full p-20">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full">
            {/* Actions Bar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between mb-6 bg-[var(--card-bg)] p-3 rounded-xl border border-[var(--card-border)] gap-4">
                <div className="relative flex-1 sm:max-w-md">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" size={18} />
                    <input
                        type="text"
                        placeholder="Search customers..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full pl-12 pr-4 py-2 bg-[var(--bg-secondary)] border-none rounded-lg text-sm focus:ring-2 focus:ring-[var(--primary)] outline-none"
                    />
                </div>

                <div className="flex flex-wrap items-center gap-3 sm:ml-4 w-full sm:w-auto">
                    {selectedIds.length > 0 && (
                        <div className="flex items-center gap-3 animate-fade-in px-4 py-2 bg-emerald-500/10 rounded-lg border border-emerald-500/30">
                            <span className="text-sm font-bold text-emerald-400">{selectedIds.length} selected</span>
                            <div className="h-4 w-px bg-emerald-200 mx-1" />
                            <Button variant="primary" size="sm" onClick={handleBulkExport} leftIcon={<Upload size={14} />}>Export Selected</Button>
                            <Button variant="danger" size="sm" onClick={handleBulkDelete} leftIcon={<Trash2 size={14} />}>Delete Selected</Button>
                        </div>
                    )}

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
                                    className="bg-[var(--card-bg)] border border-[var(--card-border)] text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]"
                                    leftIcon={<Download size={16} />}
                                    disabled={isImporting}
                                >
                                    {isImporting ? 'Importing...' : 'Import'}
                                </Button>
                                {showImportMenu && (
                                    <div className="absolute top-full right-0 mt-2 w-48 bg-[var(--card-bg)] rounded-lg shadow-xl border border-[var(--card-border)] p-2 z-20">
                                        <label className={`block w-full text-left px-3 py-2 text-sm text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] rounded ${isImporting ? 'opacity-50 pointer-events-none' : 'cursor-pointer'}`}>
                                            Import Excel/CSV
                                            <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={handleFileUpload} disabled={isImporting} />
                                        </label>
                                        <label className={`block w-full text-left px-3 py-2 text-sm text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] rounded ${isImporting ? 'opacity-50 pointer-events-none' : 'cursor-pointer'}`}>
                                            Import Tally XML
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
                                className="bg-[var(--card-bg)] border border-[var(--card-border)] text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]"
                                leftIcon={<Upload size={16} />}
                            >
                                Export
                            </Button>
                            {showExportMenu && (
                                <div className="absolute top-full right-0 mt-2 w-48 bg-[var(--card-bg)] rounded-lg shadow-xl border border-[var(--card-border)] p-2 z-20">
                                    <button onClick={() => handleExport()} className="block w-full text-left px-3 py-2 text-sm text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] rounded">
                                        Export to CSV
                                    </button>
                                    <button onClick={handleExportTally} className="block w-full text-left px-3 py-2 text-sm text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] rounded">
                                        Export Tally XML
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>

                    <Button variant="cosmos" onClick={openAddModal} leftIcon={<Plus size={16} />}>
                        Add Customer
                    </Button>
                </div>
            </div>

            {/* Content & Table */}
            <div className="flex-1 overflow-hidden flex flex-col">
                <GlassCard className="flex-1 overflow-hidden flex flex-col border-[var(--card-border)] shadow-sm">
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
                                data={filtered}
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
                                                className="rounded border-[var(--card-border)] text-[var(--primary)] focus:ring-[var(--primary)]"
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
                                                className="rounded border-[var(--card-border)] text-[var(--primary)] focus:ring-[var(--primary)]"
                                            />
                                        ),
                                        className: "w-10"
                                    },
                                    {
                                        header: 'Name',
                                        accessorKey: 'name',
                                        render: (row) => (
                                            <div>
                                                <div className="font-bold text-[var(--text-primary)]">{row.name}</div>
                                                <div className="text-xs text-[var(--text-secondary)]">
                                                    {isGstMode
                                                        ? (row.customerCode ? `${row.customerCode} • ` : '') + (row.gstin || 'Unregistered')
                                                        : (row.customerCode || row.phone || 'Walk-in')}
                                                </div>
                                                <div className="mt-1 flex flex-wrap gap-1">
                                                    {Number(row.creditLimit || 0) > 0 &&
                                                        Number(row.totalOutstanding || 0) > Number(row.creditLimit || 0) && (
                                                            <span className="inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold bg-rose-100 text-rose-700">
                                                                Over credit limit by {formatInr(Number(row.totalOutstanding || 0) - Number(row.creditLimit || 0))}
                                                            </span>
                                                        )}
                                                    {(() => {
                                                        const dueBadge = getDueBadge(row.nextDueDate);
                                                        if (!dueBadge) return null;
                                                        return (
                                                            <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${dueBadge.className}`}>
                                                                {dueBadge.text}
                                                            </span>
                                                        );
                                                    })()}
                                                </div>
                                            </div>
                                        )
                                    },
                                    { header: 'Phone', accessorKey: 'phone' },
                                    { header: 'Credit Limit', render: (row) => `INR ${Number(row.creditLimit || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` },
                                    { header: 'Payment Days', render: (row) => row.paymentDays ?? '-' },
                                    {
                                        header: 'Default Bill Discount',
                                        render: (row) => {
                                            const type = String(row.defaultBillDiscountType || 'NONE').toUpperCase();
                                            const value = Number(row.defaultBillDiscountValue || 0);
                                            if (!value || type === 'NONE') return '-';
                                            return type === 'PERCENT'
                                                ? `${value.toFixed(2)}%`
                                                : `INR ${value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
                                        }
                                    },
                                    { header: 'Email', accessorKey: 'email', className: "hidden md:table-cell" },
                                    {
                                        header: 'Bank Details',
                                        className: "hidden xl:table-cell",
                                        render: (row) => (
                                            <div className="text-xs">
                                                <div className="font-semibold">{row.bankName || '-'}</div>
                                                <div className="text-[var(--text-muted)]">{row.accountNumber || '-'}</div>
                                                <div className="text-[var(--text-muted)]">{row.ifscCode || ''}</div>
                                            </div>
                                        )
                                    },
                                    { header: 'Billing Address', accessorKey: 'billing', className: "hidden lg:table-cell truncate max-w-xs" },
                                    { header: 'Delivery Address', accessorKey: 'delivery', className: "hidden lg:table-cell truncate max-w-xs" },
                                    {
                                        header: 'Actions',
                                        render: (row) => (
                                            <div className="flex items-center gap-2">
                                                <button onClick={() => setActiveLedgerCustomer(row)} className="p-1.5 hover:bg-[var(--bg-secondary)] rounded text-blue-500" title="View Ledger">
                                                    <FileText size={16} />
                                                </button>
                                                <button onClick={() => openEditModal(row)} className="p-1.5 hover:bg-[var(--bg-secondary)] rounded text-amber-600" title="Edit Customer">
                                                    <Pencil size={16} />
                                                </button>
                                                <button
                                                    onClick={async () => {
                                                        const confirmed = await appConfirm('Delete customer?', {
                                                            title: 'Delete Customer',
                                                            confirmLabel: 'Delete',
                                                            intent: 'danger',
                                                        });
                                                        if (confirmed) {
                                                            await deleteCustomer(row.id);
                                                        }
                                                    }}
                                                    className="p-1.5 hover:bg-red-50 rounded text-red-500"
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

            {/* Ledger Modal */}
            {activeLedgerCustomer && (
                <CustomerLedgerModal
                    customer={activeLedgerCustomer}
                    onClose={() => setActiveLedgerCustomer(null)}
                />
            )}

            {showModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-fade-in">
                    <div className="bg-[var(--card-bg)] rounded-xl shadow-2xl w-full max-w-lg overflow-hidden text-[var(--text-primary)] border border-[var(--card-border)]">
                        <div className="px-6 py-4 border-b border-[var(--card-border)] flex justify-between items-center bg-[var(--bg-secondary)]">
                            <h2 className="font-bold text-lg">{editingCustomerId ? 'Edit Customer' : 'Add New Customer'}</h2>
                            <button onClick={resetModal} className="text-[var(--text-muted)] hover:text-red-500">✕</button>
                        </div>
                        <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
                            <div>
                                <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">Customer Name *</label>
                                <input
                                    autoFocus
                                    className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 outline-none focus:border-emerald-500 text-[var(--text-primary)]"
                                    value={formData.name}
                                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">Customer Code</label>
                                    <input
                                        className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 outline-none focus:border-emerald-500 text-[var(--text-primary)]"
                                        value={formData.customerCode}
                                        onChange={e => setFormData({ ...formData, customerCode: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">Phone</label>
                                    <input
                                        className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 outline-none focus:border-emerald-500 text-[var(--text-primary)]"
                                        value={formData.phone}
                                        onChange={e => setFormData({ ...formData, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">Email</label>
                                    <input
                                        className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 outline-none focus:border-emerald-500 text-[var(--text-primary)]"
                                        value={formData.email}
                                        onChange={e => setFormData({ ...formData, email: e.target.value })}
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">Status</label>
                                <select
                                    className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 outline-none focus:border-emerald-500 text-[var(--text-primary)]"
                                    value={formData.isActive ? 'active' : 'inactive'}
                                    onChange={e => setFormData({ ...formData, isActive: e.target.value === 'active' })}
                                >
                                    <option value="active">Active</option>
                                    <option value="inactive">Inactive</option>
                                </select>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">PAN <span className="text-[var(--text-muted)] font-normal normal-case">(Optional)</span></label>
                                    <input
                                        className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 outline-none focus:border-emerald-500 uppercase text-[var(--text-primary)]"
                                        value={formData.pan}
                                        placeholder="ABCDE1234F"
                                        maxLength={10}
                                        onChange={e => setFormData({ ...formData, pan: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10) })}
                                    />
                                </div>
                                {isGstMode && (
                                    <div>
                                        <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">
                                            GSTIN <span className="text-[var(--text-muted)] font-normal normal-case">(Optional)</span>
                                        </label>
                                        <input
                                            className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 outline-none focus:border-emerald-500 uppercase text-[var(--text-primary)]"
                                            value={formData.gstin}
                                            onChange={e => setFormData({ ...formData, gstin: e.target.value.toUpperCase().slice(0, 15) })}
                                        />
                                    </div>
                                )}
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">Contact Person</label>
                                    <input
                                        className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 outline-none focus:border-emerald-500 text-[var(--text-primary)]"
                                        value={formData.contactPerson}
                                        onChange={e => setFormData({ ...formData, contactPerson: e.target.value })}
                                        placeholder="Name of contact person"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">Bank Name</label>
                                    <input
                                        className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 outline-none focus:border-emerald-500 text-[var(--text-primary)]"
                                        value={formData.bankName}
                                        onChange={e => setFormData({ ...formData, bankName: e.target.value })}
                                        placeholder="e.g. HDFC Bank"
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">Account Number</label>
                                    <input
                                        className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 outline-none focus:border-emerald-500 text-[var(--text-primary)]"
                                        value={formData.accountNumber}
                                        onChange={e => setFormData({ ...formData, accountNumber: e.target.value })}
                                        placeholder="Bank account number"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">IFSC Code</label>
                                    <input
                                        className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 outline-none focus:border-emerald-500 uppercase text-[var(--text-primary)]"
                                        value={formData.ifscCode}
                                        onChange={e => setFormData({ ...formData, ifscCode: e.target.value.toUpperCase() })}
                                        placeholder="IFSC code"
                                    />
                                </div>
                            </div>
                            {isGstMode && (
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">State Code</label>
                                        <input
                                            className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 outline-none focus:border-emerald-500 text-[var(--text-primary)]"
                                            value={formData.stateCode}
                                            onChange={e => setFormData({ ...formData, stateCode: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">State Name</label>
                                        <input
                                            className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 outline-none focus:border-emerald-500 text-[var(--text-primary)]"
                                            value={formData.stateName}
                                            onChange={e => setFormData({ ...formData, stateName: e.target.value })}
                                        />
                                    </div>
                                </div>
                            )}
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">Credit Limit</label>
                                    <input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 outline-none focus:border-emerald-500 text-[var(--text-primary)]"
                                        value={formData.creditLimit}
                                        onChange={e => setFormData({ ...formData, creditLimit: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">Payment Terms (Days)</label>
                                    <input
                                        type="number"
                                        min="0"
                                        step="1"
                                        className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 outline-none focus:border-emerald-500 text-[var(--text-primary)]"
                                        value={formData.paymentDays}
                                        onChange={e => setFormData({ ...formData, paymentDays: e.target.value })}
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">Default Bill Discount Type</label>
                                    <select
                                        className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 outline-none focus:border-emerald-500 text-[var(--text-primary)]"
                                        value={formData.defaultBillDiscountType}
                                        onChange={e => setFormData({ ...formData, defaultBillDiscountType: e.target.value as 'NONE' | 'PERCENT' | 'AMOUNT' })}
                                    >
                                        <option value="NONE">None</option>
                                        <option value="PERCENT">Percentage</option>
                                        <option value="AMOUNT">Amount</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">Default Bill Discount Value</label>
                                    <div className="relative">
                                        {formData.defaultBillDiscountType === 'AMOUNT' && (
                                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[var(--text-muted)]">₹</span>
                                        )}
                                        {formData.defaultBillDiscountType === 'PERCENT' && (
                                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[var(--text-muted)]">%</span>
                                        )}
                                        <input
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            disabled={formData.defaultBillDiscountType === 'NONE'}
                                            className={`w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded py-2 outline-none focus:border-emerald-500 text-[var(--text-primary)] ${formData.defaultBillDiscountType === 'AMOUNT' ? 'pl-7 pr-3' : 'px-3'} ${formData.defaultBillDiscountType === 'PERCENT' ? 'pr-7' : ''} disabled:opacity-60`}
                                            value={formData.defaultBillDiscountValue}
                                            onChange={e => setFormData({ ...formData, defaultBillDiscountValue: e.target.value })}
                                        />
                                    </div>
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">Billing Address *</label>
                                <textarea
                                    className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 outline-none focus:border-emerald-500 h-16 text-[var(--text-primary)]"
                                    value={formData.billing}
                                    onChange={e => setFormData({ ...formData, billing: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">Delivery Address (Optional)</label>
                                <textarea
                                    className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 outline-none focus:border-emerald-500 h-16 text-[var(--text-primary)]"
                                    value={formData.delivery}
                                    onChange={e => setFormData({ ...formData, delivery: e.target.value })}
                                />
                            </div>
                        </div>
                        <div className="px-6 py-4 bg-[var(--bg-secondary)] border-t border-[var(--card-border)] flex justify-end gap-3">
                            <button onClick={resetModal} className="px-4 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] rounded">Cancel</button>
                            <Button variant="primary" onClick={handleSave}>{editingCustomerId ? 'Update Customer' : 'Save Customer'}</Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
