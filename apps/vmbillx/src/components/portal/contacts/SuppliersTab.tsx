'use client';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { useEffect, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { useSuppliers } from '@/context/SupplierContext';
import { GlassTable } from '@/components/ui/GlassTable';
import { EmptyState } from '@/components/system-states/EmptyState';
import { ErrorState } from '@/components/system-states/ErrorState';
import { Truck, Phone, Mail, MapPin, Download, Upload, Plus, Trash2, FileText, Search, Pencil, ChevronLeft, ChevronRight, ShieldCheck, Zap, Globe } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { appConfirm } from '@/lib/appDialog';
import { useTaxMode } from '@/hooks/useTaxMode';

const PREMIUM_INPUT_CLASS = "w-full h-[42px] px-3 bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl text-sm font-medium outline-none focus:ring-4 focus:ring-[var(--primary)]/10 focus:border-[var(--primary)] transition-all shadow-sm";
const LABEL_CLASS = "text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] block mb-1.5";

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
    const [pageSize, setPageSize] = useState(20);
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

    const totalPages = Math.ceil(filtered.length / pageSize);
    const startIndex = (currentPage - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    const paginatedSuppliers = filtered.slice(startIndex, endIndex);

    useEffect(() => {
        setCurrentPage(1);
    }, [search]);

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
            <div className="relative z-30 flex flex-col sm:flex-row items-stretch sm:items-center justify-between mb-8 bg-slate-100/50 p-4 rounded-[32px] border border-slate-100/50 shadow-inner gap-4 backdrop-blur-xl">
                <div className="relative flex-1 sm:max-w-md">
                    <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-muted" size={18} />
                    <input
                        type="text"
                        placeholder="Search supplier..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full h-[42px] pl-10 pr-3 bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl text-sm font-medium outline-none focus:ring-4 focus:ring-[var(--primary)]/10 focus:border-[var(--primary)] transition-all shadow-sm placeholder:text-slate-400"
                    />
                </div>

                <div className="flex flex-wrap items-center gap-3 sm:ml-4 w-full sm:w-auto">
                    {selectedIds.length > 0 && (
                        <div className="flex items-center gap-3 animate-fade-in px-5 py-2.5 bg-slate-900 rounded-2xl shadow-xl shadow-slate-900/10 border border-slate-800">
                            <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-white">{selectedIds.length} VECTORS</span>
                            <div className="h-4 w-px bg-slate-700 mx-1" />
                            <button onClick={handleBulkExport} className="p-2 hover:bg-slate-800 text-muted hover:text-white transition-all rounded-xl">
                                <Upload size={16} />
                            </button>
                            <button onClick={handleBulkDelete} className="p-2 hover:bg-rose-500 text-muted hover:text-white transition-all rounded-xl">
                                <Trash2 size={16} />
                            </button>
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
                                        className="h-11 bg-background border border-border rounded-2xl text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-slate-600 hover:border-slate-900 hover:text-foreground px-6"
                                        leftIcon={<Download size={16} />}
                                        disabled={isImporting}
                                    >
                                        {isImporting ? 'IMPORTING...' : 'IMPORT'}
                                    </Button>
                                    {showImportMenu && (
                                        <div className="absolute top-full right-0 mt-3 w-48 bg-background rounded-[24px] shadow-2xl border border-slate-100 p-2 z-20">
                                            <label className={`block w-full text-left px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-slate-600 hover:bg-surface transition-all rounded-xl ${isImporting ? 'opacity-50 pointer-events-none' : 'cursor-pointer'}`}>
                                                Excel/CSV Cluster
                                                <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={handleFileUpload} disabled={isImporting} />
                                            </label>
                                            <label className={`block w-full text-left px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-slate-600 hover:bg-surface transition-all rounded-xl ${isImporting ? 'opacity-50 pointer-events-none' : 'cursor-pointer'}`}>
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
                                    className="h-11 bg-background border border-border rounded-2xl text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-slate-600 hover:border-slate-900 hover:text-foreground px-6"
                                    leftIcon={<Upload size={16} />}
                                >
                                    EXPORT
                                </Button>
                                {showExportMenu && (
                                    <div className="absolute top-full right-0 mt-3 w-48 bg-background rounded-[24px] shadow-2xl border border-slate-100 p-2 z-20">
                                        <button onClick={() => handleExport()} className="block w-full text-left px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-slate-600 hover:bg-surface transition-all rounded-xl">
                                            XLSX/CSV Export
                                        </button>
                                        <button onClick={handleExportTally} className="block w-full text-left px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-slate-600 hover:bg-surface transition-all rounded-xl">
                                            Tally XML Sync
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    <Button onClick={openAddModal} className="h-11 bg-slate-900 text-white rounded-2xl text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] px-8 shadow-xl shadow-slate-900/10 hover:shadow-2xl hover:shadow-slate-900/20 transition-all" leftIcon={<Plus size={16} />}>
                        CREATE IDENTITY
                    </Button>
                </div>
            </div>

            <div className="flex-1 overflow-hidden flex flex-col">
                <GlassCard className="flex-1 overflow-hidden flex flex-col border-slate-100 shadow-black/5 rounded-[32px] bg-background/40 backdrop-blur-md">
                    <div className="flex-1 overflow-auto flex flex-col scroll-wrapper">
                        {loading && suppliers.length === 0 ? (
                            <div className="flex-1 flex flex-col items-center justify-center p-20 space-y-4">
                                <div className="w-16 h-1 bg-slate-100 rounded-full overflow-hidden">
                                    <div className="w-1/3 h-full bg-slate-900 animate-[loading_1.5s_infinite_ease-in-out]"></div>
                                </div>
                                <span className="text-[11px] font-black uppercase tracking-[0.3em] text-muted">Loading contacts...</span>
                            </div>
                        ) : filtered.length === 0 ? (
                            <div className="flex-1 flex items-center justify-center p-10">
                                <EmptyState
                                    title={search ? "Vector Not Found" : "Repository Empty"}
                                    message={search ? `No identification signals for "${search}".` : "No supply vectors established in this sector."}
                                    action={!search && (
                                        <Button onClick={openAddModal} className="h-11 bg-slate-900 text-white rounded-2xl text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] px-8" leftIcon={<Plus size={16} />}>
                                            First Establishment
                                        </Button>
                                    )}
                                />
                            </div>
                        ) : (
                            <GlassTable
                                data={paginatedSuppliers}
                                columns={[
                                    {
                                        header: (
                                            <input
                                                type="checkbox"
                                                checked={paginatedSuppliers.length > 0 && selectedIds.length === paginatedSuppliers.length}
                                                onChange={(e) => {
                                                    if (e.target.checked) setSelectedIds(paginatedSuppliers.map(s => s.id));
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
                                        header: <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Supply Entity / Hub</span>,
                                        render: (row) => (
                                            <div className="flex items-center gap-4">
                                                <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-foreground shrink-0 border border-border">
                                                    <Truck size={18} />
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="font-black text-foreground text-sm uppercase tracking-tight truncate">{row.name}</div>
                                                    <div className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-[0.12em] mt-0.5 truncate">
                                                        {row.gstin || 'UNREGISTERED AGENT'}
                                                    </div>
                                                </div>
                                            </div>
                                        )
                                    },
                                    {
                                        header: <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Communication Vector</span>,
                                        render: (row) => (
                                            <div className="space-y-1">
                                                <div className="text-xs font-bold text-foreground uppercase tracking-widest">{row.phone || 'N/A'}</div>
                                                <div className="text-[11px] text-[var(--text-muted)]">{row.email || ''}</div>
                                            </div>
                                        )
                                    },
                                    {
                                        header: <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Base Address</span>,
                                        render: (row) => (
                                            <div className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-[0.12em] max-w-xs truncate">
                                                {row.address || 'UNDEFINED'}
                                            </div>
                                        ),
                                        className: "hidden lg:table-cell"
                                    },
                                    {
                                        header: <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Settlement Days</span>,
                                        render: (row) => (
                                            <div className="text-xs font-black text-foreground uppercase tracking-widest">
                                                NET {row.paymentDays ?? 0} DAYS
                                            </div>
                                        ),
                                        className: "hidden md:table-cell"
                                    },
                                    {
                                        header: <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Operations</span>,
                                        render: (row) => (
                                            <div className="flex items-center gap-2">
                                                <button
                                                    onClick={() => router.push(`/portal/purchases/ledger?supplierId=${row.id}`)}
                                                    className="p-2 hover:bg-surface rounded-xl text-muted hover:text-foreground transition-all"
                                                    title="View Ledger"
                                                >
                                                    <FileText size={16} />
                                                </button>
                                                <button onClick={() => openEditModal(row)} className="p-2 hover:bg-surface rounded-xl text-muted hover:text-foreground transition-all" title="Edit Supplier">
                                                    <Pencil size={16} />
                                                </button>
                                                <button
                                                    onClick={async () => {
                                                        const confirmed = await appConfirm('Purge supplier identity?', {
                                                            title: 'Confirm Purge',
                                                            confirmLabel: 'Discard',
                                                            intent: 'danger',
                                                        });
                                                        if (confirmed) {
                                                            await deleteSupplier(row.id);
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
                <div className="flex items-center justify-between p-4 bg-slate-100/50 border border-slate-100 rounded-[24px] mt-4 shadow-inner backdrop-blur-md">
                    <div className="flex items-center gap-4">
                        <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-muted">
                             IDENTIFIED {startIndex + 1}-{Math.min(endIndex, filtered.length)} of {filtered.length} VECTORS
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

            {showModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 backdrop-blur-md p-4 animate-fade-in">
                    <div className="bg-background rounded-[32px] shadow-2xl w-full max-w-2xl overflow-hidden border border-border">
                        <div className="px-8 py-6 border-b border-slate-50 flex justify-between items-center bg-surface/50">
                            <div>
                                <h2 className="font-black text-lg uppercase tracking-tight text-foreground">{editingSupplierId ? 'Modify Supplier Identity' : 'New Supplier Identity'}</h2>
                                <p className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-[0.12em] mt-0.5">Configure global terminal protocol</p>
                            </div>
                            <button onClick={resetModal} className="w-10 h-10 rounded-full hover:bg-rose-50 hover:text-rose-600 text-muted transition-all flex items-center justify-center">✕</button>
                        </div>
                        <div className="p-8 space-y-8 max-h-[75vh] overflow-y-auto scroll-wrapper">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <label className={LABEL_CLASS}>Supplier Entity Name *</label>
                                    <input
                                        autoFocus
                                        className={PREMIUM_INPUT_CLASS}
                                        value={formData.name}
                                        onChange={e => setFormData({ ...formData, name: e.target.value })}
                                        placeholder="Legal Resource Name"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className={LABEL_CLASS}>Transmission Phone *</label>
                                    <input
                                        className={PREMIUM_INPUT_CLASS}
                                        value={formData.phone}
                                        maxLength={10}
                                        onChange={e => setFormData({ ...formData, phone: e.target.value.replace(/[^0-9]/g, '').slice(0, 10) })}
                                        placeholder="10-Digit Master"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <label className={LABEL_CLASS}>Communication Email</label>
                                    <input
                                        className={PREMIUM_INPUT_CLASS}
                                        value={formData.email}
                                        onChange={e => setFormData({ ...formData, email: e.target.value })}
                                        placeholder="ops@resource.com"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className={LABEL_CLASS}>Contact Authority</label>
                                    <input
                                        className={PREMIUM_INPUT_CLASS}
                                        value={formData.contactPerson}
                                        onChange={e => setFormData({ ...formData, contactPerson: e.target.value })}
                                        placeholder="Authorized Signatory"
                                    />
                                </div>
                            </div>

                            <div className="p-6 rounded-[24px] border border-border-hover/40 bg-slate-100/40 space-y-6 shadow-inner">
                                <h3 className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-foreground border-b border-border/60 pb-3 flex items-center gap-2">
                                    <Globe size={14} className="text-indigo-500" /> Geography & Logistics
                                </h3>
                                <div className="space-y-2">
                                    <label className={LABEL_CLASS}>Base Laboratory / Office Address</label>
                                    <textarea
                                        className={`${PREMIUM_INPUT_CLASS} h-24 py-4 resize-none`}
                                        value={formData.address}
                                        onChange={e => setFormData({ ...formData, address: e.target.value })}
                                        placeholder="Full geographic coordinates"
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-6">
                                    <div className="space-y-2">
                                        <label className={LABEL_CLASS}>Jurisdiction State</label>
                                        <input
                                            className={PREMIUM_INPUT_CLASS}
                                            value={formData.stateName}
                                            onChange={e => setFormData({ ...formData, stateName: e.target.value })}
                                            placeholder="e.g. Maharashtra"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label className={LABEL_CLASS}>State Protocol Code</label>
                                        <input
                                            className={PREMIUM_INPUT_CLASS}
                                            value={formData.stateCode}
                                            onChange={e => setFormData({ ...formData, stateCode: e.target.value })}
                                            placeholder="e.g. 27"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="p-6 rounded-[24px] border border-border-hover/40 bg-slate-100/40 space-y-6 shadow-inner">
                                <h3 className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-foreground border-b border-border/60 pb-3 flex items-center gap-2">
                                    <ShieldCheck size={14} className="text-emerald-500" /> Fiscal Intelligence
                                </h3>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    {isGstMode && (
                                        <div className="space-y-2">
                                            <label className={LABEL_CLASS}>GSTIN Identification *</label>
                                            <input
                                                className={`${PREMIUM_INPUT_CLASS} font-mono uppercase`}
                                                value={formData.gstin}
                                                onChange={e => setFormData({ ...formData, gstin: e.target.value.toUpperCase().slice(0, 15) })}
                                                placeholder="15 ALPHANUMERIC"
                                            />
                                        </div>
                                    )}
                                    <div className="space-y-2">
                                        <label className={LABEL_CLASS}>PAN Identification</label>
                                        <input
                                            className={`${PREMIUM_INPUT_CLASS} font-mono uppercase`}
                                            value={formData.pan}
                                            maxLength={10}
                                            onChange={e => setFormData({ ...formData, pan: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10) })}
                                            placeholder="ABCDE1234F"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label className={LABEL_CLASS}>Settling Horizon (Days)</label>
                                        <input
                                            type="number"
                                            className={PREMIUM_INPUT_CLASS}
                                            value={formData.paymentDays}
                                            onChange={e => setFormData({ ...formData, paymentDays: e.target.value })}
                                            placeholder="0"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label className={LABEL_CLASS}>Operational Status</label>
                                        <select
                                            className={PREMIUM_INPUT_CLASS}
                                            value={formData.isActive ? 'active' : 'inactive'}
                                            onChange={e => setFormData({ ...formData, isActive: e.target.value === 'active' })}
                                        >
                                            <option value="active">PROTOCOL ACTIVE</option>
                                            <option value="inactive">PROTOCOL DISABLED</option>
                                        </select>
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
                                            placeholder="Standard Chartered / HDFC"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label className={LABEL_CLASS}>IFSC Identification</label>
                                        <input
                                            className={`${PREMIUM_INPUT_CLASS} font-mono uppercase`}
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
                                            placeholder="Institutional Account Ref"
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="p-8 border-t border-slate-50 flex items-center justify-end gap-3 bg-surface/30">
                            <button onClick={resetModal} className="px-8 h-11 rounded-xl text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] border border-slate-100 hover:bg-surface transition-all text-muted">
                                Discard
                            </button>
                            <Button onClick={handleSave} className="px-6 h-9 bg-[var(--primary)] text-white rounded-xl text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] hover:shadow-2xl hover:shadow-slate-900/20 transition-all">
                                {editingSupplierId ? 'Synchronize Identity' : 'Commit Identity'}
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
