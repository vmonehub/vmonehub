export type PaymentBankDetails = {
    bankAccountName: string;
    bankAccountNumber: string;
    bankIFSC: string;
    bankName: string;
    bankBranch: string;
};

export type PaymentProfile = {
    upiId: string;
    upiPayeeName: string;
    upiQrEnabled: boolean;
    bankDetails: PaymentBankDetails;
    isUpiComplete: boolean;
    isBankDetailsComplete: boolean;
    source: 'BRANCH' | 'TENANT' | 'NONE';
    hasActionRequired: boolean;
};

const toRecord = (value: unknown): Record<string, unknown> =>
    value && typeof value === 'object' && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : {};

const normalizeText = (value: unknown) => String(value || '').trim();

export const normalizeUpiId = (value: unknown) =>
    normalizeText(value).replace(/\s+/g, '').toLowerCase();

export const isValidUpiId = (value: unknown) => {
    const upiId = normalizeUpiId(value);
    if (!upiId) return false;
    if (!upiId.includes('@')) return false;
    const [handle, provider] = upiId.split('@');
    return Boolean(handle && provider);
};

export const normalizePaymentBankDetails = (
    value: unknown,
): PaymentBankDetails => {
    const raw = toRecord(value);
    return {
        bankAccountName: normalizeText(raw.bankAccountName ?? raw.accountName),
        bankAccountNumber: normalizeText(raw.bankAccountNumber ?? raw.accountNumber),
        bankIFSC: normalizeText(raw.bankIFSC ?? raw.ifscCode).toUpperCase(),
        bankName: normalizeText(raw.bankName),
        bankBranch: normalizeText(raw.bankBranch ?? raw.branchName),
    };
};

export const isBankDetailsComplete = (bankDetails: PaymentBankDetails) =>
    Boolean(
        bankDetails.bankAccountName
        && bankDetails.bankAccountNumber
        && bankDetails.bankIFSC
        && bankDetails.bankName
        && bankDetails.bankBranch,
    );

export const normalizePaymentProfile = (
    value: unknown,
    fallbackPayeeName = '',
): PaymentProfile => {
    const raw = toRecord(value);
    const bankDetails = normalizePaymentBankDetails(
        raw.bankDetails || raw.bank || value,
    );
    const upiId = normalizeUpiId(raw.upiId);
    const isUpiComplete = isValidUpiId(upiId);
    const upiQrEnabledPreference = String(raw.upiQrEnabled || '')
        .trim()
        .toLowerCase() !== 'false';
    const upiQrEnabled = isUpiComplete && upiQrEnabledPreference;
    const resolvedSource = String(raw.source || '').toUpperCase();
    const source: PaymentProfile['source'] =
        resolvedSource === 'BRANCH'
            ? 'BRANCH'
            : resolvedSource === 'TENANT'
                ? 'TENANT'
                : 'NONE';
    const isBankComplete = isBankDetailsComplete(bankDetails);
    return {
        upiId,
        upiPayeeName: normalizeText(raw.upiPayeeName || fallbackPayeeName),
        upiQrEnabled,
        bankDetails,
        isUpiComplete,
        isBankDetailsComplete: isBankComplete,
        source,
        hasActionRequired: Boolean(
            raw.hasActionRequired
            ?? (!isBankComplete || (upiQrEnabled && !isUpiComplete)),
        ),
    };
};

export const toLegacyBankDetails = (bankDetails: PaymentBankDetails) => ({
    bankName: bankDetails.bankName,
    accountNumber: bankDetails.bankAccountNumber,
    ifscCode: bankDetails.bankIFSC,
    branchName: bankDetails.bankBranch,
});

export const buildUpiPaymentUrl = (params: {
    upiId: string;
    upiPayeeName?: string;
    amount?: number;
    invoiceNumber?: string;
}) => {
    const upiId = normalizeUpiId(params.upiId);
    if (!isValidUpiId(upiId)) return '';
    const query = new URLSearchParams();
    query.set('pa', upiId);
    if (params.upiPayeeName) query.set('pn', params.upiPayeeName);
    if (Number.isFinite(Number(params.amount)) && Number(params.amount) > 0) {
        query.set('am', Number(params.amount).toFixed(2));
    }
    query.set('cu', 'INR');
    if (params.invoiceNumber) {
        query.set('tn', `Invoice ${params.invoiceNumber}`);
    }
    return `upi://pay?${query.toString()}`;
};
