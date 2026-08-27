export type UserRole =
  | 'SUPER_ADMIN'
  | 'SALES_EXECUTIVE'
  | 'TENANT_ADMIN'
  | 'TENANT_USER'
  | 'TENANT_CA';

export type TenantStatus = 'ACTIVE' | 'SUSPENDED' | 'REMOVED' | 'PENDING';

export type SubscriptionStatus =
  | 'ACTIVE'
  | 'EXPIRED'
  | 'CANCELLED'
  | 'SUSPENDED'
  | 'TRIAL';

export type PaymentStatus =
  | 'PAID'
  | 'UNPAID'
  | 'PARTIAL'
  | 'OVERDUE';

export type InvoiceStatus =
  | 'DRAFT'
  | 'SENT'
  | 'PAID'
  | 'CANCELLED'
  | 'QUOTATION'
  | 'PROFORMA'
  | 'DELIVERY_CHALLAN';

export type TaxMode = 'GST' | 'NON_GST' | 'EXEMPT';

export type AppId =
  | 'billx'
  | 'taskx'
  | 'fleetx'
  | 'crmx'
  | 'hrx'
  | 'ticketx'
  | 'healthx'
  | 'propertyx';

export interface ProductConfig {
  id: AppId;
  name: string;
  description: string;
  subdomain: string;
  icon: string;
  status: 'active' | 'beta' | 'planned' | 'deprecated';
  requiredPlan?: string;
}

export const PRODUCTS: ProductConfig[] = [
  {
    id: 'billx',
    name: 'VM BillX',
    description: 'GST-compliant billing and invoicing',
    subdomain: 'billx',
    icon: 'receipt',
    status: 'active',
  },
  {
    id: 'taskx',
    name: 'VM TaskX',
    description: 'Task and project management',
    subdomain: 'taskx',
    icon: 'check-square',
    status: 'beta',
  },
  {
    id: 'fleetx',
    name: 'VM FleetX',
    description: 'Fleet tracking and management',
    subdomain: 'fleetx',
    icon: 'truck',
    status: 'planned',
  },
  {
    id: 'crmx',
    name: 'VM CRMx',
    description: 'Customer relationship management',
    subdomain: 'crmx',
    icon: 'users',
    status: 'planned',
  },
  {
    id: 'hrx',
    name: 'VM HRx',
    description: 'HR and payroll management',
    subdomain: 'hrx',
    icon: 'briefcase',
    status: 'planned',
  },
  {
    id: 'ticketx',
    name: 'VM TicketX',
    description: 'Support ticketing system',
    subdomain: 'ticketx',
    icon: 'ticket',
    status: 'planned',
  },
  {
    id: 'healthx',
    name: 'VM HealthX',
    description: 'Healthcare management',
    subdomain: 'healthx',
    icon: 'heart',
    status: 'planned',
  },
  {
    id: 'propertyx',
    name: 'VM PropertyX',
    description: 'Property listing and management',
    subdomain: 'propertyx',
    icon: 'home',
    status: 'planned',
  },
];

export function getProductById(id: AppId): ProductConfig | undefined {
  return PRODUCTS.find((p) => p.id === id);
}

export function getActiveProducts(): ProductConfig[] {
  return PRODUCTS.filter(
    (p) => p.status === 'active' || p.status === 'beta',
  );
}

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
