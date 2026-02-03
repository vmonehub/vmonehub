'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function MasterDataPage() {
    const router = useRouter();
    const [hsnFile, setHsnFile] = useState<File | null>(null);
    const [sacFile, setSacFile] = useState<File | null>(null);
    const [pincodeFile, setPincodeFile] = useState<File | null>(null);
    const [loading, setLoading] = useState<'HSN' | 'SAC' | 'Pincode' | null>(null);
    const [message, setMessage] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState<'HSN' | 'SAC' | 'Pincode'>('HSN');

    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>, type: 'HSN' | 'SAC' | 'Pincode') => {
        if (e.target.files && e.target.files[0]) {
            const file = e.target.files[0];
            if (type === 'HSN') setHsnFile(file);
            else if (type === 'SAC') setSacFile(file);
            else if (type === 'Pincode') setPincodeFile(file);
        }
    };

    const handleUpload = async (type: 'HSN' | 'SAC' | 'Pincode') => {
        let file: File | null = null;
        if (type === 'HSN') file = hsnFile;
        else if (type === 'SAC') file = sacFile;
        else if (type === 'Pincode') file = pincodeFile;

        if (!file) return;

        setLoading(type);
        setMessage(null);

        const formData = new FormData();
        formData.append('file', file);

        try {
            const token = localStorage.getItem('token');
            const res = await fetch(`${API_URL}/master/${type.toLowerCase()}/import`, {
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
            } else {
                let errorMsg = 'Upload failed';
                try {
                    const err = await res.json();
                    errorMsg = err.message || errorMsg;
                } catch (e) {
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

    return (
        <div className="space-y-6 pt-14 pl-16 md:pt-0 md:pl-0">
            <h1 className="text-responsive-2xl font-bold text-slate-800 dark:text-white">Master Data Management</h1>
            <p className="text-responsive-sm text-slate-500 dark:text-slate-400">Import HSN, SAC, and Pincode data to update the system master data.</p>

            {message && (
                <div className={`p-4 rounded-lg ${message.startsWith('Error') ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-green-50 text-green-700 border border-green-200'}`}>
                    {message}
                </div>
            )}

            <div className="flex gap-2 md:gap-4 border-b border-gray-200 dark:border-slate-800 mb-6 overflow-x-auto scroll-wrapper">
                {['HSN', 'SAC', 'Pincode'].map((tab) => (
                    <button
                        key={tab}
                        onClick={() => setActiveTab(tab as any)}
                        className={`px-4 py-2 text-sm font-semibold transition-colors relative whitespace-nowrap ${activeTab === tab
                            ? 'text-emerald-600 dark:text-emerald-500'
                            : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
                            }`}
                    >
                        {tab}
                        {activeTab === tab && (
                            <div className="absolute bottom-0 left-0 w-full h-0.5 bg-emerald-500" />
                        )}
                    </button>
                ))}
            </div>

            <div className="min-h-[300px]">
                {/* HSN Upload */}
                {activeTab === 'HSN' && (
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
                {activeTab === 'SAC' && (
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
            </div>

            <div className="bg-blue-50 p-4 rounded-lg">
                <h3 className="text-sm font-semibold text-blue-900 mb-2">Excel Format Instructions</h3>
                <ul className="list-disc list-inside text-sm text-blue-800 space-y-1">
                    <li>The Excel file should have headers in the first row.</li>
                    <li>Required columns: <strong>Code</strong> (HSN/SAC Number), <strong>Description</strong>.</li>
                    <li>Optional columns: <strong>Rate</strong> (GST Rate %).</li>
                    <li>The system will automatically match columns containing "Code", "Desc", and "Rate" or "GST".</li>
                    <li>Existing codes will be updated with new descriptions/rates.</li>
                </ul>
            </div>
        </div>
    );
}
