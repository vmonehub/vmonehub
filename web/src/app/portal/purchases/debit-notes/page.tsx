'use client';

import { useEffect, useMemo, useState } from 'react';
import { Search, Filter, Eye } from 'lucide-react';
import { GlassCard } from '@/components/ui/GlassCard';
import { GlassTable } from '@/components/ui/GlassTable';
import { Button } from '@/components/ui/Button';
import { PortalModal } from '@/components/ui/PortalModal';
import { appNotify } from '@/lib/appDialog';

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
  `₹ ${Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const settlementLabel = (value: string | null | undefined) => {
  const key = String(value || '').toUpperCase();
  if (key === 'ADD_TO_DUE') return 'Add To Due';
  if (key === 'NEXT_INVOICE') return 'Add To Next Purchase';
  if (key === 'PARTIAL') return 'Partial Adjustment';
  if (key === 'REDUCE_PAYABLE') return 'Reduce Payable';
  return 'Not Settled';
};

const statusBadgeClass = (status: string) => {
  const key = String(status || '').toUpperCase();
  if (key === 'SETTLED') return 'bg-emerald-100 text-emerald-700';
  if (key === 'CANCELLED') return 'bg-rose-100 text-rose-700';
  return 'bg-amber-100 text-amber-700';
};

export default function DebitNoteRegisterPage() {
  const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [draftFilters, setDraftFilters] = useState<RegisterFilters>(DEFAULT_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState<RegisterFilters>(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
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

    throw new Error(
      'Debit note API route not found. Please restart backend on latest code.',
    );
  };

  const fetchRegister = async (activeFilters: RegisterFilters, activePage: number) => {
    const token = localStorage.getItem('token');
    if (!token) return;

    const params = new URLSearchParams();
    params.set('page', String(activePage));
    params.set('limit', String(limit));
    if (activeFilters.search.trim()) params.set('search', activeFilters.search.trim());
    if (activeFilters.status !== 'ALL') params.set('status', activeFilters.status);
    if (activeFilters.settlementType !== 'ALL') {
      params.set('settlementType', activeFilters.settlementType);
    }
    if (activeFilters.startDate) params.set('startDate', activeFilters.startDate);
    if (activeFilters.endDate) params.set('endDate', activeFilters.endDate);

    try {
      setLoading(true);
      const query = params.toString();
      const { payload } = await tryDebitNoteEndpoints(
        [
          `/debit-note/register?${query}`,
          `/debit-note/list?${query}`,
          `/debit-notes/register?${query}`,
          `/debit-notes/list?${query}`,
        ],
        token,
      );

      const list = Array.isArray(payload?.items) ? payload.items : [];
      setRows(list);
      setSummary(payload?.summary || null);
      setTotalPages(Number(payload?.pagination?.totalPages || 1));
      setTotalRecords(Number(payload?.pagination?.total || list.length));
    } catch (error: any) {
      appNotify(String(error?.message || 'Failed to load debit note register.'), 'error');
      setRows([]);
      setSummary(null);
      setTotalPages(1);
      setTotalRecords(0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRegister(appliedFilters, page);
  }, [appliedFilters, page]);

  const applyFilters = () => {
    setPage(1);
    setAppliedFilters({ ...draftFilters });
  };

  const clearFilters = () => {
    setDraftFilters(DEFAULT_FILTERS);
    setAppliedFilters(DEFAULT_FILTERS);
    setPage(1);
  };

  const openView = async (id: string) => {
    const token = localStorage.getItem('token');
    if (!token) return;
    if (!id) return;
    try {
      setViewLoading(true);
      setViewOpen(true);
      const { payload } = await tryDebitNoteEndpoints(
        [`/debit-note/view/${id}`, `/debit-notes/view/${id}`],
        token,
      );
      setSelectedNote(payload || null);
    } catch (error: any) {
      appNotify(String(error?.message || 'Failed to load debit note details.'), 'error');
      setViewOpen(false);
      setSelectedNote(null);
    } finally {
      setViewLoading(false);
    }
  };

  const statusCounts = useMemo(() => {
    return {
      issued: Number(summary?.issuedCount || 0),
      settled: Number(summary?.settledCount || 0),
      cancelled: Number(summary?.cancelledCount || 0),
    };
  }, [summary]);

  return (
    <div className="space-y-6">
      <div
        className="rounded-2xl border p-5 md:p-6 admin-card-hover"
        style={{
          borderColor: 'var(--card-border)',
          backgroundColor: 'var(--card-bg)',
        }}
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1
              className="text-2xl font-bold admin-section-title"
              style={{ color: 'var(--primary)' }}
            >
              Debit Note Register
            </h1>
            <p className="text-sm admin-section-subtitle">
              Track issued and settled debit notes with refund/adjust/credit outcomes.
            </p>
          </div>
          <div className="text-sm text-[var(--text-secondary)]">
            Total Records: <span className="font-bold text-[var(--text-primary)]">{totalRecords}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <GlassCard className="p-4">
          <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Issued</div>
          <div className="mt-1 text-xl font-bold text-amber-600">{statusCounts.issued}</div>
        </GlassCard>
        <GlassCard className="p-4">
          <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Settled</div>
          <div className="mt-1 text-xl font-bold text-emerald-600">{statusCounts.settled}</div>
        </GlassCard>
        <GlassCard className="p-4">
          <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Cancelled</div>
          <div className="mt-1 text-xl font-bold text-rose-600">{statusCounts.cancelled}</div>
        </GlassCard>
        <GlassCard className="p-4">
          <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Total DN Amount</div>
          <div className="mt-1 text-xl font-bold text-[var(--text-primary)]">
            {formatMoney(summary?.totalAmount || 0)}
          </div>
        </GlassCard>
      </div>

      <div className="bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl p-3 space-y-3">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <div className="relative lg:col-span-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" size={17} />
            <input
              value={draftFilters.search}
              onChange={(e) =>
                setDraftFilters((prev) => ({ ...prev, search: e.target.value }))
              }
              placeholder="Search DN #, purchase #, supplier, reason..."
              className="w-full pl-10 pr-3 py-2 rounded-lg bg-[var(--bg-secondary)] text-sm border border-[var(--card-border)] text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-[var(--primary)]"
            />
          </div>

          <select
            value={draftFilters.status}
            onChange={(e) =>
              setDraftFilters((prev) => ({
                ...prev,
                status: e.target.value as RegisterFilters['status'],
              }))
            }
            className="lg:col-span-2 px-3 py-2 rounded-lg bg-[var(--bg-secondary)] border border-[var(--card-border)] text-sm text-[var(--text-primary)]"
          >
            <option value="ALL">All Status</option>
            <option value="ISSUED">Issued</option>
            <option value="SETTLED">Settled</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          <select
            value={draftFilters.settlementType}
            onChange={(e) =>
              setDraftFilters((prev) => ({
                ...prev,
                settlementType: e.target.value as RegisterFilters['settlementType'],
              }))
            }
            className="lg:col-span-2 px-3 py-2 rounded-lg bg-[var(--bg-secondary)] border border-[var(--card-border)] text-sm text-[var(--text-primary)]"
          >
            <option value="ALL">All Settlements</option>
            <option value="ADD_TO_DUE">Add To Due</option>
            <option value="NEXT_INVOICE">Add To Next Purchase</option>
            <option value="PARTIAL">Partial + Credit</option>
            <option value="REDUCE_PAYABLE">Reduce Payable</option>
          </select>

          <input
            type="date"
            value={draftFilters.startDate}
            onChange={(e) =>
              setDraftFilters((prev) => ({ ...prev, startDate: e.target.value }))
            }
            className="lg:col-span-2 px-3 py-2 rounded-lg bg-[var(--bg-secondary)] border border-[var(--card-border)] text-sm text-[var(--text-primary)]"
          />

          <input
            type="date"
            value={draftFilters.endDate}
            onChange={(e) =>
              setDraftFilters((prev) => ({ ...prev, endDate: e.target.value }))
            }
            className="lg:col-span-2 px-3 py-2 rounded-lg bg-[var(--bg-secondary)] border border-[var(--card-border)] text-sm text-[var(--text-primary)]"
          />
        </div>

        <div className="flex items-center justify-end gap-2">
          <Button variant="ghost" onClick={clearFilters}>
            Clear
          </Button>
          <Button variant="fresh" leftIcon={<Filter size={16} />} onClick={applyFilters}>
            Apply Filters
          </Button>
        </div>
      </div>

      <GlassCard className="overflow-hidden">
        <GlassTable
          isLoading={loading}
          emptyMessage="No debit notes found for selected filters."
          data={rows}
          columns={[
            {
              header: 'Date',
              render: (r: any) => formatDate(r.date),
            },
            {
              header: 'DN #',
              render: (r: any) => (
                <div className="font-mono text-xs font-bold text-[var(--text-primary)]">
                  {r.noteNumber || r.id}
                </div>
              ),
            },
            {
              header: 'Purchase',
              render: (r: any) => (
                <div className="text-xs">
                  <div className="font-bold text-[var(--text-primary)]">{r?.purchase?.number || '-'}</div>
                  <div className="text-[var(--text-muted)]">{formatDate(r?.purchase?.date)}</div>
                </div>
              ),
            },
            {
              header: 'Supplier',
              render: (r: any) => (
                <div className="text-xs">
                  <div className="font-semibold text-[var(--text-primary)]">{r?.supplier?.name || '-'}</div>
                  <div className="text-[var(--text-muted)]">{r?.supplier?.phone || '-'}</div>
                </div>
              ),
            },
            {
              header: 'Reason',
              render: (r: any) => (
                <span className="text-xs text-[var(--text-secondary)] line-clamp-2 max-w-[220px]">
                  {r.reason || '-'}
                </span>
              ),
            },
            {
              header: 'Settlement',
              render: (r: any) => (
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  {settlementLabel(r.settlementType)}
                </span>
              ),
            },
            {
              header: 'Status',
              render: (r: any) => (
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${statusBadgeClass(
                    String(r.status || ''),
                  )}`}
                >
                  {String(r.status || '-')}
                </span>
              ),
            },
            {
              header: 'Amount',
              className: 'text-right',
              render: (r: any) => (
                <div className="text-right">
                  <div className="font-bold text-[var(--text-primary)]">{formatMoney(r.totalAmount)}</div>
                  <div className="text-[10px] text-[var(--text-muted)]">GST {formatMoney(r.gstAmount)}</div>
                </div>
              ),
            },
            {
              header: 'Actions',
              className: 'text-right',
              render: (r: any) => (
                <div className="flex justify-end">
                  <button
                    onClick={() => openView(String(r.id))}
                    className="p-1.5 hover:bg-emerald-50 text-emerald-600 rounded-lg transition-colors flex items-center gap-1"
                    title="View Debit Note"
                  >
                    <Eye size={16} />
                    <span className="text-[10px] font-bold uppercase">View</span>
                  </button>
                </div>
              ),
            },
          ]}
        />
      </GlassCard>

      <div className="flex items-center justify-between">
        <div className="text-xs text-[var(--text-muted)]">
          Page {page} of {totalPages}
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            onClick={() => setPage((prev) => Math.max(1, prev - 1))}
            disabled={page <= 1 || loading}
          >
            Previous
          </Button>
          <Button
            variant="ghost"
            onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
            disabled={page >= totalPages || loading}
          >
            Next
          </Button>
        </div>
      </div>

      <PortalModal
        isOpen={viewOpen}
        onClose={() => {
          setViewOpen(false);
          setSelectedNote(null);
        }}
        title="Debit Note Details"
      >
        <div className="p-6 space-y-4">
          {viewLoading ? (
            <div className="py-10 text-center text-sm text-[var(--text-muted)]">
              Loading debit note details...
            </div>
          ) : !selectedNote ? (
            <div className="py-10 text-center text-sm text-[var(--text-muted)]">
              Debit note not available.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                <div className="rounded-lg border border-[var(--card-border)] p-3">
                  <div className="text-[10px] uppercase text-[var(--text-muted)]">Debit Note</div>
                  <div className="font-bold text-[var(--text-primary)] mt-1">
                    {selectedNote.noteNumber}
                  </div>
                  <div className="text-xs text-[var(--text-muted)] mt-1">
                    Date: {formatDate(selectedNote.date)}
                  </div>
                  <div className="text-xs text-[var(--text-muted)] mt-1">
                    Status: {selectedNote.status}
                  </div>
                </div>
                <div className="rounded-lg border border-[var(--card-border)] p-3">
                  <div className="text-[10px] uppercase text-[var(--text-muted)]">Purchase</div>
                  <div className="font-bold text-[var(--text-primary)] mt-1">
                    {selectedNote?.purchase?.number || '-'}
                  </div>
                  <div className="text-xs text-[var(--text-muted)] mt-1">
                    Purchase Date: {formatDate(selectedNote?.purchase?.date)}
                  </div>
                  <div className="text-xs text-[var(--text-muted)] mt-1">
                    Purchase Status: {selectedNote?.purchase?.status || '-'}
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-[var(--card-border)] p-3">
                <div className="text-[10px] uppercase text-[var(--text-muted)]">Supplier</div>
                <div className="mt-1 font-semibold text-[var(--text-primary)]">
                  {selectedNote?.supplier?.name || '-'}
                </div>
                <div className="text-xs text-[var(--text-muted)] mt-1">
                  {selectedNote?.supplier?.phone || '-'} | {selectedNote?.supplier?.email || '-'}
                </div>
              </div>

              <div className="rounded-lg border border-[var(--card-border)] p-3">
                <div className="text-[10px] uppercase text-[var(--text-muted)]">Reason</div>
                <div className="mt-1 text-sm text-[var(--text-primary)]">
                  {selectedNote.reason || '-'}
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="rounded-lg border border-[var(--card-border)] p-3">
                  <div className="text-[10px] uppercase text-[var(--text-muted)]">Subtotal</div>
                  <div className="font-bold mt-1">{formatMoney(selectedNote.subtotal)}</div>
                </div>
                <div className="rounded-lg border border-[var(--card-border)] p-3">
                  <div className="text-[10px] uppercase text-[var(--text-muted)]">GST</div>
                  <div className="font-bold mt-1">{formatMoney(selectedNote.gstAmount)}</div>
                </div>
                <div className="rounded-lg border border-[var(--card-border)] p-3">
                  <div className="text-[10px] uppercase text-[var(--text-muted)]">Total</div>
                  <div className="font-bold mt-1">{formatMoney(selectedNote.totalAmount)}</div>
                </div>
                <div className="rounded-lg border border-[var(--card-border)] p-3">
                  <div className="text-[10px] uppercase text-[var(--text-muted)]">Settlement</div>
                  <div className="font-bold mt-1">{settlementLabel(selectedNote.settlementType)}</div>
                </div>
              </div>

              <div className="rounded-lg border border-[var(--card-border)] p-3">
                <div className="text-[10px] uppercase text-[var(--text-muted)] mb-2">Items</div>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {(selectedNote.items || []).length === 0 ? (
                    <div className="text-xs text-[var(--text-muted)]">No line items.</div>
                  ) : (
                    selectedNote.items.map((item: any) => (
                      <div
                        key={item.id}
                        className="rounded-md border border-[var(--card-border)] p-2 text-xs"
                      >
                        <div className="font-semibold text-[var(--text-primary)]">
                          {item.description || item.productName || 'Item'}
                        </div>
                        <div className="text-[var(--text-muted)] mt-1">
                          Qty {item.qty} x {formatMoney(item.rate)} | GST {item.gstRate}% | Amount{' '}
                          {formatMoney(item.amount)}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-lg border border-[var(--card-border)] p-3">
                  <div className="text-[10px] uppercase text-[var(--text-muted)] mb-2">Increase In Dues (or Added Back)</div>
                  {(selectedNote.refunds || []).length === 0 ? (
                    <div className="text-xs text-[var(--text-muted)]">No dues added back.</div>
                  ) : (
                    <div className="space-y-2">
                      {selectedNote.refunds.map((row: any) => (
                        <div key={row.id} className="text-xs text-[var(--text-primary)]">
                          {formatDate(row.date)} | {row.mode} | {formatMoney(row.amount)}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div className="rounded-lg border border-[var(--card-border)] p-3">
                  <div className="text-[10px] uppercase text-[var(--text-muted)] mb-2">
                    Adjustments / Carry Credit
                  </div>
                  {(selectedNote.adjustments || []).length === 0 ? (
                    <div className="text-xs text-[var(--text-muted)]">No due adjustments.</div>
                  ) : (
                    <div className="space-y-2">
                      {selectedNote.adjustments.map((row: any) => (
                        <div key={row.id} className="text-xs text-[var(--text-primary)]">
                          {row.purchaseNumber || '-'} | {formatMoney(row.amount)}
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="text-xs text-[var(--text-muted)] mt-3">
                    Carry Credit: {formatMoney(selectedNote?.supplierCredit?.balanceAmount || 0)}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </PortalModal>
    </div>
  );
}
