'use client';
import React, { useEffect, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { useSuppliers } from '@/context/SupplierContext';
import { EmptyState } from '@/components/system-states/EmptyState';
import { ErrorState } from '@/components/system-states/ErrorState';
import { Button } from '@/components/ui/Button';
import { Truck, Phone, Mail, MapPin, Download, Upload, Plus, Trash2, FileText, Search, Pencil, ChevronLeft, ChevronRight, X, CheckCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { appConfirm } from '@/lib/appDialog';
import { useTaxMode } from '@/hooks/useTaxMode';

export default function SuppliersTab({ canBulkImport = true }: { canBulkImport?: boolean }) {
    const router = useRouter();
    const { isGstMode } = useTaxMode();
    const { suppliers, loading, error, addSupplier, addBulkSuppliers, updateSupplier, deleteSupplier, deleteBulkSuppliers, refreshSuppliers } = useSuppliers();
    const [search, setSearch] = useState('');
    const [showModal, setShowModal] = useState(false);
    const [editingSupplierId, setEditingSupplierId] = useState<string | null>(null);
    const [showImportMenu, setShowImportMenu] = useState(false);
    const [showExportMenu, setShowExportMenu] = useState(false);
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [isImporting, setIsImporting] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(25);
    const importExportMenuRef = useRef<HTMLDivElement>(null);

    // Form State
    const getInitialFormData = () => ({
        name: '', phone: '', email: '', address: '', gstin: '',
        pan: '', stateCode: '', stateName: '', contactPerson: '',
        bankName: '', accountNumber: '', ifscCode: '', paymentDays: '0',
        isActive: true
    });
    const [formData, setFormData] = useState(getInitialFormData());

    const handleBulkDelete = async () => {
        if (selectedIds.length === 0) return;
        const confirmed = await appConfirm(
            `Are you sure you want to delete ${selectedIds.length} suppliers?`,
            {
                title: 'Delete Suppliers',
                confirmLabel: 'Delete',
                intent: 'danger',
            },
        );
        if (!confirmed) return;
        await deleteBulkSuppliers(selectedIds);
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
        const selectedSuppliers = suppliers.filter(s => selectedIds.includes(s.id));
        handleExport(selectedSuppliers);
    };

    const handleExport = (dataset = suppliers) => {
        const headers = ["Name", "Phone", "Email", "Address", "GSTIN", "Payment Terms (Days)"];
        const escapeCsv = (str: string) => {
            if (!str) return '';
            const val = String(str);
            if (val.includes(',') || val.includes('"') || val.includes('\n')) {
                return `"${val.replace(/"/g, '""')}"`;
            }
            return val;
        };

        const rows = dataset.map(s => [
            escapeCsv(s.name),
            escapeCsv(s.phone || ''),
            escapeCsv(s.email || ''),
            escapeCsv(s.address || ''),
            escapeCsv(s.gstin || ''),
            s.paymentDays ?? 0
        ]);

        const csvContent = "data:text/csv;charset=utf-8,"
            + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");

        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", dataset.length === suppliers.length ? "suppliers.csv" : "selected_suppliers.csv");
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
                ${suppliers.map(s => `
                <TALLYMESSAGE xmlns:UDF="TallyUDF">
                    <LEDGER NAME="${s.name}" ACTION="Create">
                        <NAME>${s.name}</NAME>
                        <PARENT>Sundry Creditors</PARENT>
                        <OPENINGBALANCE>0</OPENINGBALANCE>
                        <ISBILLWISEON>Yes</ISBILLWISEON>
                        <PARTYGSTIN>${s.gstin || ''}</PARTYGSTIN>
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
        a.download = `suppliers_tally_${new Date().toISOString().split('T')[0]}.xml`;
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
                    const parsedSuppliers: any[] = [];

                    for (let i = 0; i < ledgers.length; i++) {
                        const ledger = ledgers[i];
                        const name = ledger.getAttribute('NAME') || ledger.getElementsByTagName('NAME')[0]?.textContent || '';
                        const parent = ledger.getElementsByTagName('PARENT')[0]?.textContent || '';
                        const gstin = ledger.getElementsByTagName('PARTYGSTIN')[0]?.textContent || '';

                        if (parent.toLowerCase().includes('creditor') || !parent) {
                            if (name) {
                                parsedSuppliers.push({
                                    name,
                                    gstin,
                                    phone: '',
                                    email: '',
                                    address: '',
                                    isActive: true
                                });
                            }
                        }
                    }

                    if (parsedSuppliers.length > 0) {
                        await addBulkSuppliers(parsedSuppliers);
                        alert(`Successfully imported ${parsedSuppliers.length} suppliers from Tally XML`);
                    } else {
                        alert('No valid Sundry Creditors found in XML file.');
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

                    const parsedSuppliers = json.map((row: any) => ({
                        name: String(row['Supplier Name'] || row['Name'] || row['name'] || '').trim(),
                        phone: String(row['Phone'] || row['phone'] || row['Mobile'] || '').trim(),
                        email: String(row['Email'] || row['email'] || '').trim(),
                        address: String(row['Address'] || row['address'] || '').trim(),
                        gstin: String(row['GSTIN'] || row['gstin'] || '').trim(),
                        pan: String(row['PAN'] || row['pan'] || '').trim(),
                        paymentDays: Number(row['Due Days'] || row['paymentDays'] || 0) || 0,
                        isActive: true
                    })).filter(s => s.name);

                    if (parsedSuppliers.length > 0) {
                        await addBulkSuppliers(parsedSuppliers);
                        alert(`Successfully imported ${parsedSuppliers.length} suppliers.`);
                    } else {
                        alert('No valid supplier records found. Please check file format.');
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
        setEditingSupplierId(null);
        setFormData(getInitialFormData());
        setShowModal(true);
    };

    const openEditModal = (supplier: any) => {
        setEditingSupplierId(supplier.id);
        setFormData({
            name: supplier.name || '',
            phone: supplier.phone || '',
            email: supplier.email || '',
            address: supplier.address || '',
            gstin: supplier.gstin || '',
            pan: supplier.pan || '',
            stateCode: supplier.stateCode || '',
            stateName: supplier.stateName || '',
            contactPerson: supplier.contactPerson || '',
            bankName: supplier.bankName || '',
            accountNumber: supplier.accountNumber || '',
            ifscCode: supplier.ifscCode || '',
            paymentDays: String(supplier.paymentDays ?? 0),
            isActive: supplier.isActive ?? true
        });
        setShowModal(true);
    };

    const resetModal = () => {
        setShowModal(false);
        setEditingSupplierId(null);
        setFormData(getInitialFormData());
    };

    const handleSave = async () => {
        const { name, phone, gstin, pan, email, address, paymentDays, stateCode, stateName } = formData;

        if (!name.trim()) {
            alert("Supplier Name is mandatory.");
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
            phone: phone.trim() || null,
            email: email.trim() || null,
            address: address.trim() || null,
            gstin: isGstMode && gstin ? gstin.trim().toUpperCase() : null,
            pan: pan.trim().toUpperCase() || null,
            stateCode: isGstMode && stateCode ? stateCode.trim() : null,
            stateName: isGstMode && stateName ? stateName.trim() : null,
            paymentDays: Number(paymentDays) || 0,
            isActive: formData.isActive,
            contactPerson: formData.contactPerson.trim() || null,
            bankName: formData.bankName.trim() || null,
            accountNumber: formData.accountNumber.trim() || null,
            ifscCode: formData.ifscCode.trim().toUpperCase() || null,
        };

        if (editingSupplierId) {
            await updateSupplier(editingSupplierId, payload);
        } else {
            await addSupplier(payload);
        }

        resetModal();
    };

    const activeCount = suppliers.filter(s => s.isActive !== false).length;
    const avgDays = suppliers.length > 0 ? Math.round(suppliers.reduce((sum, s) => sum + (Number(s.paymentDays) || 0), 0) / suppliers.length) : 0;

    const filtered = suppliers.filter(s => {
        const baseMatch =
            s.name.toLowerCase().includes(search.toLowerCase()) ||
            (s.phone || '').includes(search) ||
            (s.email || '').toLowerCase().includes(search.toLowerCase());
        if (baseMatch) return true;
        if (!isGstMode) return false;
        return (s.gstin || '').toLowerCase().includes(search.toLowerCase());
    });

    const totalPages = Math.ceil(filtered.length / pageSize);
    const startIndex = (currentPage - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    const paginatedSuppliers = filtered.slice(startIndex, endIndex);

    useEffect(() => {
        setCurrentPage(1);
    }, [search]);

    if (error && !loading && suppliers.length === 0) {
        return (
            <div className="flex items-center justify-center h-full p-12">
                <ErrorState onRetry={() => { void refreshSuppliers(); }} />
            </div>
        );
    }

    if (loading && suppliers.length === 0) {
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
                    <span className="text-[12px] font-medium text-gray-500">Total Suppliers</span>
                    <span className="text-[20px] font-semibold text-gray-900 font-sans tabular-nums">
                        {suppliers.length}
                    </span>
                    <span className="text-[11px] text-gray-400">{activeCount} active vendor profiles</span>
                </div>
                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[12px] font-medium text-gray-500">Active Vendors</span>
                    <span className="text-[20px] font-semibold text-emerald-600 font-sans tabular-nums">
                        {activeCount}
                    </span>
                    <span className="text-[11px] text-gray-400">Operational supply channels</span>
                </div>
                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[12px] font-medium text-gray-500">Average Credit Terms</span>
                    <span className="text-[20px] font-semibold text-blue-700 font-sans tabular-nums">
                        {avgDays} Days
                    </span>
                    <span className="text-[11px] text-gray-400">Mean vendor payment window</span>
                </div>
                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[12px] font-medium text-gray-500">GST Registered</span>
                    <span className="text-[20px] font-semibold text-purple-700 font-sans tabular-nums">
                        {suppliers.filter(s => s.gstin).length}
                    </span>
                    <span className="text-[11px] text-gray-400">Compliant B2B vendors</span>
                </div>
            </div>

            {/* 2. Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white p-3 shadow-sm">
                <div className="relative flex-1 min-w-[240px] max-w-md">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
                    <input
                        type="text"
                        placeholder="Search by vendor name, phone, email, or GSTIN..."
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
                        Add Supplier
                    </Button>
                </div>
            </div>

            {/* 3. High-Density ERP Table */}
            <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
                {filtered.length === 0 ? (
                    <div className="p-8">
                        <EmptyState
                            title={search ? "No suppliers found" : "No suppliers registered"}
                            message={search ? `No vendor profiles matching "${search}".` : "Add your material suppliers and vendors to record purchases and bills."}
                            action={!search ? <Button variant="primary" onClick={openAddModal}>+ Add First Supplier</Button> : undefined}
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
                                            checked={paginatedSuppliers.length > 0 && selectedIds.length === paginatedSuppliers.length}
                                            onChange={(e) => {
                                                if (e.target.checked) setSelectedIds(paginatedSuppliers.map(s => s.id));
                                                else setSelectedIds([]);
                                            }}
                                            className="w-3.5 h-3.5 accent-blue-600 rounded cursor-pointer"
                                        />
                                    </th>
                                    <th className="px-3 py-2.5">Supplier / Business</th>
                                    <th className="px-3 py-2.5">Phone &amp; Email</th>
                                    <th className="px-3 py-2.5">Address</th>
                                    <th className="px-3 py-2.5">Payment Terms</th>
                                    <th className="px-3 py-2.5 text-center">Status</th>
                                    <th className="px-3 py-2.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 text-[12px] text-gray-700">
                                {paginatedSuppliers.map((row) => {
                                    const isSelected = selectedIds.includes(row.id);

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
                                                    {row.gstin || 'UNREGISTERED VENDOR'}
                                                </div>
                                            </td>
                                            <td className="px-3 py-2 text-[11px] text-gray-600">
                                                <div>{row.phone || '-'}</div>
                                                {row.email && <div className="text-gray-400 text-[10px] truncate max-w-[150px]">{row.email}</div>}
                                            </td>
                                            <td className="px-3 py-2 text-[11px] text-gray-500 max-w-[200px] truncate" title={row.address || ''}>
                                                {row.address || '-'}
                                            </td>
                                            <td className="px-3 py-2 text-[11px]">
                                                <span className="font-medium text-gray-800">NET {row.paymentDays ?? 0}d</span>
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
                                                        onClick={() => router.push(`/portal/purchases/ledger?supplierId=${row.id}`)}
                                                        className="p-1 hover:bg-gray-100 rounded text-gray-500 hover:text-blue-600 transition-colors"
                                                        title="View Vendor Ledger"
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
                                                            const confirmed = await appConfirm(`Delete supplier "${row.name}"?`, {
                                                                title: 'Delete Supplier',
                                                                confirmLabel: 'Delete',
                                                                intent: 'danger',
                                                            });
                                                            if (confirmed) {
                                                                await deleteSupplier(row.id);
                                                            }
                                                        }}
                                                        className="p-1 hover:bg-rose-50 rounded text-gray-400 hover:text-rose-600 transition-colors"
                                                        title="Delete Supplier"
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
                                Showing {startIndex + 1}-{Math.min(endIndex, filtered.length)} of {filtered.length} suppliers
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

            {/* 5. Supplier Add/Edit Modal */}
            {showModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 animate-fade-in">
                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden border border-gray-200 flex flex-col max-h-[90vh]">
                        <div className="px-5 py-3.5 border-b border-gray-200 flex justify-between items-center bg-gray-50/50">
                            <div>
                                <h3 className="font-semibold text-[14px] text-gray-900">
                                    {editingSupplierId ? 'Edit Supplier Profile' : 'Add New Supplier'}
                                </h3>
                                <p className="text-[11px] text-gray-500">Configure address, GSTIN, and payment terms.</p>
                            </div>
                            <button onClick={resetModal} className="text-gray-400 hover:text-gray-600">
                                <X size={18} />
                            </button>
                        </div>

                        <div className="p-5 space-y-4 text-[12px] overflow-y-auto">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-medium text-gray-500 mb-1">Supplier Entity Name *</label>
                                    <input
                                        autoFocus
                                        className="w-full px-3 h-8 text-[12px] border border-gray-200 rounded-md bg-white text-gray-900 outline-none focus:border-blue-500"
                                        value={formData.name}
                                        onChange={e => setFormData({ ...formData, name: e.target.value })}
                                        placeholder="Vendor Company Name"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-medium text-gray-500 mb-1">Contact Person</label>
                                    <input
                                        className="w-full px-3 h-8 text-[12px] border border-gray-200 rounded-md bg-white text-gray-900 outline-none focus:border-blue-500"
                                        value={formData.contactPerson}
                                        onChange={e => setFormData({ ...formData, contactPerson: e.target.value })}
                                        placeholder="Representative Name"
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
                                        placeholder="vendor@company.com"
                                    />
                                </div>
                            </div>

                            {/* Tax & Terms */}
                            <div className="p-3 bg-gray-50/70 rounded-lg border border-gray-200 space-y-3">
                                <h4 className="font-semibold text-[12px] text-gray-800">GST &amp; Financial Terms</h4>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
                                        <label className="block text-[11px] font-medium text-gray-500 mb-1">Payment Days (NET)</label>
                                        <input
                                            type="number"
                                            className="w-full px-3 h-8 text-[12px] border border-gray-200 rounded-md bg-white text-gray-900 outline-none focus:border-blue-500"
                                            value={formData.paymentDays}
                                            onChange={e => setFormData({ ...formData, paymentDays: e.target.value })}
                                            placeholder="0"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Address */}
                            <div>
                                <label className="block text-[11px] font-medium text-gray-500 mb-1">Vendor Address</label>
                                <textarea
                                    rows={2}
                                    className="w-full p-2.5 text-[12px] border border-gray-200 rounded-md bg-white text-gray-900 outline-none focus:border-blue-500 resize-none"
                                    value={formData.address}
                                    onChange={e => setFormData({ ...formData, address: e.target.value })}
                                    placeholder="Warehouse / Office address..."
                                />
                            </div>
                        </div>

                        <div className="px-5 py-3 border-t border-gray-200 bg-gray-50/50 flex justify-end gap-2">
                            <Button variant="outline" size="sm" onClick={resetModal} className="h-8 text-[12px]">
                                Cancel
                            </Button>
                            <Button variant="fresh" size="sm" onClick={handleSave} className="h-8 !bg-blue-600 text-white hover:!bg-blue-700 text-[12px]" leftIcon={<CheckCircle size={13} />}>
                                {editingSupplierId ? 'Update Supplier' : 'Save Supplier'}
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
