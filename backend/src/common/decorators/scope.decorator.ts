/**
 * scope.decorator.ts
 *
 * Declarative decorator that sets the required AUTH_SCOPE
 * for ScopeGuard to enforce.
 *
 * @example
 * @Controller('admin/products')
 * @UseGuards(JwtAuthGuard, ScopeGuard)
 * @RequireScope(AUTH_SCOPE.PLATFORM)
 * export class ProductsAdminController { ... }
 */

import { SetMetadata } from '@nestjs/common';
import { AuthScopeValue, AUTH_SCOPE } from '../auth/types';

export const SCOPE_KEY = 'auth_scope';

export { AUTH_SCOPE };

export const RequireScope = (scope: AuthScopeValue) =>
  SetMetadata(SCOPE_KEY, scope);
