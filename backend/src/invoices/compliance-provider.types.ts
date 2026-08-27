export type ComplianceDocumentKind =
  | 'INV'
  | 'CN'
  | 'DN';

export type ComplianceProviderKind =
  | 'NIC'
  | 'GSP'
  | 'CUSTOM';

export type ComplianceAuthMode =
  | 'MANUAL'
  | 'API';

export interface ComplianceProviderConfig {
  provider: ComplianceProviderKind;
  authMode: ComplianceAuthMode;
  baseUrl?: string | null;
  clientId?: string | null;
  clientSecret?: string | null;
  username?: string | null;
  password?: string | null;
  gstin?: string | null;
  apiUser?: string | null;
  ipWhitelistLabel?: string | null;
}

export interface GenerateIrnInput {
  tenantId: string;
  invoiceId: string;
  documentType: ComplianceDocumentKind;
}

export interface GenerateIrnResult {
  irn: string;
  ackNo: string;
  ackDate?: string | null;
  signedQrCode?: string | null;
  rawResponse?: Record<string, unknown> | null;
}

export interface GenerateEwayBillInput {
  tenantId: string;
  invoiceId: string;
  documentType: ComplianceDocumentKind;
  byIrn?: boolean;
}

export interface GenerateEwayBillResult {
  ewayBillNo: string;
  ewayBillDate?: string | null;
  validUpto?: string | null;
  rawResponse?: Record<string, unknown> | null;
}

export interface ComplianceProviderAdapter {
  authenticate(config: ComplianceProviderConfig): Promise<void>;
  generateIrn(
    config: ComplianceProviderConfig,
    input: GenerateIrnInput,
  ): Promise<GenerateIrnResult>;
  cancelIrn(
    config: ComplianceProviderConfig,
    input: { tenantId: string; invoiceId: string; reason?: string | null },
  ): Promise<void>;
  generateEwayBill(
    config: ComplianceProviderConfig,
    input: GenerateEwayBillInput,
  ): Promise<GenerateEwayBillResult>;
  cancelEwayBill(
    config: ComplianceProviderConfig,
    input: { tenantId: string; invoiceId: string; reason?: string | null },
  ): Promise<void>;
  syncStatus(
    config: ComplianceProviderConfig,
    input: { tenantId: string; invoiceId: string },
  ): Promise<Record<string, unknown>>;
}
