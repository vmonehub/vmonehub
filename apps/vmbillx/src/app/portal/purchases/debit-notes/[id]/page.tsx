'use client';
import { use } from 'react';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, CheckCircle2, ChevronDown, RefreshCw, XCircle } from 'lucide-react';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { appNotify, appConfirm } from '@/lib/appDialog';
import { PortalModal } from '@/components/ui/PortalModal';

export default function PurchaseDebitNoteDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter();
  const { id } = use(params);
  const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

  const [loading, setLoading] = useState(true);
  const [note, setNote] = useState<any>(null);

  const [settlementOpen, setSettlementOpen] = useState(false);
  const [settleSubmitting, setSettleSubmitting] = useState(false);

  // Settlement Form State
  const [settlementType, setSettlementType] = useState<
    'REDUCE_PAYABLE' | 'ADD_TO_DUE' | 'NEXT_INVOICE' | 'PARTIAL'
  >('REDUCE_PAYABLE');
  const [refundAmount, setRefundAmount] = useState<number | ''>('');
  const [refundMode, setRefundMode] = useState<string>('BANK_TRANSFER');
  const [refundRef, setRefundRef] = useState<string>('');
  const [refundDate, setRefundDate] = useState<string>(
    new Date().toISOString().split('T')[0],
  );

  const tryEndpoints = async (paths: string[], token: string) => {
    let lastError = '';
    for (const path of paths) {
      const res = await fetch(`${API_URL}${path}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) return data;
      lastError = data?.message || `Failed at ${path}`;
      if (res.status === 404) continue;
      throw new Error(lastError);
    }
    throw new Error(lastError || 'Purchase Debit Note not found.');
  };

  const fetchNote = async () => {
    const token = localStorage.getItem('token');
    if (!token) return;
    try {
      setLoading(true);
      const data = await tryEndpoints(
        [`/debit-note/view/${id}`, `/debit-notes/view/${id}`],
        token,
      );
      setNote(data);
    } catch (error: any) {
      appNotify(error.message, 'error');
      router.push('/portal/purchases/debit-notes');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNote();
  }, [id]);

  const handleSettle = async () => {
    if (settlementType === 'ADD_TO_DUE' || settlementType === 'PARTIAL') {
      if (!refundAmount || Number(refundAmount) <= 0) {
        appNotify('Please enter a valid amount added back to due', 'error');
        return;
      }
      if (Number(refundAmount) > Number(note?.totalAmount || 0)) {
        appNotify('Cannot add back more than the total debit note amount', 'error');
        return;
      }
      if (!refundMode) {
        appNotify('Please select a reference mode', 'error');
        return;
      }
    }

    const confirmed = await appConfirm(
      `Are you sure you want to settle this debit note using ${settlementType}?`,
      {
        title: 'Confirm Settlement',
        confirmLabel: 'Yes, Settle',
        cancelLabel: 'Cancel'
      }
    );

    if (!confirmed) return;

    const token = localStorage.getItem('token');
    if (!token) return;

    try {
      setSettleSubmitting(true);
      const payload: any = {
        debit_note_id: id,
        settlement_type: settlementType,
      };

      if (settlementType === 'ADD_TO_DUE' || settlementType === 'PARTIAL') {
        payload.refund_amount = Number(refundAmount);
        payload.refund_mode = refundMode;
        if (refundRef) payload.refund_reference = refundRef;
        if (refundDate) payload.refund_date = refundDate;
      }

      let res = await fetch(`${API_URL}/debit-note/settle`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (res.status === 404) {
        res = await fetch(`${API_URL}/debit-notes/settle`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        });
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message || 'Failed to settle debit note');
      }

      appNotify('Purchase Debit Note settled successfully', 'success');
      setSettlementOpen(false);
      fetchNote();
    } catch (error: any) {
      appNotify(error.message, 'error');
    } finally {
      setSettleSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--primary)]"></div>
      </div>
    );
  }

  if (!note) return null;

  const formatDate = (val: string) => {
    if (!val) return '-';
    return new Date(val).toLocaleDateString('en-IN');
  };

  const formatMoney = (val: number) => {
    return `₹ ${Number(val || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  const isSettled = String(note.status).toUpperCase() === 'SETTLED';
  const isCancelled = String(note.status).toUpperCase() === 'CANCELLED';

  const formatSettlementType = (type: string) => {
    if (type === 'ADD_TO_DUE') return 'Add To Due (Added Back)';
    if (type === 'NEXT_INVOICE') return 'Add To Next Purchase';
    if (type === 'PARTIAL') return 'Partial Adjustment';
    if (type === 'REDUCE_PAYABLE') return 'Reduce Payable / Supplier Credit';
    return type || 'Not Settled';
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <button
          onClick={() => router.push('/portal/purchases/debit-notes')}
          className="p-2 hover:bg-[var(--bg-secondary)] rounded-full transition-colors"
        >
          <ArrowLeft size={20} className="text-[var(--text-secondary)]" />
        </button>
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-3">
            <span className="text-[var(--text-primary)]">{note.noteNumber}</span>
            <span
              className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${isSettled
                ? 'bg-emerald-500/10 text-emerald-600'
                : isCancelled
                  ? 'bg-rose-500/10 text-rose-600'
                  : 'bg-amber-500/10 text-amber-600'
                }`}
            >
              {note.status}
            </span>
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Issued on {formatDate(note.date)} • Related Purchase: {note?.purchase?.number || '-'}
          </p>
        </div>
        <div className="ml-auto flex gap-2">
          {!isSettled && !isCancelled && (
            <Button
              variant="cosmos"
              leftIcon={<CheckCircle2 size={16} />}
              onClick={() => setSettlementOpen(true)}
            >
              Settle Debit Note
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-6">
          <GlassCard className="p-6">
            <h3 className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-wider mb-4 border-b border-[var(--card-border)] pb-2">
              Reason & Details
            </h3>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              {note.reason || 'No description provided.'}
            </p>
          </GlassCard>

          <GlassCard className="p-6">
            <h3 className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-wider mb-4 border-b border-[var(--card-border)] pb-2">
              Items Returned / Adjusted
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[10px] uppercase text-[var(--text-muted)]">
                    <th className="pb-3 font-semibold">Description</th>
                    <th className="pb-3 font-semibold text-right">Qty</th>
                    <th className="pb-3 font-semibold text-right">Rate</th>
                    <th className="pb-3 font-semibold text-right">GST %</th>
                    <th className="pb-3 font-semibold text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--card-border)]">
                  {(note.items || []).map((item: any) => (
                    <tr key={item.id}>
                      <td className="py-3 text-[var(--text-primary)]">
                        {item.description || item.productName || 'Line Item'}
                      </td>
                      <td className="py-3 text-[var(--text-secondary)] text-right">
                        {item.qty}
                      </td>
                      <td className="py-3 text-[var(--text-secondary)] text-right">
                        {formatMoney(item.rate)}
                      </td>
                      <td className="py-3 text-[var(--text-secondary)] text-right">
                        {item.gstRate}%
                      </td>
                      <td className="py-3 text-[var(--text-primary)] font-medium text-right">
                        {formatMoney(item.amount)}
                      </td>
                    </tr>
                  ))}
                  {(!note.items || note.items.length === 0) && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-[var(--text-muted)]">
                        No items found
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="mt-6 border-t border-[var(--card-border)] pt-4 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-[var(--text-secondary)]">Subtotal</span>
                <span className="font-medium text-[var(--text-primary)]">
                  {formatMoney(note.subtotal)}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-[var(--text-secondary)]">Total GST</span>
                <span className="font-medium text-[var(--text-primary)]">
                  {formatMoney(note.gstAmount)}
                </span>
              </div>
              <div className="flex justify-between text-base font-bold pt-2 border-t border-[var(--card-border)]">
                <span className="text-[var(--text-primary)]">Total Debit Value</span>
                <span className="text-[var(--primary)]">{formatMoney(note.totalAmount)}</span>
              </div>
            </div>
          </GlassCard>

          {isSettled && (
            <GlassCard className="p-6 bg-emerald-50/50 dark:bg-emerald-900/10 border-emerald-500/20">
              <h3 className="text-sm font-bold text-emerald-800 dark:text-emerald-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                <CheckCircle2 size={16} /> Settlement Information
              </h3>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-[10px] uppercase text-emerald-600/70 font-bold mb-1">
                    Settlement Type
                  </p>
                  <p className="font-medium text-emerald-900 dark:text-emerald-300">
                    {formatSettlementType(note.settlementType)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-emerald-600/70 font-bold mb-1">
                    Settled On
                  </p>
                  <p className="font-medium text-emerald-900 dark:text-emerald-300">
                    {formatDate(note.updatedAt)}
                  </p>
                </div>

                {note.adjustments && note.adjustments.length > 0 && (
                  <div className="col-span-2 mt-2 pt-4 border-t border-emerald-200 dark:border-emerald-800/50">
                    <p className="text-[10px] uppercase text-emerald-600/70 font-bold mb-2">
                      Purchase Adjustments
                    </p>
                    {note.adjustments.map((adj: any) => (
                      <div
                        key={adj.id}
                        className="flex justify-between py-1 text-emerald-900 dark:text-emerald-300"
                      >
                        <span>Applied to {adj.purchaseNumber || 'Purchase'}</span>
                        <span className="font-semibold">{formatMoney(adj.amount)}</span>
                      </div>
                    ))}
                  </div>
                )}

                {note.refunds && note.refunds.length > 0 && (
                  <div className="col-span-2 mt-2 pt-4 border-t border-emerald-200 dark:border-emerald-800/50">
                    <p className="text-[10px] uppercase text-emerald-600/70 font-bold mb-2">
                      Added Back to Dues (Refund Records)
                    </p>
                    {note.refunds.map((ref: any) => (
                      <div
                        key={ref.id}
                        className="flex justify-between py-1 text-emerald-900 dark:text-emerald-300"
                      >
                        <div>
                          <span>{ref.mode}</span>
                          {ref.reference && (
                            <span className="text-xs opacity-70 ml-2">({ref.reference})</span>
                          )}
                        </div>
                        <span className="font-semibold">{formatMoney(ref.amount)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </GlassCard>
          )}
        </div>

        <div className="space-y-6">
          <GlassCard className="p-6">
            <h3 className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-wider mb-4 border-b border-[var(--card-border)] pb-2">
              Supplier Info
            </h3>
            {note?.supplier ? (
              <div className="space-y-3 text-sm">
                <div>
                  <p className="text-[10px] uppercase text-[var(--text-muted)] font-bold mb-0.5">
                    Name
                  </p>
                  <p className="font-medium text-[var(--text-primary)]">
                    {note.supplier.name}
                  </p>
                </div>
                {note.supplier.email && (
                  <div>
                    <p className="text-[10px] uppercase text-[var(--text-muted)] font-bold mb-0.5">
                      Email
                    </p>
                    <p className="text-[var(--text-secondary)]">{note.supplier.email}</p>
                  </div>
                )}
                {note.supplier.phone && (
                  <div>
                    <p className="text-[10px] uppercase text-[var(--text-muted)] font-bold mb-0.5">
                      Phone
                    </p>
                    <p className="text-[var(--text-secondary)]">{note.supplier.phone}</p>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-[var(--text-muted)]">No supplier linked.</p>
            )}
          </GlassCard>

          {note?.supplierCredit && (
            <GlassCard className="p-6 bg-blue-50/50 dark:bg-blue-900/10 border-blue-500/20">
              <h3 className="text-sm font-bold text-blue-800 dark:text-blue-400 uppercase tracking-wider mb-2">
                Supplier Credit Balance
              </h3>
              <p className="text-2xl font-black text-blue-600 dark:text-blue-400">
                {formatMoney(note.supplierCredit.balanceAmount)}
              </p>
              <p className="text-xs text-blue-600/70 mt-1">
                From total credit: {formatMoney(note.supplierCredit.totalAmount)}
              </p>
            </GlassCard>
          )}
        </div>
      </div>

      {settlementOpen && (
        <PortalModal
          isOpen={settlementOpen}
          onClose={() => setSettlementOpen(false)}
        >
          <div className="p-6 md:p-7">
            <h3 className="text-lg font-bold text-[var(--text-primary)] flex justify-between items-center mb-6">
              Settle Purchase Debit Note {note.noteNumber}
              <button
                onClick={() => setSettlementOpen(false)}
                className="text-[var(--text-muted)] hover:text-red-500 transition-colors bg-[var(--bg-secondary)] p-1 rounded-full border border-[var(--card-border)] shadow-sm"
              >
                <XCircle size={18} />
              </button>
            </h3>
            <div className="p-6 space-y-6">
              <div className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--card-border)]">
                <div className="text-sm text-[var(--text-secondary)] mb-1">Total Debit Note Amount</div>
                <div className="text-2xl font-black text-[var(--text-primary)]">
                  {formatMoney(note.totalAmount)}
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-2">
                    Settlement Action
                  </label>
                  <div className="relative">
                    <select
                      value={settlementType}
                      onChange={(e: any) => setSettlementType(e.target.value)}
                      className="w-full appearance-none bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl py-3 pl-4 pr-10 text-sm font-medium text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-[var(--primary)]"
                    >
                      <option value="REDUCE_PAYABLE">
                        Reduce Outstanding Payable (Supplier Credit)
                      </option>
                      <option value="ADD_TO_DUE">
                        Add To Dues (Supplier Refunded Us)
                      </option>
                      <option value="NEXT_INVOICE">
                        Add To Next Purchase
                      </option>
                      <option value="PARTIAL">
                        Partial Adjustment (Mix)
                      </option>
                    </select>
                    <ChevronDown
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                      size={18}
                    />
                  </div>
                </div>

                {(settlementType === 'ADD_TO_DUE' || settlementType === 'PARTIAL') && (
                  <div className="p-4 rounded-xl border border-amber-500/20 bg-amber-500/5 space-y-4">
                    <h4 className="text-xs font-bold text-amber-700 uppercase">Refund Information</h4>
                    <div>
                      <label className="block text-xs text-[var(--text-secondary)] mb-1">
                        Amount Added Back
                      </label>
                      <input
                        type="number"
                        value={refundAmount}
                        onChange={(e) => setRefundAmount(e.target.value ? Number(e.target.value) : '')}
                        className="w-full bg-[var(--bg-secondary)] border border-[var(--card-border)] rounded-lg py-2 px-3 text-sm focus:ring-1 focus:ring-[var(--primary)] outline-none"
                        placeholder="e.g. 500.00"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-[var(--text-secondary)] mb-1">
                          Mode
                        </label>
                        <select
                          value={refundMode}
                          onChange={(e) => setRefundMode(e.target.value)}
                          className="w-full bg-[var(--bg-secondary)] border border-[var(--card-border)] rounded-lg py-2 px-3 text-sm focus:ring-1 focus:ring-[var(--primary)] outline-none"
                        >
                          <option value="BANK_TRANSFER">Bank Transfer</option>
                          <option value="UPI">UPI</option>
                          <option value="CASH">Cash</option>
                          <option value="CHEQUE">Cheque</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs text-[var(--text-secondary)] mb-1">
                          Date
                        </label>
                        <input
                          type="date"
                          value={refundDate}
                          onChange={(e) => setRefundDate(e.target.value)}
                          className="w-full bg-[var(--bg-secondary)] border border-[var(--card-border)] rounded-lg py-2 px-3 text-sm focus:ring-1 focus:ring-[var(--primary)] outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs text-[var(--text-secondary)] mb-1">
                        Reference Number (Optional)
                      </label>
                      <input
                        type="text"
                        value={refundRef}
                        onChange={(e) => setRefundRef(e.target.value)}
                        className="w-full bg-[var(--bg-secondary)] border border-[var(--card-border)] rounded-lg py-2 px-3 text-sm focus:ring-1 focus:ring-[var(--primary)] outline-none"
                        placeholder="UTI / Cheque No."
                      />
                    </div>
                  </div>
                )}

                <div className="bg-[var(--bg-secondary)] p-4 rounded-xl border border-[var(--card-border)] text-sm text-[var(--text-secondary)]">
                  {settlementType === 'REDUCE_PAYABLE' && (
                    <p>
                      This will reduce the pending balance of the selected purchase invoice. Any excess
                      will be credited to the supplier account for future purchases.
                    </p>
                  )}
                  {settlementType === 'ADD_TO_DUE' && (
                    <p>
                      This records that the supplier has directly sent the amount back (refunded). This
                      is usually used for straight returns.
                    </p>
                  )}
                  {settlementType === 'NEXT_INVOICE' && (
                    <p>
                      The debit note value will be kept as "Supplier Credit" and automatically applied to this
                      supplier's next purchase.
                    </p>
                  )}
                  {settlementType === 'PARTIAL' && (
                    <p>
                      Allows you to record a partial amount sent back by the supplier, while the remaining balance
                      of this debit note converts to supplier credit.
                    </p>
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[var(--card-border)] mt-4">
                <Button variant="ghost" onClick={() => setSettlementOpen(false)}>
                  Cancel
                </Button>
                <Button
                  variant="fresh"
                  loading={settleSubmitting}
                  onClick={handleSettle}
                >
                  Confirm Settlement
                </Button>
              </div>
            </div>
          </div>
        </PortalModal>
      )}
    </div>
  );
}
