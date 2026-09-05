import { SetMetadata } from '@nestjs/common';

/**
 * require-product-context.decorator.ts
 *
 * Opt-in decorator that marks a controller or handler as requiring a resolved
 * product context. When present, ProductContextGuard will enforce product
 * resolution and entitlement validation.
 *
 * Usage — with explicit product code (recommended for fixed-product controllers):
 *
 *   @RequireProductContext('VMBILLX')
 *   @Controller('invoices')
 *   export class InvoicesController { ... }
 *
 * Usage — without code (guard resolves from URL :productCode param):
 *
 *   @RequireProductContext()
 *   @Controller('tenants/:tenantId/products/:productCode/resources')
 *   export class GenericProductController { ... }
 *
 * Routes without this decorator are NOT checked by ProductContextGuard,
 * ensuring existing routes and public endpoints remain completely unaffected.
 */
export const REQUIRE_PRODUCT_CONTEXT_KEY = 'REQUIRE_PRODUCT_CONTEXT';

/**
 * @param productCode Optional expected product code. When provided, used as
 *   a fallback if the URL does not contain a :productCode param. The URL
 *   param always takes precedence over this value.
 */
export const RequireProductContext = (productCode?: string) =>
  SetMetadata(REQUIRE_PRODUCT_CONTEXT_KEY, productCode ?? true);
