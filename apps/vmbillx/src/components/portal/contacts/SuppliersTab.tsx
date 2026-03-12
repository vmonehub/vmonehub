'use client';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { useEffect, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { useSuppliers } from '@/context/SupplierContext';
import { GlassTable } from '@/components/ui/GlassTable';
import { EmptyState } from '@/components/system-states/EmptyState';
import { ErrorState } from '@/components/system-states/ErrorState';
import { Plus, Trash2, FileText, Search, Truck, Phone, Mail, MapPin, Download, Upload, Pencil } from 'lucide-react';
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
        const headers = ["Name", "Phone", "Email", "Address", "GSTIN"];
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
            escapeCsv(s.gstin || '')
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
        let xmlContent = `<ENVELOPE>\n <HEADER>\n  <TALLYREQUEST>Import Data</TALLYREQUEST>\n </HEADER>\n <BODY>\n  <IMPORTDATA>\n   <REQUESTDESC>\n    <REPORTNAME>All Masters</REPORTNAME>\n   </REQUESTDESC>\n   <REQUESTDATA>\n    <TALLYMESSAGE xmlns:UDF="TallyUDF">\n`;

        suppliers.forEach(s => {
            xmlContent += `     <LEDGER NAME="${s.name}" RESERVEDNAME="">
      <NAME>${s.name}</NAME>
      <PARENT>Sundry Creditors</PARENT>
      <MAILINGNAME>${s.name}</MAILINGNAME>
      <ADDRESS>${s.address || ''}</ADDRESS>
      <STATENAME></STATENAME>
      <PINCODE></PINCODE>
      <INCOMETAXNUMBER>${s.gstin || ''}</INCOMETAXNUMBER>
      <OPENINGBALANCE>0</OPENINGBALANCE>
     </LEDGER>\n`;
        });

        xmlContent += `    </TALLYMESSAGE>\n   </REQUESTDATA>\n  </IMPORTDATA>\n </BODY>\n</ENVELOPE>`;

        const blob = new Blob([xmlContent], { type: 'text/xml' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = "tally_supplier_masters.xml";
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
                const content = data as string;
                const parser = new DOMParser();
                const xmlDoc = parser.parseFromString(content, "text/xml");
                const ledgers = xmlDoc.getElementsByTagName("LEDGER");
                const batch: any[] = [];
                Array.from(ledgers).forEach(ledger => {
                    const name = ledger.getAttribute("NAME") || "Unknown";
                    const address = ledger.getElementsByTagName("ADDRESS")[0]?.textContent || "";
                    const gstin = ledger.getElementsByTagName("INCOMETAXNUMBER")[0]?.textContent || "";

                    batch.push({
                        name: name,
                        phone: "",
                        email: "",
                        address: address,
                        gstin: gstin
                    });
                });
                await Promise.resolve(addBulkSuppliers(batch));
                alert(`Imported ${ledgers.length} suppliers from Tally XML`);
                setIsImporting(false);
                return;
            } else if (isExcel) {
                const workbook = XLSX.read(data, { type: 'binary' });
                const firstSheetName = workbook.SheetNames[0];
                const worksheet = workbook.Sheets[firstSheetName];
                rows = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
            } else {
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

            const nameIdx = getColumnIndex(['name', 'supplier', 'vendor'], ['code', 'id', 'no', 'num']);
            const phoneIdx = getColumnIndex(['phone', 'mobile', 'contact'], ['person', 'name']);
            const emailIdx = getColumnIndex(['email', 'mail']);
            const addrIdx = getColumnIndex(['address', 'location']);
            const addr1Idx = getColumnIndex(['address line 1', 'billing address line 1']);
            const addr2Idx = getColumnIndex(['address line 2', 'billing address line 2']);
            const cityIdx = getColumnIndex(['city', 'billing city']);
            const stateIdx = getColumnIndex(['state', 'billing state']);
            const pincodeIdx = getColumnIndex(['pincode', 'pin', 'billing pincode']);
            const gstinIdx = getColumnIndex(['gstin', 'gst']);
            const panIdx = getColumnIndex(['pan']);
            const stateCodeIdx = getColumnIndex(['state code']);
            const stateNameIdx = getColumnIndex(['state name']);
            const contactPersonIdx = getColumnIndex(['contact person', 'person', 'contact name']);
            const bankNameIdx = getColumnIndex(['bank name']);
            const accountNumberIdx = getColumnIndex(['account number', 'acc no', 'account no']);
            const ifscCodeIdx = getColumnIndex(['ifsc', 'ifsc code']);
            const paymentDaysIdx = getColumnIndex(['payment terms', 'payment days', 'due days']);
            const isActiveIdx = getColumnIndex(['is active', 'active']);

            const startIdx = nameIdx === -1 ? 0 : 1;
            const batch: any[] = [];

            rows.slice(startIdx).forEach((row: any) => {
                const name = nameIdx !== -1 ? row[nameIdx] : row[0];
                const cleanName = name ? name.toString().trim() : '';
                if (cleanName) {
                    const address = (addrIdx !== -1 ? row[addrIdx] : '').toString();
                    const address1 = (addr1Idx !== -1 ? row[addr1Idx] : '').toString();
                    const address2 = (addr2Idx !== -1 ? row[addr2Idx] : '').toString();
                    const city = (cityIdx !== -1 ? row[cityIdx] : '').toString();
                    const state = (stateIdx !== -1 ? row[stateIdx] : '').toString();
                    const pincode = (pincodeIdx !== -1 ? row[pincodeIdx] : '').toString();

                    const fullAddress = [address, address1, address2, city, state, pincode]
                        .filter(Boolean)
                        .map(s => s.trim())
                        .join(', ');

                    batch.push({
                        name: cleanName,
                        phone: (phoneIdx !== -1 ? row[phoneIdx] : '').toString().trim(),
                        email: (emailIdx !== -1 ? row[emailIdx] : '').toString().toLowerCase().trim(),
                        address: fullAddress.trim(),
                        gstin: (gstinIdx !== -1 ? row[gstinIdx] : '').toString().toUpperCase().trim(),
                        pan: (panIdx !== -1 ? row[panIdx] : '').toString().toUpperCase().trim(),
                        stateCode: (stateCodeIdx !== -1 ? row[stateCodeIdx] : '').toString().trim(),
                        stateName: (stateNameIdx !== -1 ? row[stateNameIdx] : '').toString().trim(),
                        contactPerson: (contactPersonIdx !== -1 ? row[contactPersonIdx] : '').toString().trim(),
                        bankName: (bankNameIdx !== -1 ? row[bankNameIdx] : '').toString().trim(),
                        accountNumber: (accountNumberIdx !== -1 ? row[accountNumberIdx] : '').toString().trim(),
                        ifscCode: (ifscCodeIdx !== -1 ? row[ifscCodeIdx] : '').toString().toUpperCase().trim(),
                        paymentDays: paymentDaysIdx !== -1 ? parseInt(row[paymentDaysIdx]) || 0 : 0,
                        isActive: isActiveIdx !== -1 ? !['no', 'false', '0', 'inactive'].includes((row[isActiveIdx] || '').toString().trim().toLowerCase()) : true
                    });
                }
            });

            if (batch.length > 0) {
                await Promise.resolve(addBulkSuppliers(batch));
                alert(`Imported ${batch.length} suppliers.`);
            }
            setIsImporting(false);
        };

        reader.onerror = () => {
            setIsImporting(false);
        };

        if (isExcel) reader.readAsBinaryString(file);
        else reader.readAsText(file);
    };

    const parseCSV = (text: string) => {
        const rows = [];
        let currentRow = [];
        let currentField = '';
        let insideQuotes = false;
        for (let i = 0; i < text.length; i++) {
            const char = text[i];
            const nextChar = text[i + 1];
            if (char === '"') {
                if (insideQuotes && nextChar === '"') { currentField += '"'; i++; }
                else insideQuotes = !insideQuotes;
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
                if (char === '\r' && nextChar === '\n') i++;
            } else currentField += char;
        }
        if (currentField || currentRow.length > 0) {
            currentRow.push(currentField);
            rows.push(currentRow);
        }
        return rows;
    };

    const resetModal = () => {
        setShowModal(false);
        setEditingSupplierId(null);
        setFormData(getInitialFormData());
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
            paymentDays: supplier.paymentDays !== null && supplier.paymentDays !== undefined ? String(supplier.paymentDays) : '0',
            isActive: supplier.isActive !== false,
        });
        setShowModal(true);
    };

    const handleSave = async () => {
        const name = formData.name.trim();
        const phone = formData.phone.trim();
        const email = formData.email.trim();
        const gstin = formData.gstin.trim().toUpperCase();
        const pan = formData.pan.trim().toUpperCase();
        const paymentDays = formData.paymentDays.trim();

        if (!name) { alert("Supplier Name is required"); return; }
        if (!phone) { alert("Phone number is required"); return; }
        if (!/^\d{10}$/.test(phone)) {
            alert("Phone number must be exactly 10 digits");
            return;
        }
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            alert("Invalid Email Address");
            return;
        }
        const gstRegex = /^\d{2}[A-Z]{5}\d{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
        if (isGstMode) {
            if (!gstin) {
                alert("GSTIN is required");
                return;
            }
            if (!gstRegex.test(gstin)) {
                alert("Invalid GSTIN Format. Example: 22AAAAA0000A1Z5");
                return;
            }
        }
        const panRegex = /^[A-Z]{5}\d{4}[A-Z]{1}$/;
        if (pan && !panRegex.test(pan)) {
            alert("Invalid PAN format. Example: ABCDE1234F");
            return;
        }
        if (paymentDays && (!Number.isInteger(Number(paymentDays)) || Number(paymentDays) < 0)) {
            alert("Payment Days must be a non-negative whole number");
            return;
        }

        const payload = {
            name,
            phone: phone || null,
            email: email || null,
            address: formData.address.trim() || null,
            gstin: gstin || null,
            pan: pan || null,
            stateCode: formData.stateCode.trim() || null,
            stateName: formData.stateName.trim() || null,
            contactPerson: formData.contactPerson.trim() || null,
            bankName: formData.bankName.trim() || null,
            accountNumber: formData.accountNumber.trim() || null,
            ifscCode: formData.ifscCode.trim().toUpperCase() || null,
            paymentDays: paymentDays ? parseInt(paymentDays, 10) : 0,
            isActive: formData.isActive
        };

        if (editingSupplierId) {
            await updateSupplier(editingSupplierId, payload);
        } else {
            await addSupplier(payload);
        }
        resetModal();
    };

    const filtered = suppliers.filter(s =>
        s.name.toLowerCase().includes(search.toLowerCase()) ||
        (s.phone && s.phone.includes(search))
    );

    if (error && !loading && suppliers.length === 0) {
        return (
            <div className="flex items-center justify-center h-full">
                <ErrorState onRetry={() => { void refreshSuppliers(); }} />
            </div>
        );
    }

    if (loading && suppliers.length === 0) {
        return (
            <div className="flex items-center justify-center h-full p-20">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between mb-6 bg-[var(--card-bg)] p-3 rounded-xl border border-[var(--card-border)] gap-4">
                <div className="relative flex-1 sm:max-w-md">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" size={18} />
                    <input
                        type="text"
                        placeholder="Search suppliers..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full pl-12 pr-4 py-2 bg-[var(--bg-secondary)] border-none rounded-lg text-sm focus:ring-2 focus:ring-[var(--primary)] outline-none"
                    />
                </div>

                <div className="flex flex-wrap items-center gap-3 sm:ml-4 w-full sm:w-auto">
                    {selectedIds.length > 0 && (
                        <div className="flex items-center gap-3 animate-fade-in px-4 py-2 bg-blue-500/10 rounded-lg border border-blue-500/30">
                            <span className="text-sm font-bold text-blue-400">{selectedIds.length} selected</span>
                            <div className="h-4 w-px bg-blue-200 mx-1" />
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
                        Add Supplier
                    </Button>
                </div>
            </div>

            <div className="flex-1 overflow-hidden flex flex-col">
                <GlassCard className="flex-1 overflow-hidden flex flex-col border-[var(--card-border)] shadow-sm">
                    <div className="flex-1 overflow-auto flex flex-col">
                        {filtered.length === 0 ? (
                            <div className="flex-1 flex items-center justify-center p-10">
                                <EmptyState
                                    title={search ? "No Suppliers Found" : "No Records Found"}
                                    message={search ? `No results for "${search}".` : "There are no entries to display."}
                                    action={!search && (
                                        <Button variant="cosmos" onClick={openAddModal} leftIcon={<Plus size={16} />}>
                                            Add First Supplier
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
                                                    if (e.target.checked) setSelectedIds(filtered.map(s => s.id));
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
                                        header: 'Supplier Details',
                                        render: (row) => (
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600">
                                                    <Truck size={20} />
                                                </div>
                                                <div>
                                                    <div className="font-bold text-[var(--text-primary)]">{row.name}</div>
                                                    <div className="text-xs text-[var(--text-secondary)]">{row.gstin || 'Unregistered'}</div>
                                                </div>
                                            </div>
                                        )
                                    },
                                    {
                                        header: 'Contact',
                                        render: (row) => (
                                            <div className="space-y-1">
                                                {row.phone && <div className="text-xs flex items-center gap-1.5"><Phone size={12} /> {row.phone}</div>}
                                                {row.email && <div className="text-xs flex items-center gap-1.5"><Mail size={12} /> {row.email}</div>}
                                            </div>
                                        )
                                    },
                                    {
                                        header: 'Address',
                                        render: (row) => (
                                            <div className="text-xs text-[var(--text-secondary)] max-w-xs truncate flex items-center gap-1.5">
                                                <MapPin size={12} /> {row.address || 'N/A'}
                                            </div>
                                        ),
                                        className: "hidden lg:table-cell"
                                    },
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
                                    {
                                        header: 'Actions',
                                        render: (row) => (
                                            <div className="flex items-center gap-2">
                                                <button
                                                    onClick={() => router.push(`/portal/purchases/ledger?supplierId=${row.id}`)}
                                                    className="p-1.5 hover:bg-[var(--bg-secondary)] rounded text-blue-500"
                                                    title="View Ledger"
                                                >
                                                    <FileText size={16} />
                                                </button>
                                                <button onClick={() => openEditModal(row)} className="p-1.5 hover:bg-[var(--bg-secondary)] rounded text-amber-600" title="Edit Supplier">
                                                    <Pencil size={16} />
                                                </button>
                                                <button
                                                    onClick={async () => {
                                                        const confirmed = await appConfirm('Delete supplier?', {
                                                            title: 'Delete Supplier',
                                                            confirmLabel: 'Delete',
                                                            intent: 'danger',
                                                        });
                                                        if (confirmed) {
                                                            await deleteSupplier(row.id);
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

            {showModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-fade-in">
                    <div className="bg-[var(--card-bg)] rounded-xl shadow-2xl w-full max-w-lg overflow-hidden text-[var(--text-primary)] border border-[var(--card-border)]">
                        <div className="px-6 py-4 border-b border-[var(--card-border)] flex justify-between items-center bg-[var(--bg-secondary)]">
                            <h2 className="font-bold text-lg text-[var(--text-primary)]">{editingSupplierId ? 'Edit Supplier' : 'Add New Supplier'}</h2>
                            <button onClick={resetModal} className="text-[var(--text-muted)] hover:text-red-500">✕</button>
                        </div>
                        <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
                            <div>
                                <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">Supplier Name *</label>
                                <input
                                    autoFocus
                                    className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 outline-none focus:border-indigo-500 text-[var(--text-primary)]"
                                    value={formData.name}
                                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">Phone *</label>
                                    <input
                                        className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 outline-none focus:border-indigo-500 text-[var(--text-primary)]"
                                        value={formData.phone}
                                        maxLength={10}
                                        onChange={e => setFormData({ ...formData, phone: e.target.value.replace(/[^0-9]/g, '').slice(0, 10) })}
                                        placeholder="10-digit number"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">Email</label>
                                    <input
                                        className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 outline-none focus:border-indigo-500 text-[var(--text-primary)]"
                                        value={formData.email}
                                        onChange={e => setFormData({ ...formData, email: e.target.value })}
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">Address</label>
                                <textarea
                                    className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 outline-none focus:border-indigo-500 h-16 text-[var(--text-primary)]"
                                    value={formData.address}
                                    onChange={e => setFormData({ ...formData, address: e.target.value })}
                                />
                            </div>
                            {isGstMode && (
                                <div>
                                    <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">GSTIN *</label>
                                    <input
                                        className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 outline-none focus:border-indigo-500 uppercase text-[var(--text-primary)]"
                                        value={formData.gstin}
                                        onChange={e => setFormData({ ...formData, gstin: e.target.value.toUpperCase().slice(0, 15) })}
                                    />
                                </div>
                            )}
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">PAN <span className="text-[var(--text-muted)] font-normal normal-case">(Optional)</span></label>
                                    <input
                                        className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 outline-none focus:border-indigo-500 uppercase text-[var(--text-primary)]"
                                        value={formData.pan}
                                        placeholder="ABCDE1234F"
                                        maxLength={10}
                                        onChange={e => setFormData({ ...formData, pan: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10) })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">Payment Days</label>
                                    <input
                                        type="number"
                                        className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 outline-none focus:border-indigo-500 text-[var(--text-primary)]"
                                        value={formData.paymentDays}
                                        onChange={e => setFormData({ ...formData, paymentDays: e.target.value })}
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">State Code</label>
                                    <input
                                        className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 outline-none focus:border-indigo-500 text-[var(--text-primary)]"
                                        value={formData.stateCode}
                                        onChange={e => setFormData({ ...formData, stateCode: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">State Name</label>
                                    <input
                                        className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 outline-none focus:border-indigo-500 text-[var(--text-primary)]"
                                        value={formData.stateName}
                                        onChange={e => setFormData({ ...formData, stateName: e.target.value })}
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">Contact Person</label>
                                    <input
                                        className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 outline-none focus:border-indigo-500 text-[var(--text-primary)]"
                                        value={formData.contactPerson}
                                        onChange={e => setFormData({ ...formData, contactPerson: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">Bank Name</label>
                                    <input
                                        className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 outline-none focus:border-indigo-500 text-[var(--text-primary)]"
                                        value={formData.bankName}
                                        onChange={e => setFormData({ ...formData, bankName: e.target.value })}
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">Account Number</label>
                                    <input
                                        className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 outline-none focus:border-indigo-500 text-[var(--text-primary)]"
                                        value={formData.accountNumber}
                                        onChange={e => setFormData({ ...formData, accountNumber: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">IFSC Code</label>
                                    <input
                                        className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 outline-none focus:border-indigo-500 uppercase text-[var(--text-primary)]"
                                        value={formData.ifscCode}
                                        onChange={e => setFormData({ ...formData, ifscCode: e.target.value.toUpperCase() })}
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">Status</label>
                                <select
                                    className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 outline-none focus:border-indigo-500 text-[var(--text-primary)]"
                                    value={formData.isActive ? 'active' : 'inactive'}
                                    onChange={e => setFormData({ ...formData, isActive: e.target.value === 'active' })}
                                >
                                    <option value="active">Active</option>
                                    <option value="inactive">Inactive</option>
                                </select>
                            </div>
                        </div>
                        <div className="px-6 py-4 bg-[var(--bg-secondary)] border-t border-[var(--card-border)] flex justify-end gap-3">
                            <button onClick={resetModal} className="px-4 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] rounded">Cancel</button>
                            <Button variant="cosmos" onClick={handleSave}>{editingSupplierId ? 'Update Supplier' : 'Save Supplier'}</Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
