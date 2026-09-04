type PaymentBankDetails = {
  bankAccountName: string;
  bankAccountNumber: string;
  bankIFSC: string;
  bankName: string;
  bankBranch: string;
};

export type ResolvedPaymentProfile = {
  upiId: string;
  upiPayeeName: string;
  upiQrEnabled: boolean;
  bankDetails: PaymentBankDetails;
  isUpiComplete: boolean;
  isBankDetailsComplete: boolean;
  source: 'BRANCH' | 'TENANT' | 'NONE';
};

type TenantPaymentConfig = {
  upiId: string;
  upiPayeeName: string;
  upiQrEnabled: boolean;
  bankDetails: PaymentBankDetails;
};

export type BranchPaymentConfig = {
  upiId?: string | null;
  upiPayeeName?: string | null;
  upiQrEnabled?: boolean | null;
  bankAccountName?: string | null;
  bankAccountNumber?: string | null;
  bankIFSC?: string | null;
  bankName?: string | null;
  bankBranch?: string | null;
};

const toRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

const normalizeText = (value: unknown) => String(value || '').trim();

const normalizeUpiId = (value: unknown) =>
  normalizeText(value).replace(/\s+/g, '').toLowerCase();

const normalizeBoolean = (value: unknown, fallback = true) => {
  if (typeof value === 'boolean') return value;
  const normalized = String(value || '')
    .trim()
    .toLowerCase();
  if (normalized === 'false' || normalized === '0' || normalized === 'no') {
    return false;
  }
  if (normalized === 'true' || normalized === '1' || normalized === 'yes') {
    return true;
  }
  return fallback;
};

const normalizeBankDetails = (raw: unknown): PaymentBankDetails => {
  const data = toRecord(raw);
  return {
    bankAccountName: normalizeText(
      data.bankAccountName ?? data.accountName ?? data.holderName,
    ),
    bankAccountNumber: normalizeText(
      data.bankAccountNumber ?? data.accountNumber,
    ),
    bankIFSC: normalizeText(data.bankIFSC ?? data.ifscCode).toUpperCase(),
    bankName: normalizeText(data.bankName),
    bankBranch: normalizeText(data.bankBranch ?? data.branchName),
  };
};

const mergeBankDetails = (
  primary: PaymentBankDetails,
  fallback: PaymentBankDetails,
): PaymentBankDetails => ({
  bankAccountName: primary.bankAccountName || fallback.bankAccountName,
  bankAccountNumber: primary.bankAccountNumber || fallback.bankAccountNumber,
  bankIFSC: primary.bankIFSC || fallback.bankIFSC,
  bankName: primary.bankName || fallback.bankName,
  bankBranch: primary.bankBranch || fallback.bankBranch,
});

const isValidUpiId = (value: string) => {
  if (!value) return false;
  if (!value.includes('@')) return false;
  const [user, handle] = value.split('@');
  return Boolean(user && handle);
};

const hasAnyBankField = (details: PaymentBankDetails) =>
  Boolean(
    details.bankAccountName ||
    details.bankAccountNumber ||
    details.bankIFSC ||
    details.bankName ||
    details.bankBranch,
  );

export const isBankDetailsComplete = (details: PaymentBankDetails) =>
  Boolean(
    details.bankAccountName &&
    details.bankAccountNumber &&
    details.bankIFSC &&
    details.bankName &&
    details.bankBranch,
  );

export const normalizeTenantPaymentConfig = (
  rawBusinessConfig: unknown,
  fallbackPayeeName = '',
): TenantPaymentConfig => {
  const config = toRecord(rawBusinessConfig);
  const paymentConfig = toRecord(config.payment);
  const legacyBankDetails = normalizeBankDetails(config.bankDetails);
  const paymentBankDetails = normalizeBankDetails(paymentConfig.bankDetails);

  const upiId = normalizeUpiId(paymentConfig.upiId ?? config.upiId);
  const upiPayeeName = normalizeText(
    paymentConfig.upiPayeeName ?? config.upiPayeeName,
  );
  const upiQrEnabled = normalizeBoolean(
    paymentConfig.upiQrEnabled ?? config.upiQrEnabled,
    true,
  );

  return {
    upiId,
    upiPayeeName: upiPayeeName || fallbackPayeeName,
    upiQrEnabled,
    bankDetails: mergeBankDetails(paymentBankDetails, legacyBankDetails),
  };
};

export const resolvePaymentProfile = (params: {
  tenantBusinessConfig?: unknown;
  branch?: BranchPaymentConfig | null;
  fallbackPayeeName?: string;
}): ResolvedPaymentProfile => {
  const tenant = normalizeTenantPaymentConfig(
    params.tenantBusinessConfig,
    params.fallbackPayeeName || '',
  );
  const branch = params.branch;

  const branchUpiId = normalizeUpiId(branch?.upiId);
  const hasBranchUpi = Boolean(branchUpiId);

  const effectiveUpiId = hasBranchUpi ? branchUpiId : tenant.upiId;
  const effectivePayeeName = normalizeText(
    hasBranchUpi
      ? branch?.upiPayeeName || tenant.upiPayeeName || params.fallbackPayeeName
      : tenant.upiPayeeName || params.fallbackPayeeName,
  );

  const branchBankDetails: PaymentBankDetails = {
    bankAccountName: normalizeText(branch?.bankAccountName),
    bankAccountNumber: normalizeText(branch?.bankAccountNumber),
    bankIFSC: normalizeText(branch?.bankIFSC).toUpperCase(),
    bankName: normalizeText(branch?.bankName),
    bankBranch: normalizeText(branch?.bankBranch),
  };
  const hasBranchBank = hasAnyBankField(branchBankDetails);

  const effectiveBankDetails: PaymentBankDetails = {
    bankAccountName:
      branchBankDetails.bankAccountName || tenant.bankDetails.bankAccountName,
    bankAccountNumber:
      branchBankDetails.bankAccountNumber ||
      tenant.bankDetails.bankAccountNumber,
    bankIFSC: branchBankDetails.bankIFSC || tenant.bankDetails.bankIFSC,
    bankName: branchBankDetails.bankName || tenant.bankDetails.bankName,
    bankBranch: branchBankDetails.bankBranch || tenant.bankDetails.bankBranch,
  };

  const source =
    hasBranchUpi || hasBranchBank
      ? 'BRANCH'
      : hasAnyBankField(tenant.bankDetails) || tenant.upiId
        ? 'TENANT'
        : 'NONE';
  const isUpiComplete = isValidUpiId(effectiveUpiId);
  const qrEnabledPreference =
    branch?.upiQrEnabled === null || branch?.upiQrEnabled === undefined
      ? tenant.upiQrEnabled
      : normalizeBoolean(branch.upiQrEnabled, tenant.upiQrEnabled);

  return {
    upiId: effectiveUpiId,
    upiPayeeName: effectivePayeeName,
    upiQrEnabled: isUpiComplete ? qrEnabledPreference : false,
    bankDetails: effectiveBankDetails,
    isUpiComplete,
    isBankDetailsComplete: isBankDetailsComplete(effectiveBankDetails),
    source,
  };
};

export const resolveBranchOnlyPaymentProfile = (params: {
  branch?: BranchPaymentConfig | null;
  fallbackPayeeName?: string;
}): ResolvedPaymentProfile => {
  const branch = params.branch;
  const upiId = normalizeUpiId(branch?.upiId);
  const hasBranchUpi = Boolean(upiId);
  const upiPayeeName = normalizeText(
    branch?.upiPayeeName || params.fallbackPayeeName,
  );

  const bankDetails: PaymentBankDetails = {
    bankAccountName: normalizeText(branch?.bankAccountName),
    bankAccountNumber: normalizeText(branch?.bankAccountNumber),
    bankIFSC: normalizeText(branch?.bankIFSC).toUpperCase(),
    bankName: normalizeText(branch?.bankName),
    bankBranch: normalizeText(branch?.bankBranch),
  };
  const hasBranchBank = hasAnyBankField(bankDetails);
  const isUpiComplete = isValidUpiId(upiId);
  const qrEnabledPreference = normalizeBoolean(branch?.upiQrEnabled, false);

  return {
    upiId,
    upiPayeeName,
    upiQrEnabled: isUpiComplete ? qrEnabledPreference : false,
    bankDetails,
    isUpiComplete,
    isBankDetailsComplete: isBankDetailsComplete(bankDetails),
    source: hasBranchUpi || hasBranchBank ? 'BRANCH' : 'NONE',
  };
};

export const toLegacyBankDetails = (details: PaymentBankDetails) => ({
  bankName: details.bankName,
  accountNumber: details.bankAccountNumber,
  ifscCode: details.bankIFSC,
  branchName: details.bankBranch,
});
