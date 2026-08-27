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
  settlementType: 'ALL' | 'REFUND' | 'ADJUST' | 'PARTIAL' | 'CREDIT';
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
  if (key === 'REFUND') return 'Refund';
  if (key === 'ADJUST') return 'Adjusted Due';
  if (key === 'PARTIAL') return 'Partial Due + Credit';
  if (key === 'CREDIT') return 'Customer Credit';
  return 'Not Settled';
};

const statusBadgeClass = (status: string) => {
  const key = String(status || '').toUpperCase();
  if (key === 'SETTLED') return 'bg-emerald-100 text-emerald-700';
  if (key === 'CANCELLED') return 'bg-rose-100 text-rose-700';
  return 'bg-amber-100 text-amber-700';
};

export default function CreditNoteRegisterPage() {
  const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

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

  const tryCreditNoteEndpoints = async (paths: string[], token: string) => {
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
      lastErrorMessage ||
        'Credit note API route not found. Please restart backend on latest code.',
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
      const { payload } = await tryCreditNoteEndpoints(
        [
          `/credit-note/register?${query}`,
          `/credit-note/list?${query}`,
          `/credit-notes/register?${query}`,
          `/credit-notes/list?${query}`,
        ],
        token,
      );

      const list = Array.isArray(payload?.items) ? payload.items : [];
      setRows(list);
      setSummary(payload?.summary || null);
      setTotalPages(Number(payload?.pagination?.totalPages || 1));
      setTotalRecords(Number(payload?.pagination?.total || list.length));
    } catch (error: any) {
      appNotify(String(error?.message || 'Failed to load credit note register.'), 'error');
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
      const { payload } = await tryCreditNoteEndpoints(
        [`/credit-note/view/${id}`, `/credit-notes/view/${id}`],
        token,
      );
      setSelectedNote(payload || null);
    } catch (error: any) {
      appNotify(String(error?.message || 'Failed to load credit note details.'), 'error');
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
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-base font-black text-[var(--text-primary)] leading-tight">Credit Note Register</h1>
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] mt-0.5">Track issued and settled credit notes with refund/adjust/credit outcomes.</p>
        </div>
        <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">
          {totalRecords} Records
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] p-3">
          <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Issued</div>
          <div className="mt-1 text-2xl font-black text-amber-600">{statusCounts.issued}</div>
        </div>
        <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] p-3">
          <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Settled</div>
          <div className="mt-1 text-2xl font-black text-[var(--primary)]">{statusCounts.settled}</div>
        </div>
        <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] p-3">
          <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Cancelled</div>
          <div className="mt-1 text-2xl font-black text-rose-600">{statusCounts.cancelled}</div>
        </div>
        <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] p-3">
          <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Total CN Amount</div>
          <div className="mt-1 text-base font-black text-[var(--text-primary)]">
            {formatMoney(summary?.totalAmount || 0)}
          </div>
        </div>
      </div>

      <div className="bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl p-3">
        <div className="flex flex-wrap gap-2 items-center">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" size={14} />
            <input
              value={draftFilters.search}
              onChange={(e) =>
                setDraftFilters((prev) => ({ ...prev, search: e.target.value }))
              }
              placeholder="Search CN #, invoice #, customer, reason..."
              className="w-full h-[42px] pl-9 pr-3 rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] text-sm font-medium text-[var(--text-primary)] outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--primary)]/10 transition-all"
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
            className="h-[42px] px-3 rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] text-sm font-medium text-[var(--text-primary)] outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--primary)]/10 transition-all"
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
            className="h-[42px] px-3 rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] text-sm font-medium text-[var(--text-primary)] outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--primary)]/10 transition-all"
          >
            <option value="ALL">All Settlements</option>
            <option value="REFUND">Refund</option>
            <option value="ADJUST">Adjusted Due</option>
            <option value="PARTIAL">Partial + Credit</option>
            <option value="CREDIT">Customer Credit</option>
          </select>

          <input
            type="date"
            value={draftFilters.startDate}
            onChange={(e) =>
              setDraftFilters((prev) => ({ ...prev, startDate: e.target.value }))
            }
            className="h-[42px] px-3 rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] text-sm font-medium text-[var(--text-primary)] outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--primary)]/10 transition-all"
          />

          <input
            type="date"
            value={draftFilters.endDate}
            onChange={(e) =>
              setDraftFilters((prev) => ({ ...prev, endDate: e.target.value }))
            }
            className="h-[42px] px-3 rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] text-sm font-medium text-[var(--text-primary)] outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--primary)]/10 transition-all"
          />

          <button onClick={clearFilters} className="hidden sm:flex items-center gap-1.5 h-9 px-4 rounded-lg border border-[var(--card-border)] bg-[var(--card-bg)] text-sm font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] transition-colors">
            Clear
          </button>
          <button onClick={applyFilters} className="flex items-center gap-1.5 h-9 px-5 rounded-lg bg-[var(--primary)] text-white text-sm font-black hover:bg-[var(--primary-hover)] transition-colors shadow-sm">
            <Filter size={14} /> Apply Filters
          </button>
        </div>
      </div>

      <GlassCard className="overflow-auto">
        <GlassTable
          isLoading={loading}
          emptyMessage="No credit notes found for selected filters."
          data={rows}
          columns={[
            {
              header: 'Date',
              render: (r: any) => formatDate(r.date),
            },
            {
              header: 'CN #',
              render: (r: any) => (
                <div className="font-mono text-xs font-bold text-[var(--text-primary)]">
                  {r.noteNumber || r.id}
                </div>
              ),
            },
            {
              header: 'Invoice',
              render: (r: any) => (
                <div className="text-xs">
                  <div className="font-bold text-[var(--text-primary)]">{r?.invoice?.number || '-'}</div>
                  <div className="text-[var(--text-muted)]">{formatDate(r?.invoice?.date)}</div>
                </div>
              ),
            },
            {
              header: 'Customer',
              render: (r: any) => (
                <div className="text-xs">
                  <div className="font-semibold text-[var(--text-primary)]">{r?.customer?.name || '-'}</div>
                  <div className="text-[var(--text-muted)]">{r?.customer?.phone || '-'}</div>
                </div>
              ),
            },
            {
              header: 'Reason',
              render: (r: any) => (
                <span className="text-xs text-[var(--text-muted)] line-clamp-2 max-w-[220px]">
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
                  className={`px-2 py-0.5 rounded text-caption font-bold uppercase ${statusBadgeClass(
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
                  <div className="text-caption text-[var(--text-muted)]">GST {formatMoney(r.gstAmount)}</div>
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
                    className="p-1.5 hover:bg-success/10 text-success rounded-lg transition-colors flex items-center gap-1"
                    title="View Credit Note"
                  >
                    <Eye size={16} />
                    <span className="text-caption font-bold uppercase">View</span>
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
        title="Credit Note Details"
      >
        <div className="p-6 space-y-4">
          {viewLoading ? (
            <div className="py-10 text-center text-sm text-[var(--text-muted)]">
              Loading credit note details...
            </div>
          ) : !selectedNote ? (
            <div className="py-10 text-center text-sm text-[var(--text-muted)]">
              Credit note not available.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                <div className="rounded-lg border border-[var(--card-border)] p-3">
                  <div className="text-caption uppercase text-[var(--text-muted)]">Credit Note</div>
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
                  <div className="text-caption uppercase text-[var(--text-muted)]">Invoice</div>
                  <div className="font-bold text-[var(--text-primary)] mt-1">
                    {selectedNote?.invoice?.number || '-'}
                  </div>
                  <div className="text-xs text-[var(--text-muted)] mt-1">
                    Invoice Date: {formatDate(selectedNote?.invoice?.date)}
                  </div>
                  <div className="text-xs text-[var(--text-muted)] mt-1">
                    Invoice Status: {selectedNote?.invoice?.status || '-'}
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-[var(--card-border)] p-3">
                <div className="text-caption uppercase text-[var(--text-muted)]">Customer</div>
                <div className="mt-1 font-semibold text-[var(--text-primary)]">
                  {selectedNote?.customer?.name || '-'}
                </div>
                <div className="text-xs text-[var(--text-muted)] mt-1">
                  {selectedNote?.customer?.phone || '-'} | {selectedNote?.customer?.email || '-'}
                </div>
              </div>

              <div className="rounded-lg border border-[var(--card-border)] p-3">
                <div className="text-caption uppercase text-[var(--text-muted)]">Reason</div>
                <div className="mt-1 text-sm text-[var(--text-primary)]">
                  {selectedNote.reason || '-'}
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="rounded-lg border border-[var(--card-border)] p-3">
                  <div className="text-caption uppercase text-[var(--text-muted)]">Subtotal</div>
                  <div className="font-bold mt-1">{formatMoney(selectedNote.subtotal)}</div>
                </div>
                <div className="rounded-lg border border-[var(--card-border)] p-3">
                  <div className="text-caption uppercase text-[var(--text-muted)]">GST</div>
                  <div className="font-bold mt-1">{formatMoney(selectedNote.gstAmount)}</div>
                </div>
                <div className="rounded-lg border border-[var(--card-border)] p-3">
                  <div className="text-caption uppercase text-[var(--text-muted)]">Total</div>
                  <div className="font-bold mt-1">{formatMoney(selectedNote.totalAmount)}</div>
                </div>
                <div className="rounded-lg border border-[var(--card-border)] p-3">
                  <div className="text-caption uppercase text-[var(--text-muted)]">Settlement</div>
                  <div className="font-bold mt-1">{settlementLabel(selectedNote.settlementType)}</div>
                </div>
              </div>

              <div className="rounded-lg border border-[var(--card-border)] p-3">
                <div className="text-caption uppercase text-[var(--text-muted)] mb-2">Items</div>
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
                  <div className="text-caption uppercase text-[var(--text-muted)] mb-2">Refunds</div>
                  {(selectedNote.refunds || []).length === 0 ? (
                    <div className="text-xs text-[var(--text-muted)]">No refunds.</div>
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
                  <div className="text-caption uppercase text-[var(--text-muted)] mb-2">
                    Adjustments / Carry Credit
                  </div>
                  {(selectedNote.adjustments || []).length === 0 ? (
                    <div className="text-xs text-[var(--text-muted)]">No due adjustments.</div>
                  ) : (
                    <div className="space-y-2">
                      {selectedNote.adjustments.map((row: any) => (
                        <div key={row.id} className="text-xs text-[var(--text-primary)]">
                          {row.invoiceNumber || '-'} | {formatMoney(row.amount)}
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="text-xs text-[var(--text-muted)] mt-3">
                    Carry Credit: {formatMoney(selectedNote?.customerCredit?.balanceAmount || 0)}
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
