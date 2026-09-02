'use client';
import React, { useEffect, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { useCustomers } from '@/context/CustomerContext';
import CustomerLedgerModal from '@/components/portal/CustomerLedgerModal';
import { EmptyState } from '@/components/system-states/EmptyState';
import { ErrorState } from '@/components/system-states/ErrorState';
import { Button } from '@/components/ui/Button';
import { Download, Upload, Plus, Trash2, FileText, Search, Pencil, ChevronLeft, ChevronRight, Users, ShieldAlert, CreditCard, X, CheckCircle } from 'lucide-react';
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
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(25);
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
        const headers = ["Customer Name", "Phone", "Email", "Billing Address", "Delivery Address", "GSTIN", "PAN", "Credit Limit", "Due Days"];
        const escapeCsv = (str: string) => {
            if (!str) return '';
            const val = String(str);
            if (val.includes(',') || val.includes('"') || val.includes('\n')) {
                return `"${val.replace(/"/g, '""')}"`;
            }
            return val;
        };

        const rows = dataset.map(c => [
            escapeCsv(c.name),
            escapeCsv(c.phone || ''),
            escapeCsv(c.email || ''),
            escapeCsv(c.billing || ''),
            escapeCsv(c.delivery || ''),
            escapeCsv(c.gstin || ''),
            escapeCsv(c.pan || ''),
            c.creditLimit || '0',
            c.paymentDays || '0'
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
        const xml = `<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE>
    <HEADER>
        <TALLYREQUEST>Import Data</TALLYREQUEST>
    </HEADER>
    <BODY>
        <IMPORTDATA>
            <REQUESTDESC>
                <REPORTNAME>All Masters</REPORTNAME>
            </REQUESTDESC>
            <REQUESTDATA>
                ${customers.map(c => `
                <TALLYMESSAGE xmlns:UDF="TallyUDF">
                    <LEDGER NAME="${c.name}" ACTION="Create">
                        <NAME>${c.name}</NAME>
                        <PARENT>Sundry Debtors</PARENT>
                        <OPENINGBALANCE>0</OPENINGBALANCE>
                        <ISBILLWISEON>Yes</ISBILLWISEON>
                        <PARTYGSTIN>${c.gstin || ''}</PARTYGSTIN>
                    </LEDGER>
                </TALLYMESSAGE>
                `).join('')}
            </REQUESTDATA>
        </IMPORTDATA>
    </BODY>
</ENVELOPE>`;

        const blob = new Blob([xml], { type: 'text/xml' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `customers_tally_${new Date().toISOString().split('T')[0]}.xml`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setIsImporting(true);
        const reader = new FileReader();

        if (file.name.endsWith('.xml')) {
            reader.onload = async (evt) => {
                try {
                    const text = evt.target?.result as string;
                    const parser = new DOMParser();
                    const xmlDoc = parser.parseFromString(text, 'text/xml');
                    const ledgers = xmlDoc.getElementsByTagName('LEDGER');
                    const parsedCustomers: any[] = [];

                    for (let i = 0; i < ledgers.length; i++) {
                        const ledger = ledgers[i];
                        const name = ledger.getAttribute('NAME') || ledger.getElementsByTagName('NAME')[0]?.textContent || '';
                        const parent = ledger.getElementsByTagName('PARENT')[0]?.textContent || '';
                        const gstin = ledger.getElementsByTagName('PARTYGSTIN')[0]?.textContent || '';

                        if (parent.toLowerCase().includes('debtor') || !parent) {
                            if (name) {
                                parsedCustomers.push({
                                    name,
                                    gstin,
                                    phone: '',
                                    email: '',
                                    billing: '',
                                    delivery: '',
                                    isActive: true
                                });
                            }
                        }
                    }

                    if (parsedCustomers.length > 0) {
                        await addBulkCustomers(parsedCustomers);
                        alert(`Successfully imported ${parsedCustomers.length} customers from Tally XML`);
                    } else {
                        alert('No valid Sundry Debtors found in XML file.');
                    }
                } catch (err) {
                    console.error(err);
                    alert('Error parsing XML file. Ensure standard Tally XML format.');
                } finally {
                    setIsImporting(false);
                    setShowImportMenu(false);
                }
            };
            reader.readAsText(file);
        } else {
            reader.onload = async (evt) => {
                try {
                    const data = new Uint8Array(evt.target?.result as ArrayBuffer);
                    const workbook = XLSX.read(data, { type: 'array' });
                    const sheetName = workbook.SheetNames[0];
                    const worksheet = workbook.Sheets[sheetName];
                    const json = XLSX.utils.sheet_to_json(worksheet);

                    const parsedCustomers = json.map((row: any) => ({
                        name: String(row['Customer Name'] || row['Name'] || row['name'] || '').trim(),
                        customerCode: String(row['Customer Code'] || row['Code'] || row['code'] || '').trim(),
                        phone: String(row['Phone'] || row['phone'] || row['Mobile'] || '').trim(),
                        email: String(row['Email'] || row['email'] || '').trim(),
                        billing: String(row['Billing Address'] || row['Address'] || row['address'] || '').trim(),
                        delivery: String(row['Delivery Address'] || row['Delivery'] || '').trim(),
                        gstin: String(row['GSTIN'] || row['gstin'] || '').trim(),
                        pan: String(row['PAN'] || row['pan'] || '').trim(),
                        creditLimit: Number(row['Credit Limit'] || row['creditLimit'] || 0) || undefined,
                        paymentDays: Number(row['Due Days'] || row['paymentDays'] || 0) || undefined,
                        isActive: true
                    })).filter(c => c.name);

                    if (parsedCustomers.length > 0) {
                        await addBulkCustomers(parsedCustomers);
                        alert(`Successfully imported ${parsedCustomers.length} customers.`);
                    } else {
                        alert('No valid customer records found. Please check file format.');
                    }
                } catch (err) {
                    console.error(err);
                    alert('Failed to import CSV/Excel file.');
                } finally {
                    setIsImporting(false);
                    setShowImportMenu(false);
                }
            };
            reader.readAsArrayBuffer(file);
        }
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
            creditLimit: customer.creditLimit ? String(customer.creditLimit) : '',
            paymentDays: customer.paymentDays !== undefined ? String(customer.paymentDays) : '',
            defaultBillDiscountType: customer.defaultBillDiscountType || 'NONE',
            defaultBillDiscountValue: customer.defaultBillDiscountValue ? String(customer.defaultBillDiscountValue) : '',
            isActive: customer.isActive ?? true,
            contactPerson: customer.contactPerson || '',
            bankName: customer.bankName || '',
            accountNumber: customer.accountNumber || '',
            ifscCode: customer.ifscCode || ''
        });
        setShowModal(true);
    };

    const resetModal = () => {
        setShowModal(false);
        setEditingCustomerId(null);
        setFormData(getInitialFormData());
    };

    const handleSave = async () => {
        const { name, phone, gstin, pan, customerCode, email, billing, creditLimit, paymentDays, defaultBillDiscountType, defaultBillDiscountValue, stateCode, stateName } = formData;

        if (!name.trim()) {
            alert("Customer Name is mandatory.");
            return;
        }

        if (phone && !/^\d{10}$/.test(phone.trim())) {
            alert("Phone number must be exactly 10 digits.");
            return;
        }

        if (isGstMode && gstin) {
            const gstinRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
            if (!gstinRegex.test(gstin.trim())) {
                alert("Invalid GSTIN structure. Example: 29ABCDE1234F1Z5");
                return;
            }
        }

        if (pan && !/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(pan.trim())) {
            alert("Invalid PAN format. Example: ABCDE1234F");
            return;
        }

        const payload = {
            name: name.trim(),
            customerCode: customerCode.trim(),
            phone: phone.trim(),
            email: email.trim(),
            billing: billing.trim(),
            delivery: formData.delivery.trim() || billing.trim(),
            pan: pan.trim().toUpperCase(),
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
                gstin: gstin.trim().toUpperCase(),
                stateCode: stateCode.trim(),
                stateName: stateName.trim(),
            } : {}),
        };

        if (editingCustomerId) {
            await updateCustomer(editingCustomerId, payload);
        } else {
            await addCustomer(payload);
        }

        resetModal();
    };

    const formatInr = (value: number) => `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    const totalReceivables = customers.reduce((sum, c) => sum + (Number(c.totalOutstanding) || 0), 0);
    const activeCount = customers.filter(c => c.isActive !== false).length;
    const overLimitCount = customers.filter(c => Number(c.creditLimit) > 0 && Number(c.totalOutstanding) > Number(c.creditLimit)).length;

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
            <div className="flex items-center justify-center h-full p-12">
                <ErrorState onRetry={() => { void refreshCustomers(); }} />
            </div>
        );
    }

    if (loading && customers.length === 0) {
        return (
            <div className="flex items-center justify-center p-16 rounded-lg border border-gray-200 bg-white">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
            </div>
        );
    }

    return (
        <div className="space-y-4">
            {/* 1. KPI Cards */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[12px] font-medium text-gray-500">Total Customers</span>
                    <span className="text-[20px] font-semibold text-gray-900 font-sans tabular-nums">
                        {customers.length}
                    </span>
                    <span className="text-[11px] text-gray-400">{activeCount} active directory profiles</span>
                </div>
                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[12px] font-medium text-gray-500">Total Receivables</span>
                    <span className="text-[20px] font-semibold text-blue-700 font-sans tabular-nums">
                        {formatInr(totalReceivables)}
                    </span>
                    <span className="text-[11px] text-gray-400">Total customer balance due</span>
                </div>
                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[12px] font-medium text-gray-500">Active Accounts</span>
                    <span className="text-[20px] font-semibold text-emerald-600 font-sans tabular-nums">
                        {activeCount}
                    </span>
                    <span className="text-[11px] text-gray-400">Operational commercial buyers</span>
                </div>
                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[12px] font-medium text-gray-500">Credit Limit Alerts</span>
                    <span className={`text-[20px] font-semibold font-sans tabular-nums ${overLimitCount > 0 ? 'text-rose-600' : 'text-gray-900'}`}>
                        {overLimitCount}
                    </span>
                    <span className="text-[11px] text-rose-600/80 font-medium">Exceeding allocated credit limit</span>
                </div>
            </div>

            {/* 2. Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white p-3 shadow-sm">
                <div className="relative flex-1 min-w-[240px] max-w-md">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
                    <input
                        type="text"
                        placeholder="Search by customer name, code, phone, or GSTIN..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full pl-9 pr-3 h-8 bg-gray-50/50 border border-gray-200 rounded-md text-[12px] text-gray-900 placeholder:text-gray-400 focus:bg-white focus:border-blue-500 outline-none transition-colors"
                    />
                </div>

                <div className="flex items-center gap-2">
                    {selectedIds.length > 0 ? (
                        <div className="flex items-center gap-2 px-3 py-1 bg-blue-50 rounded-md border border-blue-200/80 text-[12px]">
                            <span className="font-semibold text-blue-700">{selectedIds.length} selected</span>
                            <div className="h-3.5 w-px bg-blue-200" />
                            <Button variant="ghost" size="sm" onClick={handleBulkExport} className="h-6 text-[11px] px-2 text-blue-700 hover:bg-blue-100" leftIcon={<Upload size={12} />}>Export</Button>
                            <Button variant="ghost" size="sm" onClick={handleBulkDelete} className="h-6 text-[11px] px-2 text-rose-600 hover:bg-rose-100" leftIcon={<Trash2 size={12} />}>Delete</Button>
                        </div>
                    ) : (
                        <div className="flex items-center gap-2" ref={importExportMenuRef}>
                            {canBulkImport && (
                                <div className="relative">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => {
                                            if (isImporting) return;
                                            setShowImportMenu(prev => !prev);
                                            setShowExportMenu(false);
                                        }}
                                        className="h-8 rounded-md px-3 text-[12px] border-gray-200 bg-white text-gray-700 hover:bg-gray-50 shadow-sm"
                                        leftIcon={<Download size={13} />}
                                        disabled={isImporting}
                                    >
                                        {isImporting ? 'Importing...' : 'Import'}
                                    </Button>
                                    {showImportMenu && (
                                        <div className="absolute top-full right-0 mt-1.5 w-44 bg-white rounded-lg shadow-lg border border-gray-200 p-1 z-50 text-[12px]">
                                            <label className="block w-full text-left px-3 py-2 text-gray-700 hover:bg-gray-50 rounded cursor-pointer font-medium">
                                                Excel / CSV
                                                <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={handleFileUpload} disabled={isImporting} />
                                            </label>
                                            <label className="block w-full text-left px-3 py-2 text-gray-700 hover:bg-gray-50 rounded cursor-pointer font-medium">
                                                Tally XML
                                                <input type="file" accept=".xml" className="hidden" onChange={handleFileUpload} disabled={isImporting} />
                                            </label>
                                        </div>
                                    )}
                                </div>
                            )}

                            <div className="relative">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => {
                                        setShowExportMenu(prev => !prev);
                                        setShowImportMenu(false);
                                    }}
                                    className="h-8 rounded-md px-3 text-[12px] border-gray-200 bg-white text-gray-700 hover:bg-gray-50 shadow-sm"
                                    leftIcon={<Upload size={13} />}
                                >
                                    Export CSV
                                </Button>
                                {showExportMenu && (
                                    <div className="absolute top-full right-0 mt-1.5 w-44 bg-white rounded-lg shadow-lg border border-gray-200 p-1 z-50 text-[12px]">
                                        <button onClick={() => { handleExport(); setShowExportMenu(false); }} className="block w-full text-left px-3 py-2 text-gray-700 hover:bg-gray-50 rounded font-medium">
                                            CSV / Excel
                                        </button>
                                        <button onClick={() => { handleExportTally(); setShowExportMenu(false); }} className="block w-full text-left px-3 py-2 text-gray-700 hover:bg-gray-50 rounded font-medium">
                                            Tally XML
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    <Button
                        variant="fresh"
                        size="sm"
                        onClick={openAddModal}
                        className="h-8 rounded-md !bg-blue-600 px-3.5 text-[12px] font-medium text-white hover:!bg-blue-700 shadow-sm"
                        leftIcon={<Plus size={13} />}
                    >
                        Add Customer
                    </Button>
                </div>
            </div>

            {/* 3. High-Density ERP Table */}
            <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
                {filtered.length === 0 ? (
                    <div className="p-8">
                        <EmptyState
                            title={search ? "No customers found" : "No customers registered"}
                            message={search ? `No customer profiles matching "${search}".` : "Add your commercial buyers and retail customers to track invoices and balances."}
                            action={!search ? <Button variant="primary" onClick={openAddModal}>+ Add First Customer</Button> : undefined}
                        />
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-gray-50/80 border-b border-gray-200 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                                    <th className="px-3 py-2.5 w-8 text-center">
                                        <input
                                            type="checkbox"
                                            checked={filtered.length > 0 && selectedIds.length === filtered.length}
                                            onChange={(e) => {
                                                if (e.target.checked) setSelectedIds(filtered.map(c => c.id));
                                                else setSelectedIds([]);
                                            }}
                                            className="w-3.5 h-3.5 accent-blue-600 rounded cursor-pointer"
                                        />
                                    </th>
                                    <th className="px-3 py-2.5">Customer &amp; Identity</th>
                                    <th className="px-3 py-2.5">Phone &amp; Email</th>
                                    <th className="px-3 py-2.5">Credit Terms</th>
                                    <th className="px-3 py-2.5">Default Discount</th>
                                    <th className="px-3 py-2.5 text-right">Outstanding Due</th>
                                    <th className="px-3 py-2.5 text-center">Status</th>
                                    <th className="px-3 py-2.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 text-[12px] text-gray-700">
                                {paginatedCustomers.map((row) => {
                                    const isSelected = selectedIds.includes(row.id);
                                    const discType = String(row.defaultBillDiscountType || 'NONE').toUpperCase();
                                    const discVal = Number(row.defaultBillDiscountValue || 0);
                                    const outstanding = Number(row.totalOutstanding || 0);
                                    const creditLimit = Number(row.creditLimit || 0);
                                    const isOverLimit = creditLimit > 0 && outstanding > creditLimit;

                                    return (
                                        <tr key={row.id} className={`h-10 hover:bg-gray-50/80 transition-colors ${isSelected ? 'bg-blue-50/40' : ''}`}>
                                            <td className="px-3 py-2 text-center">
                                                <input
                                                    type="checkbox"
                                                    checked={isSelected}
                                                    onChange={(e) => {
                                                        if (e.target.checked) setSelectedIds([...selectedIds, row.id]);
                                                        else setSelectedIds(selectedIds.filter(id => id !== row.id));
                                                    }}
                                                    className="w-3.5 h-3.5 accent-blue-600 rounded cursor-pointer"
                                                />
                                            </td>
                                            <td className="px-3 py-2 max-w-[220px]">
                                                <div className="font-medium text-gray-900 truncate">{row.name}</div>
                                                <div className="text-[10px] text-gray-400 font-mono mt-0.5 truncate">
                                                    {isGstMode
                                                        ? (row.customerCode ? `${row.customerCode} • ` : '') + (row.gstin || 'UNREGISTERED')
                                                        : (row.customerCode || row.phone || 'WALK-IN')}
                                                </div>
                                            </td>
                                            <td className="px-3 py-2 text-[11px] text-gray-600">
                                                <div>{row.phone || '-'}</div>
                                                {row.email && <div className="text-gray-400 text-[10px] truncate max-w-[150px]">{row.email}</div>}
                                            </td>
                                            <td className="px-3 py-2 text-[11px]">
                                                {creditLimit > 0 ? (
                                                    <div>
                                                        <span className="font-medium text-gray-800">{formatInr(creditLimit)}</span>
                                                        <span className="text-gray-400 text-[10px] block">NET {row.paymentDays ?? 0}d</span>
                                                    </div>
                                                ) : (
                                                    <span className="text-gray-400">Standard</span>
                                                )}
                                            </td>
                                            <td className="px-3 py-2 text-[11px]">
                                                {discVal > 0 && discType !== 'NONE' ? (
                                                    <span className="font-medium text-gray-800">
                                                        {discType === 'PERCENT' ? `${discVal.toFixed(2)}%` : formatInr(discVal)}
                                                    </span>
                                                ) : (
                                                    <span className="text-gray-400">-</span>
                                                )}
                                            </td>
                                            <td className="px-3 py-2 text-right font-semibold tabular-nums">
                                                <span className={outstanding > 0 ? 'text-rose-600' : 'text-gray-700'}>
                                                    {formatInr(outstanding)}
                                                </span>
                                                {isOverLimit && (
                                                    <span className="block text-[9px] font-semibold text-rose-600 uppercase">
                                                        Over Limit
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-3 py-2 text-center">
                                                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                                    row.isActive !== false
                                                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60'
                                                        : 'bg-gray-100 text-gray-500'
                                                }`}>
                                                    {row.isActive !== false ? 'Active' : 'Inactive'}
                                                </span>
                                            </td>
                                            <td className="px-3 py-2 text-right">
                                                <div className="flex items-center justify-end gap-1">
                                                    <button
                                                        onClick={() => setActiveLedgerCustomer(row)}
                                                        className="p-1 hover:bg-gray-100 rounded text-gray-500 hover:text-blue-600 transition-colors"
                                                        title="Statement &amp; Ledger"
                                                    >
                                                        <FileText size={14} />
                                                    </button>
                                                    <button
                                                        onClick={() => openEditModal(row)}
                                                        className="p-1 hover:bg-gray-100 rounded text-gray-500 hover:text-gray-800 transition-colors"
                                                        title="Edit Profile"
                                                    >
                                                        <Pencil size={14} />
                                                    </button>
                                                    <button
                                                        onClick={async () => {
                                                            const confirmed = await appConfirm(`Delete customer "${row.name}"?`, {
                                                                title: 'Delete Customer',
                                                                confirmLabel: 'Delete',
                                                                intent: 'danger',
                                                            });
                                                            if (confirmed) {
                                                                await deleteCustomer(row.id);
                                                            }
                                                        }}
                                                        className="p-1 hover:bg-rose-50 rounded text-gray-400 hover:text-rose-600 transition-colors"
                                                        title="Delete Customer"
                                                    >
                                                        <Trash2 size={14} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* 4. Pagination */}
                {filtered.length > 0 && (
                    <div className="flex items-center justify-between px-4 py-3 bg-white border-t border-gray-200 text-[12px] text-gray-500">
                        <div className="flex items-center gap-3">
                            <span>
                                Showing {startIndex + 1}-{Math.min(endIndex, filtered.length)} of {filtered.length} customers
                            </span>
                            <select
                                value={pageSize}
                                onChange={(e) => {
                                    setPageSize(Number(e.target.value));
                                    setCurrentPage(1);
                                }}
                                className="h-7 px-2 text-[11px] rounded border border-gray-200 bg-white text-gray-700 focus:outline-none"
                            >
                                <option value={25}>25 per page</option>
                                <option value={50}>50 per page</option>
                                <option value={100}>100 per page</option>
                            </select>
                        </div>

                        <div className="flex items-center gap-1">
                            <button
                                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                                disabled={currentPage === 1}
                                className="h-7 w-7 flex items-center justify-center rounded border border-gray-200 hover:bg-gray-50 disabled:opacity-40 text-gray-600"
                            >
                                <ChevronLeft size={14} />
                            </button>
                            <span className="px-2 font-medium text-gray-700">
                                Page {currentPage} of {Math.max(1, totalPages)}
                            </span>
                            <button
                                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                                disabled={currentPage === totalPages || totalPages === 0}
                                className="h-7 w-7 flex items-center justify-center rounded border border-gray-200 hover:bg-gray-50 disabled:opacity-40 text-gray-600"
                            >
                                <ChevronRight size={14} />
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* 5. Statement & Ledger Modal */}
            {activeLedgerCustomer && (
                <CustomerLedgerModal
                    customer={activeLedgerCustomer}
                    onClose={() => setActiveLedgerCustomer(null)}
                />
            )}

            {/* 6. Customer Add/Edit Modal */}
            {showModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 animate-fade-in">
                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden border border-gray-200 flex flex-col max-h-[90vh]">
                        <div className="px-5 py-3.5 border-b border-gray-200 flex justify-between items-center bg-gray-50/50">
                            <div>
                                <h3 className="font-semibold text-[14px] text-gray-900">
                                    {editingCustomerId ? 'Edit Customer Profile' : 'Add New Customer'}
                                </h3>
                                <p className="text-[11px] text-gray-500">Configure billing, shipping, GSTIN, and credit terms.</p>
                            </div>
                            <button onClick={resetModal} className="text-gray-400 hover:text-gray-600">
                                <X size={18} />
                            </button>
                        </div>

                        <div className="p-5 space-y-4 text-[12px] overflow-y-auto">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-medium text-gray-500 mb-1">Customer / Business Name *</label>
                                    <input
                                        autoFocus
                                        className="w-full px-3 h-8 text-[12px] border border-gray-200 rounded-md bg-white text-gray-900 outline-none focus:border-blue-500"
                                        value={formData.name}
                                        onChange={e => setFormData({ ...formData, name: e.target.value })}
                                        placeholder="Legal Company / Name"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-medium text-gray-500 mb-1">Customer Code / Ref #</label>
                                    <input
                                        className="w-full px-3 h-8 text-[12px] border border-gray-200 rounded-md bg-white text-gray-900 outline-none focus:border-blue-500"
                                        value={formData.customerCode}
                                        onChange={e => setFormData({ ...formData, customerCode: e.target.value })}
                                        placeholder="Ex: CUST-001"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-medium text-gray-500 mb-1">Phone Number</label>
                                    <input
                                        className="w-full px-3 h-8 text-[12px] border border-gray-200 rounded-md bg-white text-gray-900 outline-none focus:border-blue-500"
                                        value={formData.phone}
                                        onChange={e => setFormData({ ...formData, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                                        placeholder="10-digit mobile"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-medium text-gray-500 mb-1">Email Address</label>
                                    <input
                                        className="w-full px-3 h-8 text-[12px] border border-gray-200 rounded-md bg-white text-gray-900 outline-none focus:border-blue-500"
                                        value={formData.email}
                                        onChange={e => setFormData({ ...formData, email: e.target.value })}
                                        placeholder="billing@company.com"
                                    />
                                </div>
                            </div>

                            {/* Tax & Financial Details */}
                            <div className="p-3 bg-gray-50/70 rounded-lg border border-gray-200 space-y-3">
                                <h4 className="font-semibold text-[12px] text-gray-800">GST &amp; Financial Terms</h4>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-[11px] font-medium text-gray-500 mb-1">GSTIN Number</label>
                                        <input
                                            className="w-full px-3 h-8 text-[12px] font-mono border border-gray-200 rounded-md bg-white text-gray-900 outline-none focus:border-blue-500"
                                            value={formData.gstin}
                                            onChange={e => setFormData({ ...formData, gstin: e.target.value.toUpperCase().slice(0, 15) })}
                                            placeholder="15-digit GSTIN"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-medium text-gray-500 mb-1">PAN Number</label>
                                        <input
                                            className="w-full px-3 h-8 text-[12px] font-mono border border-gray-200 rounded-md bg-white text-gray-900 outline-none focus:border-blue-500"
                                            value={formData.pan}
                                            onChange={e => setFormData({ ...formData, pan: e.target.value.toUpperCase().slice(0, 10) })}
                                            placeholder="ABCDE1234F"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-medium text-gray-500 mb-1">Credit Limit (₹)</label>
                                        <input
                                            type="number"
                                            className="w-full px-3 h-8 text-[12px] border border-gray-200 rounded-md bg-white text-gray-900 outline-none focus:border-blue-500"
                                            value={formData.creditLimit}
                                            onChange={e => setFormData({ ...formData, creditLimit: e.target.value })}
                                            placeholder="0.00"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-medium text-gray-500 mb-1">Payment Due Days (NET)</label>
                                        <input
                                            type="number"
                                            className="w-full px-3 h-8 text-[12px] border border-gray-200 rounded-md bg-white text-gray-900 outline-none focus:border-blue-500"
                                            value={formData.paymentDays}
                                            onChange={e => setFormData({ ...formData, paymentDays: e.target.value })}
                                            placeholder="Ex: 30"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Addresses */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-medium text-gray-500 mb-1">Billing Address</label>
                                    <textarea
                                        rows={2}
                                        className="w-full p-2.5 text-[12px] border border-gray-200 rounded-md bg-white text-gray-900 outline-none focus:border-blue-500 resize-none"
                                        value={formData.billing}
                                        onChange={e => setFormData({ ...formData, billing: e.target.value })}
                                        placeholder="Headquarters address..."
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-medium text-gray-500 mb-1">Shipping / Delivery Address</label>
                                    <textarea
                                        rows={2}
                                        className="w-full p-2.5 text-[12px] border border-gray-200 rounded-md bg-white text-gray-900 outline-none focus:border-blue-500 resize-none"
                                        value={formData.delivery}
                                        onChange={e => setFormData({ ...formData, delivery: e.target.value })}
                                        placeholder="Leave blank if identical to billing..."
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="px-5 py-3 border-t border-gray-200 bg-gray-50/50 flex justify-end gap-2">
                            <Button variant="outline" size="sm" onClick={resetModal} className="h-8 text-[12px]">
                                Cancel
                            </Button>
                            <Button variant="fresh" size="sm" onClick={handleSave} className="h-8 !bg-blue-600 text-white hover:!bg-blue-700 text-[12px]" leftIcon={<CheckCircle size={13} />}>
                                {editingCustomerId ? 'Update Customer' : 'Save Customer'}
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
