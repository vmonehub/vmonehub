'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { GlassCard } from '@/components/ui/GlassCard';
import { OriginalInvoiceDocument } from '@/components/invoices/OriginalInvoiceDocument';
import { printElementById } from '@/utils/print';
import { ShopProvider } from '@/context/ShopContext';

const PUBLIC_INVOICE_PRINT_ROOT_ID = 'public-invoice-print-root';

type PublicInvoicePayload = {
    invoice: any;
    shopDetails?: {
        name?: string;
        address?: string;
        gstin?: string;
        stateCode?: string;
        profileImageUrl?: string;
        bankDetails?: {
            bankName?: string;
            accountNumber?: string;
            ifscCode?: string;
            branchName?: string;
        };
        paymentProfile?: {
            upiId?: string;
            upiPayeeName?: string;
            upiQrEnabled?: boolean;
            bankDetails?: {
                bankAccountName?: string;
                bankAccountNumber?: string;
                bankIFSC?: string;
                bankName?: string;
                bankBranch?: string;
            };
        };
    };
    expiresAt?: string;
};

export default function SharedInvoicePage() {
    const params = useParams<{ token: string }>();
    const token = useMemo(() => {
        const raw = params?.token;
        if (Array.isArray(raw)) return raw[0] || '';
        return raw || '';
    }, [params]);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [payload, setPayload] = useState<PublicInvoicePayload | null>(null);

    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

    useEffect(() => {
        if (!token) {
            setError('Invalid invoice link.');
            setLoading(false);
            return;
        }

        const fetchInvoice = async () => {
            setLoading(true);
            try {
                const res = await fetch(`${API_URL}/invoices/public/${encodeURIComponent(token)}`);
                const data = await res.json().catch(() => ({}));
                if (!res.ok) {
                    const message = Array.isArray(data?.message)
                        ? data.message.join(', ')
                        : data?.message || 'Unable to open invoice link.';
                    throw new Error(message);
                }
                setPayload(data as PublicInvoicePayload);
            } catch (err: any) {
                setError(String(err?.message || 'Unable to open invoice link.'));
            } finally {
                setLoading(false);
            }
        };

        fetchInvoice();
    }, [API_URL, token]);

    const handlePrint = () => {
        const printed = printElementById(PUBLIC_INVOICE_PRINT_ROOT_ID, {
            title: `Invoice ${payload?.invoice?.number || ''}`,
        });
        if (!printed) {
            window.alert('Unable to generate print preview. Please retry.');
        }
    };

    return (
        <div className="min-h-[100dvh] flex flex-col flex-1 p-4 md:p-8 bg-[var(--bg-primary)]">
            <div className="max-w-5xl mx-auto space-y-4">
                <div className="flex items-center justify-between gap-3">
                    <div>
                        <h1 className="text-xl font-black text-[var(--text-primary)]">Shared Sales Invoice</h1>
                        {payload?.invoice?.number && (
                            <p className="text-xs text-[var(--text-secondary)] mt-1">Invoice #{payload.invoice.number}</p>
                        )}
                    </div>
                    {!loading && !error && (
                        <Button variant="cosmos" onClick={handlePrint}>
                            Print / Download PDF
                        </Button>
                    )}
                </div>

                {loading && (
                    <GlassCard className="p-8 text-center text-[var(--text-secondary)]">
                        Loading invoice...
                    </GlassCard>
                )}

                {!loading && error && (
                    <GlassCard className="p-8 text-center text-red-600">
                        {error}
                    </GlassCard>
                )}

                {!loading && !error && payload?.invoice && (
                    <div id={PUBLIC_INVOICE_PRINT_ROOT_ID}>
                        <ShopProvider>
                            <OriginalInvoiceDocument
                                invoice={payload.invoice}
                                shopDetailsOverride={payload.shopDetails || null}
                            />
                        </ShopProvider>
                    </div>
                )}
            </div>
        </div>
    );
}
