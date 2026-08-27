export type UserRole = 'SUPER_ADMIN' | 'SALES_EXECUTIVE' | 'TENANT_ADMIN' | 'TENANT_USER' | 'TENANT_CA';
export type TenantStatus = 'ACTIVE' | 'SUSPENDED' | 'REMOVED' | 'PENDING';
export type SubscriptionStatus = 'ACTIVE' | 'EXPIRED' | 'CANCELLED' | 'SUSPENDED' | 'TRIAL';
export type PaymentStatus = 'PAID' | 'UNPAID' | 'PARTIAL' | 'OVERDUE';
export type InvoiceStatus = 'DRAFT' | 'SENT' | 'PAID' | 'CANCELLED' | 'QUOTATION' | 'PROFORMA' | 'DELIVERY_CHALLAN';
export type TaxMode = 'GST' | 'NON_GST' | 'EXEMPT';
export type AppId = 'billx' | 'taskx' | 'fleetx' | 'crmx' | 'hrx' | 'ticketx' | 'healthx' | 'propertyx';
export interface ProductConfig {
    id: AppId;
    name: string;
    description: string;
    subdomain: string;
    icon: string;
    status: 'active' | 'beta' | 'planned' | 'deprecated';
    requiredPlan?: string;
}
export declare const PRODUCTS: ProductConfig[];
export declare function getProductById(id: AppId): ProductConfig | undefined;
export declare function getActiveProducts(): ProductConfig[];
export interface ApiResponse<T = unknown> {
    success: boolean;
    data?: T;
    error?: string;
    message?: string;
}
export interface PaginatedResponse<T> extends ApiResponse<T[]> {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
}
export interface AuthClaims {
    userId: string;
    tenantId: string;
    tenantIds: string[];
    role: UserRole;
    tenantRolesById?: Record<string, UserRole>;
    appAccess?: AppId[];
}
export declare enum LedgerCode {
    CASH_IN_HAND = "1000",
    BANK_ACCOUNT = "1010",
    ACCOUNTS_RECEIVABLE = "1100",
    INPUT_CGST = "1151",
    INPUT_SGST = "1152",
    INPUT_IGST = "1153",
    ACCOUNTS_PAYABLE = "2000",
    OUTPUT_CGST = "2101",
    OUTPUT_SGST = "2102",
    OUTPUT_IGST = "2103",
    OWNER_EQUITY = "3000",
    SALES = "4000",
    SALES_RETURNS = "4010",
    PURCHASES = "5000",
    PURCHASE_RETURNS = "5010",
    OFFICE_EXPENSES = "5100"
}
export type LedgerAccountType = 'ASSET' | 'LIABILITY' | 'EQUITY' | 'INCOME' | 'EXPENSE';
export type BankStatementDirection = 'DEBIT' | 'CREDIT';
export interface LedgerAccount {
    id: string;
    code: string;
    name: string;
    type: LedgerAccountType;
    category?: string;
    balance: number;
}
