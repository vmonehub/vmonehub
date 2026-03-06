'use client';

import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { buildUpiPaymentUrl, isValidUpiId } from '@/utils/paymentProfile';

type UpiQrBlockProps = {
    upiId?: string;
    upiPayeeName?: string;
    amount?: number;
    invoiceNumber?: string;
    compact?: boolean;
    className?: string;
};

export function UpiQrBlock({
    upiId = '',
    upiPayeeName = '',
    amount,
    invoiceNumber,
    compact = false,
    className = '',
}: UpiQrBlockProps) {
    const [qrCodeDataUrl, setQrCodeDataUrl] = useState('');
    const upiPaymentUrl = useMemo(
        () =>
            buildUpiPaymentUrl({
                upiId,
                upiPayeeName,
                amount,
                invoiceNumber,
            }),
        [amount, invoiceNumber, upiId, upiPayeeName],
    );

    useEffect(() => {
        let mounted = true;
        if (!upiPaymentUrl) {
            setQrCodeDataUrl('');
            return () => {
                mounted = false;
            };
        }

        QRCode.toDataURL(upiPaymentUrl, {
            margin: 1,
            width: compact ? 128 : 156,
            color: {
                dark: '#0f172a',
                light: '#ffffffff',
            },
        })
            .then((dataUrl) => {
                if (mounted) setQrCodeDataUrl(dataUrl);
            })
            .catch(() => {
                if (mounted) setQrCodeDataUrl('');
            });

        return () => {
            mounted = false;
        };
    }, [compact, upiPaymentUrl]);

    if (!isValidUpiId(upiId)) return null;

    return (
        <div
            className={`rounded-xl border border-[var(--card-border)] bg-[var(--bg-secondary)]/50 p-3 text-center ${className}`}
        >
            <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[var(--text-muted)]">
                Scan to Pay via UPI
            </p>
            <div className="mt-2 flex items-center justify-center">
                {qrCodeDataUrl ? (
                    <img
                        src={qrCodeDataUrl}
                        alt="UPI payment QR"
                        className={`${compact ? 'h-24 w-24' : 'h-32 w-32'} rounded-md border border-[var(--card-border)] bg-white p-1`}
                    />
                ) : (
                    <div
                        className={`${compact ? 'h-24 w-24' : 'h-32 w-32'} animate-pulse rounded-md border border-[var(--card-border)] bg-[var(--bg-secondary)]`}
                    />
                )}
            </div>
            <p className="mt-2 text-[11px] font-semibold text-[var(--text-primary)] break-all">
                {upiId}
            </p>
        </div>
    );
}
