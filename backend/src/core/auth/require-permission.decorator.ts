import { SetMetadata } from '@nestjs/common';

export const REQUIRE_PERMISSION_KEY = 'require_permission';

/**
 * Opt-in guard decorator that specifies the required permissions for an endpoint.
 * Multiple permissions use strict AND semantics (all must be granted).
 *
 * Permissions should be specified without the product namespace.
 * The PermissionGuard will automatically prepend the resolved product code.
 *
 * @example
 * \@RequirePermission('customers.read')
 * \@RequirePermission('customers.read', 'customers.update')
 */
export const RequirePermission = (...permissions: string[]) =>
  SetMetadata(REQUIRE_PERMISSION_KEY, permissions);
