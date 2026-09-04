import { SetMetadata } from '@nestjs/common';

/**
 * require-tenant-context.decorator.ts
 *
 * Opt-in decorator that marks a controller or handler as requiring a resolved
 * tenant context. When present, TenantContextGuard will enforce tenant
 * resolution and membership validation.
 *
 * Usage:
 *
 *   @Controller('customers')
 *   @RequireTenantContext()
 *   export class CustomersController { ... }
 *
 * Or per-handler:
 *
 *   @Get()
 *   @RequireTenantContext()
 *   list() { ... }
 *
 * Routes without this decorator are NOT checked by TenantContextGuard,
 * ensuring public endpoints remain unaffected.
 */
export const REQUIRE_TENANT_CONTEXT_KEY = 'REQUIRE_TENANT_CONTEXT';

export const RequireTenantContext = () =>
  SetMetadata(REQUIRE_TENANT_CONTEXT_KEY, true);
