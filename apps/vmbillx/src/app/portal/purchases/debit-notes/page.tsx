'use client';

import { useEffect, useMemo, useState } from 'react';
import { Search, Filter, Eye, ArrowLeft, Download, Plus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { PortalModal } from '@/components/ui/PortalModal';
import { appNotify } from '@/lib/appDialog';
import { useRouter } from 'next/navigation';

type RegisterFilters = {
  search: string;
  status: 'ALL' | 'ISSUED' | 'SETTLED' | 'CANCELLED';
  settlementType: 'ALL' | 'ADD_TO_DUE' | 'NEXT_INVOICE' | 'PARTIAL' | 'REDUCE_PAYABLE';
  startDate: string;
  endDate: string;
};

const DEFAULT_FILTERS: RegisterFilters = {
  search: '',
  status: 'ALL',
  settlementType: 'ALL',
  startDate: '',
  endDate: '',
};

const formatDate = (value: string | Date | null | undefined) => {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleDateString('en-IN');
};

const formatDateTime = (value: string | Date | null | undefined) => {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleString('en-IN');
};

const formatMoney = (value: unknown) =>
  `₹${Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const settlementLabel = (value: string | null | undefined) => {
  const key = String(value || '').toUpperCase();
  if (key === 'ADD_TO_DUE') return 'Add To Due';
  if (key === 'NEXT_INVOICE') return 'Next Purchase';
  if (key === 'PARTIAL') return 'Partial Adj';
  if (key === 'REDUCE_PAYABLE') return 'Reduce Payable';
  return 'Not Settled';
};

export default function DebitNoteRegisterPage() {
  const router = useRouter();
  const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [draftFilters, setDraftFilters] = useState<RegisterFilters>(DEFAULT_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState<RegisterFilters>(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const [limit] = useState(25);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);

  const [viewOpen, setViewOpen] = useState(false);
  const [viewLoading, setViewLoading] = useState(false);
  const [selectedNote, setSelectedNote] = useState<any>(null);

  const tryDebitNoteEndpoints = async (paths: string[], token: string) => {
    let lastErrorMessage = '';

    for (const path of paths) {
      const res = await fetch(`${API_URL}${path}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const payload = await res.json().catch(() => ({}));

      if (res.ok) {
        return { payload, path };
      }

      const message = Array.isArray(payload?.message)
        ? payload.message.join(', ')
        : payload?.message || `Request failed for ${path}`;
      lastErrorMessage = message;

      if (res.status === 404) {
        continue;
      }

      throw new Error(message);
    }

    throw new Error(lastErrorMessage || 'Debit note service endpoint not found');
  };

  const fetchRegister = async (targetPage = page, filters = appliedFilters) => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        setLoading(false);
        return;
      }

      const params = new URLSearchParams();
      params.set('page', String(targetPage));
      params.set('limit', String(limit));
      if (filters.search.trim()) params.set('search', filters.search.trim());
      if (filters.status !== 'ALL') params.set('status', filters.status);
      if (filters.settlementType !== 'ALL') params.set('settlementType', filters.settlementType);
      if (filters.startDate) params.set('startDate', filters.startDate);
      if (filters.endDate) params.set('endDate', filters.endDate);

      const candidatePaths = [
        `/purchases/debit-notes/register?${params.toString()}`,
        `/debit-notes/register?${params.toString()}`,
        `/portal/purchases/debit-notes/register?${params.toString()}`,
      ];

      const { payload } = await tryDebitNoteEndpoints(candidatePaths, token);

      const items = Array.isArray(payload?.data)
        ? payload.data
        : Array.isArray(payload?.items)
          ? payload.items
          : [];

      setRows(items);
      setSummary(payload?.summary || null);
      setTotalPages(Math.max(1, Number(payload?.pagination?.totalPages || 1)));
      setTotalRecords(Number(payload?.pagination?.total || items.length || 0));
    } catch (error: any) {
      console.error('Failed to load debit note register', error);
      appNotify(error?.message || 'Failed to load debit note register', 'error');
      setRows([]);
      setSummary(null);
      setTotalPages(1);
      setTotalRecords(0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRegister(page, appliedFilters);
  }, [page, appliedFilters]);

  const applyFilters = () => {
    setPage(1);
    setAppliedFilters({ ...draftFilters });
  };

  const clearFilters = () => {
    setDraftFilters(DEFAULT_FILTERS);
    setAppliedFilters(DEFAULT_FILTERS);
    setPage(1);
  };

  const openView = async (noteId: string) => {
    setViewOpen(true);
    setViewLoading(true);
    setSelectedNote(null);

    try {
      const token = localStorage.getItem('token');
      if (!token) throw new Error('Missing authentication token');

      const candidatePaths = [
        `/purchases/debit-notes/${noteId}`,
        `/debit-notes/${noteId}`,
        `/portal/purchases/debit-notes/${noteId}`,
      ];

      const { payload } = await tryDebitNoteEndpoints(candidatePaths, token);
      setSelectedNote(payload?.data || payload);
    } catch (error: any) {
      console.error('Failed to fetch debit note detail', error);
      appNotify(error?.message || 'Failed to load debit note details', 'error');
    } finally {
      setViewLoading(false);
    }
  };

  const statusCounts = useMemo(() => {
    return {
      issued: summary?.byStatus?.ISSUED || 0,
      settled: summary?.byStatus?.SETTLED || 0,
      cancelled: summary?.byStatus?.CANCELLED || 0,
    };
  }, [summary]);

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 sm:px-6 py-6 pb-16 space-y-6">
      {/* 1. Header */}
      <header className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <button 
            onClick={() => router.back()} 
            className="p-1.5 hover:bg-gray-100 rounded-md text-gray-500 hover:text-gray-900 transition-colors border border-gray-200"
            title="Back"
          >
            <ArrowLeft size={16} />
          </button>
          <div>
            <h1 className="text-[20px] font-semibold leading-6 text-gray-900">Purchase Debit Note Register</h1>
            <p className="mt-1 text-[13px] text-gray-500">
              Track supplier debit notes, purchase returns, vendor credit adjustments, and refunds.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push('/portal/purchases/list')}
            className="h-8 text-[12px] border-gray-200 bg-white text-gray-700 hover:bg-gray-50 shadow-sm"
          >
            View Purchase Bills
          </Button>
        </div>
      </header>

      {/* 2. KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
          <span className="text-[12px] font-medium text-gray-500">Issued Notes</span>
          <span className="text-[20px] font-semibold text-amber-600 font-sans tabular-nums">
            {statusCounts.issued}
          </span>
          <span className="text-[11px] text-gray-400">Pending supplier settlement</span>
        </div>
        <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
          <span className="text-[12px] font-medium text-gray-500">Settled Notes</span>
          <span className="text-[20px] font-semibold text-emerald-600 font-sans tabular-nums">
            {statusCounts.settled}
          </span>
          <span className="text-[11px] text-gray-400">Refunded or offset against dues</span>
        </div>
        <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
          <span className="text-[12px] font-medium text-gray-500">Cancelled Notes</span>
          <span className="text-[20px] font-semibold text-gray-500 font-sans tabular-nums">
            {statusCounts.cancelled}
          </span>
          <span className="text-[11px] text-gray-400">Voided return notes</span>
        </div>
        <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
          <span className="text-[12px] font-medium text-gray-500">Total Debit Value</span>
          <span className="text-[20px] font-semibold text-blue-700 font-sans tabular-nums">
            {formatMoney(summary?.totalAmount || 0)}
          </span>
          <span className="text-[11px] text-gray-400">Total returns &amp; claims logged</span>
        </div>
      </div>

      {/* 3. Filter Toolbar */}
      <div className="rounded-lg border border-gray-200 bg-white p-3 shadow-sm flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
          <input
            value={draftFilters.search}
            onChange={(e) => setDraftFilters((prev) => ({ ...prev, search: e.target.value }))}
            placeholder="Search DN #, purchase #, supplier..."
            className="w-full pl-9 pr-3 h-8 bg-gray-50/50 border border-gray-200 rounded-md text-[12px] text-gray-900 placeholder:text-gray-400 focus:bg-white focus:border-blue-500 outline-none transition-colors"
          />
        </div>

        <select
          value={draftFilters.status}
          onChange={(e) => setDraftFilters((prev) => ({ ...prev, status: e.target.value as RegisterFilters['status'] }))}
          className="h-8 px-2.5 text-[12px] bg-white border border-gray-200 rounded-md text-gray-900 outline-none focus:border-blue-500"
        >
          <option value="ALL">All Status</option>
          <option value="ISSUED">Issued</option>
          <option value="SETTLED">Settled</option>
          <option value="CANCELLED">Cancelled</option>
        </select>

        <select
          value={draftFilters.settlementType}
          onChange={(e) => setDraftFilters((prev) => ({ ...prev, settlementType: e.target.value as RegisterFilters['settlementType'] }))}
          className="h-8 px-2.5 text-[12px] bg-white border border-gray-200 rounded-md text-gray-900 outline-none focus:border-blue-500"
        >
          <option value="ALL">All Settlements</option>
          <option value="ADD_TO_DUE">Add To Due</option>
          <option value="NEXT_INVOICE">Next Purchase</option>
          <option value="PARTIAL">Partial Adjustment</option>
          <option value="REDUCE_PAYABLE">Reduce Payable</option>
        </select>

        <div className="w-[130px]">
          <input
            type="date"
            value={draftFilters.startDate}
            onChange={(e) => setDraftFilters((prev) => ({ ...prev, startDate: e.target.value }))}
            className="w-[130px] h-8 px-2 text-[12px] bg-white border border-gray-200 rounded-md text-gray-900 outline-none focus:border-blue-500"
          />
        </div>

        <div className="w-[130px]">
          <input
            type="date"
            value={draftFilters.endDate}
            onChange={(e) => setDraftFilters((prev) => ({ ...prev, endDate: e.target.value }))}
            className="w-[130px] h-8 px-2 text-[12px] bg-white border border-gray-200 rounded-md text-gray-900 outline-none focus:border-blue-500"
          />
        </div>

        <div className="flex items-center gap-1.5 ml-auto">
          <Button variant="outline" size="sm" onClick={clearFilters} className="h-8 text-[12px] border-gray-200">
            Clear
          </Button>
          <Button variant="fresh" size="sm" onClick={applyFilters} className="h-8 text-[12px] !bg-blue-600 hover:!bg-blue-700 text-white" leftIcon={<Filter size={13} />}>
            Apply Filters
          </Button>
        </div>
      </div>

      {/* 4. High-Density ERP Table */}
      <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-[12px] text-gray-400">Loading debit notes...</div>
        ) : rows.length === 0 ? (
          <div className="p-12 text-center text-[12px] text-gray-400">No debit notes found matching the selected filters.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50/80 border-b border-gray-200 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">DN #</th>
                  <th className="px-3 py-2.5">Purchase Bill</th>
                  <th className="px-3 py-2.5">Supplier</th>
                  <th className="px-3 py-2.5">Reason</th>
                  <th className="px-3 py-2.5">Settlement</th>
                  <th className="px-3 py-2.5 text-center">Status</th>
                  <th className="px-3 py-2.5 text-right">Debit Amount</th>
                  <th className="px-3 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-[12px] text-gray-700">
                {rows.map((r) => {
                  const st = String(r.status || '').toUpperCase();
                  const badgeClass =
                    st === 'SETTLED'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : st === 'CANCELLED'
                        ? 'bg-gray-100 text-gray-500'
                        : 'bg-amber-50 text-amber-700 border border-amber-200';

                  return (
                    <tr key={r.id} className="h-10 hover:bg-gray-50/80 transition-colors">
                      <td className="px-3 py-2 text-gray-600 text-[11px]">
                        {formatDate(r.date)}
                      </td>
                      <td className="px-3 py-2 font-mono font-medium text-gray-900">
                        {r.noteNumber || String(r.id).slice(0, 8)}
                      </td>
                      <td className="px-3 py-2">
                        <div className="font-medium text-gray-900">{r?.purchase?.number || '-'}</div>
                        <div className="text-[10px] text-gray-400">{formatDate(r?.purchase?.date)}</div>
                      </td>
                      <td className="px-3 py-2">
                        <div className="font-medium text-gray-900">{r?.supplier?.name || '-'}</div>
                        <div className="text-[10px] text-gray-400">{r?.supplier?.phone || ''}</div>
                      </td>
                      <td className="px-3 py-2 text-[11px] text-gray-500 max-w-[180px] truncate" title={r.reason || ''}>
                        {r.reason || '-'}
                      </td>
                      <td className="px-3 py-2 text-[11px] font-medium text-gray-800">
                        {settlementLabel(r.settlementType)}
                      </td>
                      <td className="px-3 py-2 text-center">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${badgeClass}`}>
                          {st || 'ISSUED'}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right font-medium text-gray-900 tabular-nums">
                        <div>{formatMoney(r.totalAmount)}</div>
                        {Number(r.gstAmount || 0) > 0 && (
                          <div className="text-[10px] text-gray-400">GST: {formatMoney(r.gstAmount)}</div>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openView(String(r.id))}
                          className="h-7 text-[11px] px-2 text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                          leftIcon={<Eye size={13} />}
                        >
                          View
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* 5. Pagination */}
        {rows.length > 0 && (
          <div className="flex items-center justify-between px-4 py-3 bg-white border-t border-gray-200 text-[12px] text-gray-500">
            <span>
              Page {page} of {totalPages} ({totalRecords} records)
            </span>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-[11px] border-gray-200"
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                disabled={page <= 1 || loading}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-[11px] border-gray-200"
                onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                disabled={page >= totalPages || loading}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* 6. View Modal */}
      <PortalModal
        isOpen={viewOpen}
        onClose={() => {
          setViewOpen(false);
          setSelectedNote(null);
        }}
        title="Purchase Debit Note Details"
      >
        <div className="p-5 space-y-4 text-[12px]">
          {viewLoading ? (
            <div className="py-8 text-center text-gray-400">Loading debit note details...</div>
          ) : !selectedNote ? (
            <div className="py-8 text-center text-gray-400">Debit note information unavailable.</div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-gray-50 p-3 rounded-lg border border-gray-200">
                <div>
                  <div className="text-[10px] text-gray-400 uppercase font-semibold">Note #</div>
                  <div className="font-mono font-bold text-gray-900">{selectedNote.noteNumber || selectedNote.id}</div>
                </div>
                <div>
                  <div className="text-[10px] text-gray-400 uppercase font-semibold">Date</div>
                  <div className="font-medium text-gray-900">{formatDate(selectedNote.date)}</div>
                </div>
                <div>
                  <div className="text-[10px] text-gray-400 uppercase font-semibold">Status</div>
                  <div className="font-semibold text-emerald-700">{selectedNote.status || 'ISSUED'}</div>
                </div>
                <div>
                  <div className="text-[10px] text-gray-400 uppercase font-semibold">Total Amount</div>
                  <div className="font-bold text-gray-900 tabular-nums">{formatMoney(selectedNote.totalAmount)}</div>
                </div>
              </div>

              <div>
                <h4 className="font-semibold text-gray-900 mb-1">Reason for Return / Claim</h4>
                <p className="text-gray-600 bg-white p-2.5 rounded border border-gray-200">{selectedNote.reason || 'Not specified'}</p>
              </div>

              <div className="flex justify-end pt-2">
                <Button variant="outline" size="sm" onClick={() => setViewOpen(false)} className="h-8 text-[12px]">
                  Close
                </Button>
              </div>
            </div>
          )}
        </div>
      </PortalModal>
    </div>
  );
}
