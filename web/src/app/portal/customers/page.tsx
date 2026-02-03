'use client';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { useState } from 'react';
import * as XLSX from 'xlsx';
import { useCustomers } from '@/context/CustomerContext';
import CustomerLedgerModal from '@/components/portal/CustomerLedgerModal';

export default function CustomersPage() {
    const { customers, addCustomer, addBulkCustomers, deleteCustomer, deleteBulkCustomers } = useCustomers();
    const [search, setSearch] = useState('');
    const [showModal, setShowModal] = useState(false);
    const [showImportMenu, setShowImportMenu] = useState(false);
    const [showExportMenu, setShowExportMenu] = useState(false);
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [activeLedgerCustomer, setActiveLedgerCustomer] = useState<any>(null);

    // Form State
    const [formData, setFormData] = useState({
        name: '', phone: '', email: '', address: '', gstin: ''
    });

    const handleBulkDelete = async () => {
        if (selectedIds.length === 0) return;
        if (!confirm(`Are you sure you want to delete ${selectedIds.length} customers?`)) return;
        await deleteBulkCustomers(selectedIds);
        setSelectedIds([]);
    };

    const handleBulkExport = () => {
        if (selectedIds.length === 0) return;
        const selectedCustomers = customers.filter(c => selectedIds.includes(c.id));
        handleExport(selectedCustomers);
    };

    const handleExport = (dataset = customers) => {
        const headers = ["Name", "Phone", "Email", "Address", "GSTIN"];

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
            escapeCsv(c.name),
            escapeCsv(c.phone),
            escapeCsv(c.email || ''),
            escapeCsv(c.address || ''),
            escapeCsv(c.gstin || '')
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
      <ADDRESS>${c.address || ''}</ADDRESS>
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
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        const isExcel = file.name.endsWith('.xlsx') || file.name.endsWith('.xls');

        reader.onload = (evt) => {
            const data = evt.target?.result;
            let rows: any[] = [];

            if (file.name.endsWith('.xml')) {
                // Parse Tally XML for Ledgers
                const content = data as string;
                const parser = new DOMParser();
                const xmlDoc = parser.parseFromString(content, "text/xml");
                const ledgers = xmlDoc.getElementsByTagName("LEDGER");
                Array.from(ledgers).forEach(ledger => {
                    const name = ledger.getAttribute("NAME") || "Unknown";
                    const address = ledger.getElementsByTagName("ADDRESS")[0]?.textContent || "";
                    const gstin = ledger.getElementsByTagName("INCOMETAXNUMBER")[0]?.textContent || "";

                    addCustomer({
                        name: name,
                        phone: "",
                        email: "",
                        address,
                        gstin
                    });
                });
                alert(`Imported ${ledgers.length} customers from Tally XML`);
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

            const getColumnIndex = (possibleNames: string[]) => {
                return headers.findIndex((h: string | undefined) => possibleNames.some(p => h && h.includes(p)));
            };

            const nameIdx = getColumnIndex(['name', 'customer', 'client']);
            const phoneIdx = getColumnIndex(['phone', 'mobile', 'contact']);
            const emailIdx = getColumnIndex(['email', 'mail']);
            const addrIdx = getColumnIndex(['address', 'location', 'street']);
            const gstinIdx = getColumnIndex(['gstin', 'gst']);

            const isHeaderMissing = nameIdx === -1;
            const startIdx = isHeaderMissing ? 0 : 1;

            const customersToImport: any[] = [];
            let skipped = 0;

            rows.slice(startIdx).forEach((row: any) => {
                const name = nameIdx !== -1 ? row[nameIdx] : row[0];
                const phone = phoneIdx !== -1 ? row[phoneIdx] : (isHeaderMissing ? row[1] : '');
                const email = emailIdx !== -1 ? row[emailIdx] : (isHeaderMissing ? row[2] : '');
                const address = addrIdx !== -1 ? row[addrIdx] : (isHeaderMissing ? row[3] : '');
                const gstin = gstinIdx !== -1 ? row[gstinIdx] : (isHeaderMissing ? row[4] : '');

                const cleanName = name ? name.toString().trim() : '';
                if (cleanName) {
                    customersToImport.push({
                        name: cleanName,
                        phone: phone ? phone.toString() : "",
                        email: email ? email.toString() : "",
                        address: address ? address.toString() : "",
                        gstin: gstin ? gstin.toString() : ""
                    });
                } else if (row.some((cell: any) => cell)) {
                    skipped++;
                }
            });

            if (customersToImport.length > 0) {
                addBulkCustomers(customersToImport);
                alert(`Imported ${customersToImport.length} customers${skipped ? `. Skipped ${skipped} rows without names.` : ''}`);
            } else {
                alert("No valid customers found in file. Please ensure Name column is present.");
            }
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

    const handleSave = () => {
        const name = formData.name.trim();
        const phone = formData.phone.trim();
        const email = formData.email.trim();
        const gstin = formData.gstin.trim().toUpperCase();

        if (!name) {
            alert("Customer Name is required");
            return;
        }

        const address = formData.address.trim();
        if (!address) {
            alert("Billing Address is required");
            return;
        }

        // Phone Validation (must be 10 digits)
        if (phone && !/^\d{10}$/.test(phone)) {
            alert("Phone number must be exactly 10 digits");
            return;
        }

        // Email Validation
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            alert("Invalid Email Address");
            return;
        }

        // GST Validation (Regex for India GSTIN)
        // Format: 22AAAAA0000A1Z5
        const gstRegex = /^\d{2}[A-Z]{5}\d{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
        if (gstin && !gstRegex.test(gstin)) {
            alert("Invalid GSTIN Format. Example: 22AAAAA0000A1Z5");
            return;
        }

        // Capitalize Name
        const formattedName = name.replace(/^\w/, (c) => c.toUpperCase());

        addCustomer({
            name: boundaryName(formattedName), // Helper or just use formattedName
            phone,
            email,
            address: address,
            gstin
        });

        setShowModal(false);
        setFormData({ name: '', phone: '', email: '', address: '', gstin: '' });
    };

    const boundaryName = (n: string) => n; // Just a placeholder if needed, simply use formattedName

    const filtered = customers.filter(c => c.name.toLowerCase().includes(search.toLowerCase()) || c.phone.includes(search));

    return (
        <div className="flex flex-col h-[calc(100vh-100px)]">
            {/* ... Header ... */}

            {/* Skipping to Modal Content */}

            {showModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-fade-in">
                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden">
                        <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                            <h2 className="font-bold text-lg text-gray-800">Add New Customer</h2>
                            <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-red-500">✕</button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Customer Name *</label>
                                <input
                                    autoFocus
                                    className="w-full bg-gray-50 border border-gray-200 rounded px-3 py-2 outline-none focus:border-emerald-500"
                                    value={formData.name}
                                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                                    placeholder="e.g. Reliance Fresh"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Phone</label>
                                    <input
                                        className="w-full bg-gray-50 border border-gray-200 rounded px-3 py-2 outline-none focus:border-emerald-500"
                                        value={formData.phone}
                                        onChange={e => {
                                            const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                                            setFormData({ ...formData, phone: val });
                                        }}
                                        placeholder="10 Digits"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Email</label>
                                    <input
                                        className="w-full bg-gray-50 border border-gray-200 rounded px-3 py-2 outline-none focus:border-emerald-500"
                                        value={formData.email}
                                        onChange={e => setFormData({ ...formData, email: e.target.value })}
                                        placeholder="user@example.com"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Billing Address *</label>
                                <textarea
                                    className="w-full bg-gray-50 border border-gray-200 rounded px-3 py-2 outline-none focus:border-emerald-500 h-20"
                                    value={formData.address}
                                    onChange={e => setFormData({ ...formData, address: e.target.value })}
                                    placeholder="Full street address..."
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">GSTIN (Optional)</label>
                                <input
                                    className="w-full bg-gray-50 border border-gray-200 rounded px-3 py-2 outline-none focus:border-emerald-500 uppercase"
                                    value={formData.gstin}
                                    onChange={e => {
                                        const val = e.target.value.toUpperCase().slice(0, 15);
                                        setFormData({ ...formData, gstin: val });
                                    }}
                                    placeholder="33AAAAA0000A1Z5"
                                />
                            </div>
                        </div>
                        <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex justify-end gap-3">
                            <button onClick={() => setShowModal(false)} className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-200 rounded">Cancel</button>
                            <Button variant="primary" onClick={handleSave}>Save Customer</Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
