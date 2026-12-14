# PHASE 7A: SECURITY, TENANT CONTEXT & AUTHORIZATION AUDIT

## 1. JWT Audit
**STATUS:** BLOCKER
**EVIDENCE:** `backend/src/core/auth/auth.service.ts` (lines 381-391)
**IMPACT:** The current JWT payload contains `tenantRolesById` which bakes product/tenant-level roles directly into the token. This violates the architecture rule that product access must not be in the JWT because it cannot be revoked before the token expires. Additionally, the JWT is completely missing the required `sessionId`.
**RECOMMENDATION:** Refactor `auth.service.ts` to strictly output: `userId`, `tenantIds`, `sessionId`, and `globalRole`. Remove `tenantRolesById`.

## 2. Tenant Context Audit
**STATUS:** BLOCKER
**EVIDENCE:** `backend/src/core/auth/jwt.strategy.ts` (lines 226-234)
**IMPACT:** The active tenant is currently resolved by falling back from the `X-Tenant-Id` header to the JWT payload `tenantId`. The routing parameter (`:tenantId` in the URL) is completely ignored by the global JWT strategy. This means even if we migrate to `/api/v1/tenants/:tenantId/...`, the backend will not enforce the URL's tenant constraint and will silently process the request based on the header.
**RECOMMENDATION:** Introduce a `TenantContextGuard` or middleware that extracts `:tenantId` from the URL, treats it as authoritative, and explicitly rejects requests if `X-Tenant-Id` is present but differs from the URL.

## 3. Proposed Canonical TenantContext
**STATUS:** WARNING
**RECOMMENDATION:** We must create a unified `TenantContext` interface:
```typescript
interface TenantContext {
  tenantId: string;
  userId: string;
  productCode?: string;
  source: 'route' | 'legacy';
}
```
**Implementation Choice:** `AsyncLocalStorage` (`SystemContext`) is already present but primarily used for Prisma fail-safes. The most robust and NestJS-idiomatic way to pass request-scoped context without heavy performance penalties is through **Request Augmentation** (e.g., attaching the context to `req.tenantContext` during an Auth/Tenant Guard).

## 4. Product Context Audit
**STATUS:** WARNING
**EVIDENCE:** `backend/src/core/auth/jwt.strategy.ts`
**IMPACT:** Product context is completely implicit based on the endpoint (e.g., `/customers` belongs to BillX). `ProductRegistryService` is injected into Auth but it is not dynamically validating a `productCode` from the route.
**RECOMMENDATION:** We must create a `ProductContextGuard` that extracts `:productCode` from the URL, validates it against the `ProductRegistryService`, and asserts the tenant holds an active entitlement.

## 5. Authorization Audit
**STATUS:** BLOCKER
**EVIDENCE:** `backend/prisma/schema.prisma`
**IMPACT:** The Prisma schema contains `TenantProductRole` (line 2903), but there is absolutely no `Permission` or `RolePermission` model in the database. Roles are defined as raw strings (e.g., "ADMIN"), and there is no granular permission engine backing the roles. 
**RECOMMENDATION:** We must implement a fundamental Role-Based Access Control (RBAC) structure mapping Roles to Permissions in the database, or explicitly defer granular permissions and rely strictly on Role checks (e.g. `['ADMIN', 'USER']`) at the controller level.

## 6. Subscription/Entitlement Architecture Status
**STATUS:** PASS
**EVIDENCE:** `backend/prisma/schema.prisma` (lines 2890-2900)
**IMPACT:** `PlatformSubscription`, `SubscriptionItem`, `Product`, and `ProductPlan` exist and are related correctly.

## 7. Prisma Tenant Isolation Coverage
**STATUS:** BLOCKER
**EVIDENCE:** `backend/src/core/prisma/prisma.service.ts`
**IMPACT:** The Prisma `$use` middleware correctly intercepts standard methods (`findMany`, `create`, `update`, etc.) but it CANNOT intercept raw SQL (`$queryRaw`, `$executeRaw`).
**RECOMMENDATION:** Audit the codebase for raw SQL queries to ensure they manually include `tenantId` filtering.

## 8. SystemContext Bypass Analysis
**STATUS:** WARNING
**EVIDENCE:** `backend/src/core/prisma/prisma.service.ts`
**IMPACT:** Any developer can invoke `SystemContext.run(() => {...})` in their service to completely bypass tenant isolation. While necessary for background workers, it is dangerous if misused in controllers.
**RECOMMENDATION:** Restrict `SystemContext` usage via ESLint rules or strict code review to ensure it is only used in trusted platform-level services.

## 9. Public API Security Classification
**STATUS:** PASS
**EVIDENCE:** `sales-public.controller.ts`, `invoices-public.controller.ts`, `waitlist.controller.ts`
**IMPACT:**
- `/sales-public/register-tenant`: PUBLIC (restricted by admin flag)
- `/invoices/public/:token`: PUBLIC + RESOURCE TOKEN
- `/public/waitlist`: PUBLIC
These are correctly isolated and do not expose tenant data unconditionally.

## 10. Controller Ownership Classification
**PLATFORM:** `/admin/system-alerts`
**CORE:** `/auth`, `/tenants`, `/subscriptions`, `/settings`, `/plans`, `/dashboard`, `/master`, `/system-alerts`, `/tenant-accounts`, `/notifications`
**PRODUCT (BILLX):** `/customers`, `/accounting`, `/ledger`, `/purchases`, `/gst`, `/suppliers`, `/sales`, `/stock-adjustment`, `/invoices`, `/expenses`, `/branch-inventory`, `/imports`, `/reports`, `/credit-note`, `/debit-note`, `/items`
**PRODUCT (TASKX):** `/tasks`, `/projects`, `/teams`, `/tasks/:taskId/comments`, `/task-custom-roles`
**PUBLIC:** `/sales-public`, `/invoices/public`, `/public/waitlist`

## 11. Suspicious / Non-Tenant-Scoped Controllers
**STATUS:** WARNING
**EVIDENCE:** `master-data.controller.ts`
**IMPACT:** Master Data (HSN, SAC, UQC) is completely decoupled from `tenantId`. This implies it is a global/platform dataset. If users can modify it, they modify it globally for all tenants, which could be a massive vulnerability.
**RECOMMENDATION:** Ensure only users with `GlobalRole.SUPER_ADMIN` can POST/PATCH/DELETE to `/master/...`.

## 12. Frontend Active-Tenant Resolution
**STATUS:** WARNING
**EVIDENCE:** `vmbillx/src/lib/auth/token.ts`, `vmbillx/src/context/PurchaseContext.tsx`, `vmbillx/src/app/portal/layout.tsx`
**IMPACT:** The frontend currently derives the active tenant by reading `localStorage.getItem('token')` and parsing the JWT locally, or maintaining local state (`activeTenantId`). The URLs are manually constructed throughout components (e.g., ``fetch(`${API_URL}/tenants/${tenantId}`)``). There is no centralized API client handling this reliably.
**RECOMMENDATION:** Create a shared API client.

## 13. Proposed Shared API Client Architecture
**RECOMMENDATION:** Do not implement yet.
```typescript
// packages/api-client/src/index.ts
export class VMOneApiClient {
  constructor(private readonly getToken: () => string) {}

  product(productCode: string, tenantId: string) {
    return new ProductClient(this.getToken, productCode, tenantId);
  }
}

class ProductClient {
  constructor(private getToken, private productCode, private tenantId) {}
  
  get customers() {
    return {
      list: () => this.fetch(`/api/v1/tenants/${this.tenantId}/products/${this.productCode}/customers`),
    };
  }
}
```

## 14. Customers POC Readiness
**STATUS:** BLOCKED
**IMPACT:** The POC cannot be executed securely yet because the backend JWT Strategy ignores the URL parameter, and the JWT payload structure is incorrect.
**REQUIRED CHANGES BEFORE POC:**
1. Fix JWT payload to remove product roles and include `sessionId`.
2. Implement `TenantContextGuard` to make the URL `:tenantId` authoritative.
3. Map out a temporary Role -> Permission structure, or confirm we rely solely on Role strings for now.

---
**PHASE 7A BLOCKED**
Architecture remains frozen until this review is approved and blockers are addressed.
