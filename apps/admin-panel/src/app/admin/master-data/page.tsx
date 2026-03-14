'use client';

import { useState, useEffect } from 'react';
import { appConfirm } from '@/lib/appDialog';

export default function MasterDataPage() {
    const [hsnFile, setHsnFile] = useState<File | null>(null);
    const [sacFile, setSacFile] = useState<File | null>(null);
    const [pincodeFile, setPincodeFile] = useState<File | null>(null);
    const [expenseMasterFile, setExpenseMasterFile] = useState<File | null>(null);

    const [loading, setLoading] = useState<'HSN' | 'SAC' | 'Pincode' | 'UQC' | 'GSTState' | 'ExpenseMaster' | null>(null);
    const [message, setMessage] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState<'HSN' | 'SAC' | 'Pincode' | 'UQC' | 'GSTState' | 'ExpenseMaster'>('HSN');
    const [entryMode, setEntryMode] = useState<'BULK' | 'MANUAL'>('BULK');
    const [uqcFile, setUqcFile] = useState<File | null>(null);
    const [gstStateFile, setGstStateFile] = useState<File | null>(null);

    // Data View State
    const [viewData, setViewData] = useState<any[]>([]);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editForm, setEditForm] = useState<any>({});
    const [dataLoading, setDataLoading] = useState(false);

    // Bulk Select State
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

    // Manual Entry States
    const [manualData, setManualData] = useState({
        code: '',
        description: '',
        gstRate: '',
        type: '' // For UQC if needed or internal logic
    });

    const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>, type: 'HSN' | 'SAC' | 'Pincode' | 'UQC' | 'GSTState' | 'ExpenseMaster') => {
        if (e.target.files && e.target.files[0]) {
            const file = e.target.files[0];
            if (type === 'HSN') setHsnFile(file);
            else if (type === 'SAC') setSacFile(file);
            else if (type === 'Pincode') setPincodeFile(file);
            else if (type === 'UQC') setUqcFile(file);
            else if (type === 'GSTState') setGstStateFile(file);
            else if (type === 'ExpenseMaster') setExpenseMasterFile(file);
        }
    };

    const handleUpload = async (type: 'HSN' | 'SAC' | 'Pincode' | 'UQC' | 'GSTState' | 'ExpenseMaster') => {
        let file: File | null = null;
        if (type === 'HSN') file = hsnFile;
        else if (type === 'SAC') file = sacFile;
        else if (type === 'Pincode') file = pincodeFile;
        else if (type === 'UQC') file = uqcFile;
        else if (type === 'GSTState') file = gstStateFile;
        else if (type === 'ExpenseMaster') file = expenseMasterFile;

        if (!file) return;

        setLoading(type);
        setMessage(null);

        const formData = new FormData();
        formData.append('file', file);

        try {
            const token = localStorage.getItem('token');
            // Fix endpoint for GSTState
            const endpoint = type === 'GSTState'
                ? 'gst-states'
                : type === 'ExpenseMaster'
                    ? 'expense-master'
                    : type.toLowerCase();
            const res = await fetch(`${API_URL}/master/${endpoint}/import`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`
                },
                body: formData
            });

            if (res.ok) {
                const data = await res.json();
                setMessage(`${type} Import Successful: ${data.message || 'Data updated'}`);
                if (type === 'HSN') setHsnFile(null);
                else if (type === 'SAC') setSacFile(null);
                else if (type === 'Pincode') setPincodeFile(null);
                else if (type === 'UQC') setUqcFile(null);
                else if (type === 'GSTState') setGstStateFile(null);
                else if (type === 'ExpenseMaster') setExpenseMasterFile(null);
                // Refresh data if view is active
                if (activeTab === type) {
                    fetchData(type);
                }
            } else {
                let errorMsg = 'Upload failed';
                try {
                    const err = await res.json();
                    errorMsg = err.message || errorMsg;
                } catch {
                    errorMsg = res.statusText || `Server Error (${res.status})`;
                }

                if (res.status === 413) errorMsg = 'File is too large (Payload Too Large)';

                setMessage(`Error: ${errorMsg}`);
            }
        } catch (error) {
            console.error(error);
            setMessage('Network error occurred');
        } finally {
            setLoading(null);
        }
    };

    const fetchData = async (type: string) => {
        setDataLoading(true);
        // Map tab name to endpoint
        let endpoint = type.toLowerCase();
        if (type === 'GSTState') endpoint = 'gst-states';
        if (type === 'ExpenseMaster') endpoint = 'expense-master';

        try {
            const token = localStorage.getItem('token');
            const res = await fetch(`${API_URL}/master/${endpoint}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setViewData(Array.isArray(data) ? data : []);
            } else {
                setViewData([]);
            }
        } catch (error) {
            console.error(error);
            setViewData([]);
        } finally {
            setDataLoading(false);
        }
    };

    // Initial Fetch when tab changes + clear selection
    useEffect(() => {
        fetchData(activeTab);
        setSelectedIds(new Set());
    }, [activeTab]);

    // Auto-dismiss message
    useEffect(() => {
        if (message) {
            const timer = setTimeout(() => {
                setMessage(null);
            }, 3000);
            return () => clearTimeout(timer);
        }
    }, [message]);

    const handleEditSave = async () => {
        if (!editingId) return;
        setLoading(activeTab as any);

        try {
            const token = localStorage.getItem('token');
            let endpoint = activeTab.toLowerCase();
            let id = editingId;
            let payload = { ...editForm };

            if (activeTab === 'GSTState') {
                endpoint = `gst-states/${editingId}`; // id is stateCode
                // payload: { stateName: ... }
            } else if (activeTab === 'UQC') {
                endpoint = `uqc/${encodeURIComponent(editingId)}`;
                payload = {
                    description: editForm?.description ?? '',
                    type: editForm?.type ?? '',
                };
            } else if (activeTab === 'ExpenseMaster') {
                endpoint = `expense-master/${encodeURIComponent(editingId)}`;
                payload = {
                    category: editForm?.category ?? '',
                    description: editForm?.description ?? '',
                };
            }
            // Add logic for other types if we enable editing for them later

            const res = await fetch(`${API_URL}/master/${endpoint}`, {
                method: activeTab === 'UQC' || activeTab === 'ExpenseMaster' ? 'PATCH' : 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                setMessage('Updated successfully');
                setEditingId(null);
                setEditForm({});
                fetchData(activeTab);
            } else {
                const err = await res.json().catch(() => ({}));
                setMessage(`Failed to update: ${err?.message || res.statusText || res.status}`);
            }
        } catch (e) {
            setMessage('Error updating');
        } finally {
            setLoading(null);
        }
    };

    const handleManualSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(activeTab as any);
        setMessage(null);

        // Validation for GST State Code
        if (activeTab === 'GSTState') {
            if (manualData.code.length !== 2) {
                setMessage('Error: GST State Code must be exactly 2 characters long.');
                setLoading(null);
                return;
            }
        }

        try {
            const token = localStorage.getItem('token');
            const payload = {
                // GST State uses stateCode/stateName, others use code/description
                ...(activeTab === 'GSTState' ? {
                    stateCode: manualData.code,
                    stateName: manualData.description
                } : activeTab === 'ExpenseMaster' ? {
                    category: manualData.code,
                    description: manualData.description
                } : {
                    code: manualData.code,
                    description: manualData.description
                }),
                gstRate: activeTab !== 'UQC' && activeTab !== 'Pincode' && activeTab !== 'GSTState' && activeTab !== 'ExpenseMaster'
                    ? parseFloat(manualData.gstRate)
                    : undefined,
            };

            let endpointType = activeTab.toLowerCase();
            if (activeTab === 'GSTState') endpointType = 'gst-states';
            if (activeTab === 'ExpenseMaster') endpointType = 'expense-master';

            const res = await fetch(`${API_URL}/master/${endpointType}`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                setMessage(`${activeTab} Created Successfully!`);
                setManualData({ code: '', description: '', gstRate: '', type: '' });
                fetchData(activeTab);
            } else {
                const err = await res.json();
                setMessage(`Error: ${err.message || 'Failed to create'}`);
            }
        } catch (error) {
            console.error(error);
            setMessage('Network error occurred');
        } finally {
            setLoading(null);
        }
    };

    const handleBulkDelete = async () => {
        if (selectedIds.size === 0) return;
        const confirmed = await appConfirm(
            `Are you sure you want to delete ${selectedIds.size} selected record${selectedIds.size > 1 ? 's' : ''}? This cannot be undone.`,
            { title: 'Confirm Bulk Delete', confirmLabel: 'Delete All', intent: 'danger' }
        );
        if (!confirmed) return;

        setLoading(activeTab as any);
        try {
            const token = localStorage.getItem('token');
            let endpoint = '';
            let body: Record<string, string[]> = {};
            const ids = Array.from(selectedIds);

            if (activeTab === 'HSN') {
                endpoint = 'hsn/bulk';
                body = { codes: ids };
            } else if (activeTab === 'SAC') {
                endpoint = 'sac/bulk';
                body = { codes: ids };
            } else if (activeTab === 'UQC') {
                endpoint = 'uqc/bulk';
                body = { codes: ids };
            } else if (activeTab === 'GSTState') {
                endpoint = 'gst-states/bulk';
                body = { codes: ids };
            } else if (activeTab === 'ExpenseMaster') {
                endpoint = 'expense-master/bulk';
                body = { ids };
            } else if (activeTab === 'Pincode') {
                endpoint = 'pincode/bulk';
                body = { pincodes: ids };
            }

            const res = await fetch(`${API_URL}/master/${endpoint}`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(body),
            });

            if (res.ok) {
                const data = await res.json();
                setMessage(`Deleted ${data.deleted ?? selectedIds.size} record(s) successfully.`);
                setSelectedIds(new Set());
                fetchData(activeTab);
            } else {
                const err = await res.json().catch(() => ({}));
                setMessage(`Bulk delete failed: ${err?.message || res.statusText}`);
            }
        } catch (e) {
            setMessage('Error during bulk delete');
        } finally {
            setLoading(null);
        }
    };

    const handleDelete = async (id: string) => {
        const label =
            activeTab === 'UQC'
                ? 'UQC entry'
                : activeTab === 'ExpenseMaster'
                    ? 'Expense Master entry'
                    : 'GST State';
        const confirmed = await appConfirm(`Are you sure you want to delete this ${label}?`, {
            title: 'Confirm Delete',
            confirmLabel: 'Delete',
            intent: 'danger',
        });
        if (!confirmed) return;
        setLoading(activeTab as any);

        try {
            const token = localStorage.getItem('token');
            const endpoint = activeTab === 'UQC'
                ? `uqc/${encodeURIComponent(id)}`
                : activeTab === 'ExpenseMaster'
                    ? `expense-master/${encodeURIComponent(id)}`
                    : `gst-states/${encodeURIComponent(id)}`;
            const res = await fetch(`${API_URL}/master/${endpoint}`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            if (res.ok) {
                setMessage('Deleted successfully');
                fetchData(activeTab);
            } else {
                const err = await res.json().catch(() => ({}));
                setMessage(`Failed to delete: ${err?.message || res.statusText || res.status}`);
            }
        } catch (error) {
            console.error(error);
            setMessage('Error deleting record');
        } finally {
            setLoading(null);
        }
    };

    return (
        <div className="space-y-6">
            <div className="rounded-2xl border p-5 md:p-6 admin-card-hover pt-14 pl-16 md:pt-6 md:pl-6" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--card-bg)' }}>
                <h1 className="text-responsive-2xl font-bold admin-section-title" style={{ color: 'var(--primary)' }}>Master Data Management</h1>
                <p className="text-responsive-sm admin-section-subtitle">Import and maintain HSN, SAC, UQC, GST states, expense master, and pincode masters.</p>
                <div className="mt-4 grid grid-cols-2 md:grid-cols-6 gap-3">
                    {['HSN', 'SAC', 'UQC', 'Pincode', 'GSTState', 'ExpenseMaster'].map((k) => (
                        <div key={k} className="rounded-xl border p-3" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--glass-bg)' }}>
                            <div className="text-xs uppercase" style={{ color: 'var(--text-muted)' }}>Module</div>
                            <div className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>{k}</div>
                        </div>
                    ))}
                </div>
            </div>

            {message && (
                <div className={`p-4 rounded-lg border ${message.startsWith('Error') ? 'bg-red-500/10 text-red-500 border-red-500/30' : 'bg-emerald-500/10 text-emerald-600 border-emerald-500/30'}`}>
                    {message}
                </div>
            )}

            <div className="flex gap-2 md:gap-4 border-b mb-6 overflow-x-auto scroll-wrapper" style={{ borderColor: 'var(--card-border)' }}>
                {['HSN', 'SAC', 'UQC', 'Pincode', 'GSTState', 'ExpenseMaster'].map((tab) => (
                    <button
                        key={tab}
                        onClick={() => setActiveTab(tab as any)}
                        className={`px-4 py-2 text-sm font-semibold transition-colors relative whitespace-nowrap ${activeTab === tab
                            ? 'text-emerald-600'
                            : 'hover:text-slate-700'
                            }`}
                        style={{ color: activeTab === tab ? undefined : 'var(--text-secondary)' }}
                    >
                        {tab}
                        {activeTab === tab && (
                            <div className="absolute bottom-0 left-0 w-full h-0.5 bg-emerald-500" />
                        )}
                    </button>
                ))}
            </div>

            {/* Mode Switcher (Bulk vs Manual) - Only for HSN, SAC, UQC, GSTState */}
            {activeTab !== 'Pincode' && (
                <div className="flex justify-center mb-6">
                    <div className="p-1 rounded-lg inline-flex border" style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--card-border)' }}>
                        <button
                            onClick={() => setEntryMode('BULK')}
                            className={`px-4 py-2 text-sm font-medium rounded-md transition-all ${entryMode === 'BULK'
                                ? 'shadow text-slate-900 bg-white'
                                : 'hover:text-slate-700'
                                }`}
                            style={entryMode === 'BULK' ? {} : { color: 'var(--text-secondary)' }}
                        >
                            Bulk Upload
                        </button>
                        <button
                            onClick={() => setEntryMode('MANUAL')}
                            className={`px-4 py-2 text-sm font-medium rounded-md transition-all ${entryMode === 'MANUAL'
                                ? 'shadow text-slate-900 bg-white'
                                : 'hover:text-slate-700'
                                }`}
                            style={entryMode === 'MANUAL' ? {} : { color: 'var(--text-secondary)' }}
                        >
                            Manual Entry
                        </button>
                    </div>
                </div>
            )}

            {/* Manual Entry Form */}
            {entryMode === 'MANUAL' && activeTab !== 'Pincode' && (
                <div className="max-w-xl mx-auto">
                    <form onSubmit={handleManualSubmit} className="space-y-4 p-6 rounded-xl border shadow-sm" style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}>
                        <div>
                            <label className="block text-sm font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                                {activeTab === 'ExpenseMaster' ? 'Category' : `${activeTab} Code`}
                            </label>
                            <input
                                type="text"
                                required
                                value={manualData.code}
                                onChange={e => setManualData({ ...manualData, code: e.target.value })}
                                className="w-full px-3 py-2 border rounded-lg dark:bg-slate-900 dark:border-slate-700 outline-none focus:ring-2 focus:ring-emerald-500"
                                placeholder={activeTab === 'ExpenseMaster' ? 'Enter category' : `Enter ${activeTab} Code`}
                                maxLength={activeTab === 'GSTState' ? 2 : undefined}
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                                Description
                            </label>
                            <textarea
                                required
                                value={manualData.description}
                                onChange={e => setManualData({ ...manualData, description: e.target.value })}
                                className="w-full px-3 py-2 border rounded-lg dark:bg-slate-900 dark:border-slate-700 outline-none focus:ring-2 focus:ring-emerald-500"
                                placeholder="Enter Description"
                                rows={3}
                            />
                        </div>
                        {activeTab !== 'UQC' && activeTab !== 'ExpenseMaster' && (
                            <div>
                                <label className="block text-sm font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                                    GST Rate (%)
                                </label>
                                <input
                                    type="number"
                                    required
                                    value={manualData.gstRate}
                                    onChange={e => setManualData({ ...manualData, gstRate: e.target.value })}
                                    className="w-full px-3 py-2 border rounded-lg dark:bg-slate-900 dark:border-slate-700 outline-none focus:ring-2 focus:ring-emerald-500"
                                    placeholder="18"
                                />
                            </div>
                        )}
                        <button
                            type="submit"
                            disabled={loading === activeTab}
                            className="w-full py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50 transition-colors"
                        >
                            {loading === activeTab ? 'Saving...' : `Save ${activeTab}`}
                        </button>
                    </form>
                </div>
            )}


            <div className={entryMode === 'BULK' || activeTab === 'Pincode' ? "min-h-[300px]" : ""}>
                {/* HSN Upload */}
                {activeTab === 'HSN' && entryMode === 'BULK' && (
                    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300 max-w-xl mx-auto">
                        <label
                            htmlFor="hsn-upload"
                            className={`block border-2 border-dashed rounded-lg p-10 text-center transition-all cursor-pointer group ${hsnFile
                                ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/10'
                                : 'border-slate-300 dark:border-slate-700 hover:border-emerald-500 hover:bg-slate-50 dark:hover:bg-slate-800'
                                }`}
                        >
                            <input
                                type="file"
                                id="hsn-upload"
                                className="hidden"
                                accept=".xlsx, .xls"
                                onChange={(e) => handleFileSelect(e, 'HSN')}
                                disabled={loading === 'HSN'}
                            />

                            <div className="w-16 h-16 bg-blue-100 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl shadow-sm group-hover:scale-110 transition-transform">
                                📦
                            </div>
                            <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-2">Upload HSN Master Data</h3>
                            <p className="text-slate-500 dark:text-slate-400 text-sm mb-4 max-w-sm mx-auto">
                                Click to select an Excel file containing HSN codes
                            </p>

                            {hsnFile ? (
                                <div className="inline-flex items-center gap-2 px-3 py-1 bg-emerald-100 text-emerald-800 rounded-full text-sm font-medium">
                                    ✓ {hsnFile.name}
                                </div>
                            ) : (
                                <span className="text-blue-600 dark:text-blue-400 font-medium group-hover:underline">Select File</span>
                            )}
                        </label>

                        <div className="mt-4 text-center">
                            <button
                                onClick={() => handleUpload('HSN')}
                                disabled={!hsnFile || loading === 'HSN'}
                                className="px-8 py-3 bg-emerald-600 text-white font-semibold rounded-lg hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md shadow-emerald-900/20 w-full sm:w-auto"
                            >
                                {loading === 'HSN' ? 'Importing HSN Data...' : 'Start Upload'}
                            </button>
                        </div>
                    </div>
                )}

                {/* SAC Upload */}
                {activeTab === 'SAC' && entryMode === 'BULK' && (
                    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300 max-w-xl mx-auto">
                        <label
                            htmlFor="sac-upload"
                            className={`block border-2 border-dashed rounded-lg p-10 text-center transition-all cursor-pointer group ${sacFile
                                ? 'border-purple-500 bg-purple-50 dark:bg-purple-900/10'
                                : 'border-slate-300 dark:border-slate-700 hover:border-purple-500 hover:bg-slate-50 dark:hover:bg-slate-800'
                                }`}
                        >
                            <input
                                type="file"
                                id="sac-upload"
                                className="hidden"
                                accept=".xlsx, .xls"
                                onChange={(e) => handleFileSelect(e, 'SAC')}
                                disabled={loading === 'SAC'}
                            />

                            <div className="w-16 h-16 bg-purple-100 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl shadow-sm group-hover:scale-110 transition-transform">
                                🔧
                            </div>
                            <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-2">Upload SAC Master Data</h3>
                            <p className="text-slate-500 dark:text-slate-400 text-sm mb-4 max-w-sm mx-auto">
                                Click to select an Excel file containing SAC codes
                            </p>

                            {sacFile ? (
                                <div className="inline-flex items-center gap-2 px-3 py-1 bg-purple-100 text-purple-800 rounded-full text-sm font-medium">
                                    ✓ {sacFile.name}
                                </div>
                            ) : (
                                <span className="text-blue-600 dark:text-blue-400 font-medium group-hover:underline">Select File</span>
                            )}
                        </label>

                        <div className="mt-4 text-center">
                            <button
                                onClick={() => handleUpload('SAC')}
                                disabled={!sacFile || loading === 'SAC'}
                                className="px-8 py-3 bg-purple-600 text-white font-semibold rounded-lg hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md shadow-purple-900/20 w-full sm:w-auto"
                            >
                                {loading === 'SAC' ? 'Importing SAC Data...' : 'Start Upload'}
                            </button>
                        </div>
                    </div>
                )}

                {/* UQC Upload */}
                {activeTab === 'UQC' && entryMode === 'BULK' && (
                    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300 max-w-xl mx-auto">
                        <label
                            htmlFor="uqc-upload"
                            className={`block border-2 border-dashed rounded-lg p-10 text-center transition-all cursor-pointer group ${uqcFile
                                ? 'border-amber-500 bg-amber-50 dark:bg-amber-900/10'
                                : 'border-slate-300 dark:border-slate-700 hover:border-amber-500 hover:bg-slate-50 dark:hover:bg-slate-800'
                                }`}
                        >
                            <input
                                type="file"
                                id="uqc-upload"
                                className="hidden"
                                accept=".xlsx, .xls"
                                onChange={(e) => handleFileSelect(e, 'UQC')}
                                disabled={loading === 'UQC'}
                            />

                            <div className="w-16 h-16 bg-amber-100 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl shadow-sm group-hover:scale-110 transition-transform">
                                📏
                            </div>
                            <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-2">Upload UQC Master Data</h3>
                            <p className="text-slate-500 dark:text-slate-400 text-sm mb-4 max-w-sm mx-auto">
                                Click to select an Excel file containing UQC codes
                            </p>

                            {uqcFile ? (
                                <div className="inline-flex items-center gap-2 px-3 py-1 bg-amber-100 text-amber-800 rounded-full text-sm font-medium">
                                    ✓ {uqcFile.name}
                                </div>
                            ) : (
                                <span className="text-blue-600 dark:text-blue-400 font-medium group-hover:underline">Select File</span>
                            )}
                        </label>

                        <div className="mt-4 text-center">
                            <button
                                onClick={() => handleUpload('UQC')}
                                disabled={!uqcFile || loading === 'UQC'}
                                className="px-8 py-3 bg-amber-600 text-white font-semibold rounded-lg hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md shadow-amber-900/20 w-full sm:w-auto"
                            >
                                {loading === 'UQC' ? 'Importing UQC Data...' : 'Start Upload'}
                            </button>
                        </div>
                    </div>
                )}

                {/* Pincode Upload */}
                {activeTab === 'Pincode' && (
                    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300 max-w-xl mx-auto">
                        <label
                            htmlFor="pincode-upload"
                            className={`block border-2 border-dashed rounded-lg p-10 text-center transition-all cursor-pointer group ${pincodeFile
                                ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/10'
                                : 'border-slate-300 dark:border-slate-700 hover:border-blue-500 hover:bg-slate-50 dark:hover:bg-slate-800'
                                }`}
                        >
                            <input
                                type="file"
                                id="pincode-upload"
                                className="hidden"
                                accept=".xlsx, .xls, .xml"
                                onChange={(e) => handleFileSelect(e, 'Pincode')}
                                disabled={loading === 'Pincode'}
                            />

                            <div className="w-16 h-16 bg-blue-100 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl shadow-sm group-hover:scale-110 transition-transform">
                                📍
                            </div>
                            <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-2">Upload Pincode Master Data</h3>
                            <p className="text-slate-500 dark:text-slate-400 text-sm mb-4 max-w-sm mx-auto">
                                Click to select XML or Excel file
                            </p>

                            {pincodeFile ? (
                                <div className="inline-flex items-center gap-2 px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-sm font-medium">
                                    ✓ {pincodeFile.name}
                                </div>
                            ) : (
                                <span className="text-blue-600 dark:text-blue-400 font-medium group-hover:underline">Select File</span>
                            )}
                        </label>

                        <div className="mt-4 text-center">
                            <button
                                onClick={() => handleUpload('Pincode')}
                                disabled={!pincodeFile || loading === 'Pincode'}
                                className="px-8 py-3 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md shadow-blue-900/20 w-full sm:w-auto"
                            >
                                {loading === 'Pincode' ? 'Importing Pincodes...' : 'Start Upload'}
                            </button>
                        </div>
                    </div>
                )}

                {/* GST State Upload */}
                {activeTab === 'GSTState' && entryMode === 'BULK' && (
                    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300 max-w-xl mx-auto">
                        <label
                            htmlFor="gst-state-upload"
                            className={`block border-2 border-dashed rounded-lg p-10 text-center transition-all cursor-pointer group ${gstStateFile
                                ? 'border-orange-500 bg-orange-50 dark:bg-orange-900/10'
                                : 'border-slate-300 dark:border-slate-700 hover:border-orange-500 hover:bg-slate-50 dark:hover:bg-slate-800'
                                }`}
                        >
                            <input
                                type="file"
                                id="gst-state-upload"
                                className="hidden"
                                accept=".xlsx, .xls"
                                onChange={(e) => handleFileSelect(e, 'GSTState')}
                                disabled={loading === 'GSTState'}
                            />

                            <div className="w-16 h-16 bg-orange-100 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl shadow-sm group-hover:scale-110 transition-transform">
                                🇮🇳
                            </div>
                            <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-2">Upload GST State Master</h3>
                            <p className="text-slate-500 dark:text-slate-400 text-sm mb-4 max-w-sm mx-auto">
                                Click to select Excel file with State Code and Name
                            </p>

                            {gstStateFile ? (
                                <div className="inline-flex items-center gap-2 px-3 py-1 bg-orange-100 text-orange-800 rounded-full text-sm font-medium">
                                    ✓ {gstStateFile.name}
                                </div>
                            ) : (
                                <span className="text-orange-600 dark:text-orange-400 font-medium group-hover:underline">Select File</span>
                            )}
                        </label>

                        <div className="mt-4 text-center">
                            <button
                                onClick={() => handleUpload('GSTState')}
                                disabled={!gstStateFile || loading === 'GSTState'}
                                className="px-8 py-3 bg-orange-600 text-white font-semibold rounded-lg hover:bg-orange-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md shadow-orange-900/20 w-full sm:w-auto"
                            >
                                {loading === 'GSTState' ? 'Importing GST States...' : 'Start Upload'}
                            </button>
                        </div>
                    </div>
                )}

                {/* Expense Master Upload */}
                {activeTab === 'ExpenseMaster' && entryMode === 'BULK' && (
                    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300 max-w-xl mx-auto">
                        <label
                            htmlFor="expense-master-upload"
                            className={`block border-2 border-dashed rounded-lg p-10 text-center transition-all cursor-pointer group ${expenseMasterFile
                                ? 'border-teal-500 bg-teal-50 dark:bg-teal-900/10'
                                : 'border-slate-300 dark:border-slate-700 hover:border-teal-500 hover:bg-slate-50 dark:hover:bg-slate-800'
                                }`}
                        >
                            <input
                                type="file"
                                id="expense-master-upload"
                                className="hidden"
                                accept=".xlsx,.xls,.csv"
                                onChange={(e) => handleFileSelect(e, 'ExpenseMaster')}
                                disabled={loading === 'ExpenseMaster'}
                            />

                            <div className="w-16 h-16 bg-teal-100 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl shadow-sm group-hover:scale-110 transition-transform">
                                🧾
                            </div>
                            <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-2">Upload Expense Master</h3>
                            <p className="text-slate-500 dark:text-slate-400 text-sm mb-4 max-w-sm mx-auto">
                                Upload Excel/CSV with Category and Description columns
                            </p>

                            {expenseMasterFile ? (
                                <div className="inline-flex items-center gap-2 px-3 py-1 bg-teal-100 text-teal-800 rounded-full text-sm font-medium">
                                    ✓ {expenseMasterFile.name}
                                </div>
                            ) : (
                                <span className="text-teal-600 dark:text-teal-400 font-medium group-hover:underline">Select File</span>
                            )}
                        </label>

                        <div className="mt-4 text-center">
                            <button
                                onClick={() => handleUpload('ExpenseMaster')}
                                disabled={!expenseMasterFile || loading === 'ExpenseMaster'}
                                className="px-8 py-3 bg-teal-600 text-white font-semibold rounded-lg hover:bg-teal-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md shadow-teal-900/20 w-full sm:w-auto"
                            >
                                {loading === 'ExpenseMaster' ? 'Importing Expense Master...' : 'Start Upload'}
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* View Data Section */}
            <div className="mt-8 border-t pt-6 dark:border-slate-700">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-bold text-slate-800 dark:text-white">
                        Existing {activeTab} Data
                        {dataLoading && <span className="ml-2 text-sm font-normal text-slate-500">Loading...</span>}
                    </h3>
                    {selectedIds.size > 0 && (
                        <div className="flex items-center gap-3 px-4 py-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
                            <span className="text-sm font-semibold text-red-700 dark:text-red-400">
                                {selectedIds.size} selected
                            </span>
                            <button
                                onClick={handleBulkDelete}
                                disabled={loading !== null}
                                className="px-3 py-1 bg-red-600 text-white text-sm font-semibold rounded-md hover:bg-red-700 disabled:opacity-50 transition-colors"
                            >
                                🗑 Delete Selected
                            </button>
                            <button
                                onClick={() => setSelectedIds(new Set())}
                                className="text-sm text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 transition-colors"
                            >
                                Clear
                            </button>
                        </div>
                    )}
                </div>

                <div className="overflow-x-auto rounded-lg border dark:border-slate-700">
                    <table className="w-full text-sm text-left">
                        <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 uppercase font-bold text-xs">
                            <tr>
                                <th className="px-4 py-3 w-10">
                                    <input
                                        type="checkbox"
                                        className="rounded border-slate-300 dark:border-slate-600 accent-red-600 cursor-pointer"
                                        checked={viewData.length > 0 && viewData.every((item: any) => {
                                            const id = activeTab === 'ExpenseMaster' ? item.id : (item.code || item.pincode || item.stateCode);
                                            return selectedIds.has(id);
                                        })}
                                        onChange={(e) => {
                                            if (e.target.checked) {
                                                const allIds = viewData.map((item: any) =>
                                                    activeTab === 'ExpenseMaster' ? item.id : (item.code || item.pincode || item.stateCode)
                                                );
                                                setSelectedIds(new Set(allIds));
                                            } else {
                                                setSelectedIds(new Set());
                                            }
                                        }}
                                        title="Select all"
                                    />
                                </th>
                                <th className="px-6 py-3">{activeTab === 'ExpenseMaster' ? 'Category' : 'Code'}</th>
                                <th className="px-6 py-3">Description / Name</th>
                                {activeTab === 'UQC' && <th className="px-6 py-3">Type</th>}
                                {(activeTab === 'HSN' || activeTab === 'SAC') && <th className="px-6 py-3">GST Rate</th>}
                                <th className="px-6 py-3">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-slate-700 bg-white dark:bg-slate-900">
                            {viewData.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="px-6 py-8 text-center text-slate-500">No data found. Upload or add manually.</td>
                                </tr>
                            ) : (
                                viewData.map((item: any, idx: number) => {
                                    // Normalize keys
                                    const code = activeTab === 'ExpenseMaster'
                                        ? item.category
                                        : item.code || item.pincode || item.stateCode;
                                    const desc = activeTab === 'ExpenseMaster'
                                        ? item.description
                                        : item.description || item.officeName || item.stateName;
                                    const uqcType = item.type;
                                    const rate = item.gstRate;
                                    const id = activeTab === 'ExpenseMaster' ? item.id : code;

                                    const isEditing = editingId === id;

                                    const isSelected = selectedIds.has(id);

                                    return (
                                        <tr key={idx} className={`hover:bg-slate-50 dark:hover:bg-slate-800/50 ${isSelected ? 'bg-red-50 dark:bg-red-900/10' : ''}`}>
                                            <td className="px-4 py-3">
                                                <input
                                                    type="checkbox"
                                                    className="rounded border-slate-300 dark:border-slate-600 accent-red-600 cursor-pointer"
                                                    checked={isSelected}
                                                    onChange={(e) => {
                                                        setSelectedIds(prev => {
                                                            const next = new Set(prev);
                                                            if (e.target.checked) next.add(id);
                                                            else next.delete(id);
                                                            return next;
                                                        });
                                                    }}
                                                />
                                            </td>
                                            <td className="px-6 py-3 font-medium text-slate-900 dark:text-slate-100">
                                                {isEditing && activeTab === 'ExpenseMaster' ? (
                                                    <input
                                                        value={editForm.category}
                                                        onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                                                        className="w-full border rounded px-2 py-1 dark:bg-slate-800 dark:border-slate-600"
                                                    />
                                                ) : (
                                                    code
                                                )}
                                            </td>
                                            <td className="px-6 py-3 text-slate-600 dark:text-slate-300">
                                                {isEditing && activeTab === 'GSTState' ? (
                                                    <input
                                                        value={editForm.stateName}
                                                        onChange={(e) => setEditForm({ ...editForm, stateName: e.target.value })}
                                                        className="w-full border rounded px-2 py-1 dark:bg-slate-800 dark:border-slate-600"
                                                    />
                                                ) : isEditing && (activeTab === 'UQC' || activeTab === 'ExpenseMaster') ? (
                                                    <input
                                                        value={editForm.description}
                                                        onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                                                        className="w-full border rounded px-2 py-1 dark:bg-slate-800 dark:border-slate-600"
                                                    />
                                                ) : (
                                                    desc
                                                )}
                                            </td>
                                            {activeTab === 'UQC' && (
                                                <td className="px-6 py-3 text-slate-600 dark:text-slate-300">
                                                    {isEditing ? (
                                                        <input
                                                            value={editForm.type || ''}
                                                            onChange={(e) => setEditForm({ ...editForm, type: e.target.value })}
                                                            className="w-full border rounded px-2 py-1 dark:bg-slate-800 dark:border-slate-600"
                                                        />
                                                    ) : (
                                                        uqcType || '-'
                                                    )}
                                                </td>
                                            )}
                                            {(activeTab === 'HSN' || activeTab === 'SAC') && (
                                                <td className="px-6 py-3 text-slate-600 dark:text-slate-300">{rate}%</td>
                                            )}
                                            <td className="px-6 py-3">
                                                {(activeTab === 'GSTState' || activeTab === 'UQC' || activeTab === 'ExpenseMaster') && (
                                                    isEditing ? (
                                                        <div className="flex gap-2">
                                                            <button onClick={handleEditSave} className="text-emerald-600 font-bold hover:underline">Save</button>
                                                            <button onClick={() => setEditingId(null)} className="text-slate-500 hover:underline">Cancel</button>
                                                        </div>
                                                    ) : (
                                                        <div className="flex gap-2">
                                                            <button
                                                                onClick={() => {
                                                                    setEditingId(id);
                                                                    if (activeTab === 'ExpenseMaster') {
                                                                        setEditForm({ category: item.category, description: item.description || '' });
                                                                    } else if (activeTab === 'GSTState') {
                                                                        setEditForm({ stateName: item.stateName });
                                                                    } else {
                                                                        setEditForm({ description: item.description, type: item.type });
                                                                    }
                                                                }}
                                                                className="text-blue-600 dark:text-blue-400 font-medium hover:underline"
                                                            >
                                                                Edit
                                                            </button>
                                                            <button
                                                                onClick={() => handleDelete(id)}
                                                                className="text-red-600 dark:text-red-400 font-medium hover:underline"
                                                            >
                                                                Delete
                                                            </button>
                                                        </div>
                                                    )
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {entryMode === 'BULK' && (
                <div className="bg-blue-50 p-4 rounded-lg">
                    <h3 className="text-sm font-semibold text-blue-900 mb-2">Excel Format Instructions</h3>
                    <ul className="list-disc list-inside text-sm text-blue-800 space-y-1">
                        <li>The Excel file should have headers in the first row.</li>
                        {activeTab === 'ExpenseMaster' ? (
                            <>
                                <li>Required column: <strong>Category</strong>.</li>
                                <li>Optional column: <strong>Description</strong>.</li>
                                <li>Existing categories are updated; new categories are created.</li>
                            </>
                        ) : (
                            <>
                                <li>Required columns: <strong>Code</strong> (HSN/SAC Number), <strong>Description</strong>.</li>
                                <li>Optional columns: <strong>Rate</strong> (GST Rate %).</li>
                                <li>The system will automatically match columns containing "Code", "Desc", and "Rate" or "GST".</li>
                                <li>Existing codes will be updated with new descriptions/rates.</li>
                            </>
                        )}
                    </ul>
                </div>
            )}
        </div>
    );
}
