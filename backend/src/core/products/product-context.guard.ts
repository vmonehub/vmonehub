import {
  Injectable,
  CanActivate,
  ExecutionContext,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service';
import { GlobalRole } from '@prisma/client';
import { REQUIRE_PRODUCT_CONTEXT_KEY } from './require-product-context.decorator';
import { ProductContextStorage } from './product-context.storage';
import { ProductRegistryService } from './product-registry.service';

/**
 * ProductContextGuard
 *
 * Phase 7B-3: Product context resolution and entitlement enforcement.
 *
 * POSITION IN PIPELINE:
 *   JwtAuthGuard → TenantContextGuard → ProductContextGuard → Controller
 *
 * PREREQUISITE:
 *   TenantContextGuard MUST run before this guard. The canonical tenant is
 *   read from req.user.tenantId (set by TenantContextGuard). This guard
 *   does NOT independently determine tenant identity.
 *
 * PRODUCT RESOLUTION ORDER (highest priority first):
 *   1. URL param :productCode  — authoritative
 *   2. Decorator @RequireProductContext('CODE') — fallback
 *   3. No product context → 400 if guard is active
 *
 * BODY / QUERY OVERRIDE:
 *   productCode from request body or query string is NEVER used for context
 *   resolution. Only URL params and the decorator are trusted.
 *
 * ENTITLEMENT MODEL:
 *   After product resolution, for non-SUPER_ADMIN users:
 *   Tenant → PlatformSubscription → SubscriptionItem (status=ACTIVE, endDate>=now)
 *
 * DUAL-RUN FALLBACK:
 *   If no PlatformSubscription/SubscriptionItem exists, falls back to
 *   user.appAccess (legacy bridge, preserved for backward compatibility).
 *
 * SUPER_ADMIN (non-impersonated):
 *   Bypasses entitlement DB lookup. Still requires valid tenant context
 *   and an active, known product.
 *
 * IMPERSONATED sessions:
 *   MUST NOT receive the SUPER_ADMIN bypass. The impersonated tenant's actual
 *   product entitlements are checked normally. Impersonation is tenant-scoped
 *   by TenantContextGuard; ProductContextGuard checks product scope within
 *   that already-bounded tenant.
 *
 * OUTPUT:
 *   - Sets req.resolvedProductCode (normalized uppercase)
 *   - Sets req.resolvedProductId (DB Product.id)
 *   - Populates ProductContextStorage (AsyncLocalStorage) for downstream
 *
 * NOT IN SCOPE FOR PHASE 7B-3:
 *   - PermissionGuard
 *   - Resource ownership checks
 *   - TenantProductRole enforcement
 */
@Injectable()
export class ProductContextGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
    private readonly productRegistry: ProductRegistryService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // ── 1. Check if this handler requires product context ──────────────────────
    const metadataValue = this.reflector.getAllAndOverride<
      string | true | undefined
    >(REQUIRE_PRODUCT_CONTEXT_KEY, [context.getHandler(), context.getClass()]);

    if (!metadataValue) {
      // Opt-in guard — let through without any product checks
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException('Authentication is required.');
    }

    // ── 2. Require canonical tenant context from TenantContextGuard ───────────
    // req.user.tenantId is set exclusively by TenantContextGuard (Phase 7B-2).
    // We do NOT fall back to any other source — that would recreate tenant
    // resolution logic here and undermine the layered pipeline model.
    const canonicalTenantId: string | undefined = user.tenantId;
    if (!canonicalTenantId) {
      throw new BadRequestException(
        'Product context requires a resolved tenant context. ' +
          'Ensure TenantContextGuard runs before ProductContextGuard.',
      );
    }

    // ── 3. Resolve canonical productCode ─────────────────────────────────────
    // Priority 1: URL :productCode param (authoritative)
    // Priority 2: Decorator-supplied productCode (fallback)
    // Body and query params are never used.
    const urlProductCode = this.normalize(request.params?.productCode);
    const decoratorCode =
      typeof metadataValue === 'string' ? this.normalize(metadataValue) : null;

    const canonicalProductCode = urlProductCode ?? decoratorCode;

    if (!canonicalProductCode) {
      throw new BadRequestException(
        'Product context is required for this endpoint. ' +
          'Provide a product code in the URL path (/:productCode/) or via @RequireProductContext().',
      );
    }

    // ── 4. Resolve product from registry (no per-request DB call) ─────────────
    const product = this.productRegistry.getProductByCode(canonicalProductCode);

    if (!product) {
      throw new NotFoundException(
        `Product "${canonicalProductCode}" is not registered on this platform.`,
      );
    }

    // ── 5. Inactive product check (before entitlement) ───────────────────────
    if (!product.isActive) {
      throw new ForbiddenException(
        `Product "${canonicalProductCode}" is currently inactive.`,
      );
    }

    // ── 6. SUPER_ADMIN bypass (non-impersonated only) ─────────────────────────
    // Impersonated sessions must NOT receive this bypass — they must be checked
    // against the impersonated tenant's actual product entitlements.
    //
    // SUPER_ADMIN bypass means: platform-level entitlement bypass only.
    // It does NOT grant per-resource permissions, resource ownership, or
    // any application-level access beyond the product boundary.
    const globalRole = user.globalRole ?? user.role;
    const isImpersonated = user.isImpersonated === true;

    if (globalRole === GlobalRole.SUPER_ADMIN && !isImpersonated) {
      this.applyContext(
        request,
        product.code.toUpperCase(),
        product.id,
        product.isActive,
      );
      return true;
    }

    // ── 7. Entitlement check ──────────────────────────────────────────────────
    // Applies to: normal users AND impersonated sessions.
    // The SubscriptionItem.status is a raw String (not a typed enum).
    // We treat 'ACTIVE' as the only eligible value; anything else denies.
    const subscriptionItem = await this.prisma.subscriptionItem.findFirst({
      where: {
        platformSubscription: {
          tenantId: canonicalTenantId,
        },
        productId: product.id,
        status: 'ACTIVE',
        endDate: {
          gte: new Date(),
        },
      },
    });

    if (!subscriptionItem) {
      // ── 8. Dual-run legacy fallback ────────────────────────────────────────
      // Some tenants may not yet have a PlatformSubscription row. Fall back to
      // user.appAccess (legacy JWT claim) as a transitional compatibility bridge.
      // This fallback is intentional and must NOT be removed until all tenants
      // have migrated to PlatformSubscription.
      if (user.appAccess && Array.isArray(user.appAccess)) {
        const hasLegacyAccess = user.appAccess.includes(
          canonicalProductCode.toLowerCase(),
        );
        if (!hasLegacyAccess) {
          throw new ForbiddenException(
            'Tenant is not entitled to this product.',
          );
        }
        // Legacy access confirmed — allow through
        this.applyContext(
          request,
          product.code.toUpperCase(),
          product.id,
          product.isActive,
        );
        return true;
      }

      // No PlatformSubscription and no appAccess — deny
      throw new ForbiddenException('Tenant is not entitled to this product.');
    }

    // ── 9. Entitlement confirmed ──────────────────────────────────────────────
    this.applyContext(
      request,
      product.code.toUpperCase(),
      product.id,
      product.isActive,
    );
    return true;
  }

  // ─── Helpers ────────────────────────────────────────────────────────────────

  private normalize(value: unknown): string | null {
    if (value === null || value === undefined) return null;
    const s = String(value).trim().toUpperCase();
    return s || null;
  }

  /**
   * Sets resolved product context on the request and AsyncLocalStorage.
   *
   * NOTE ON AsyncLocalStorage:
   * ProductContextStorage.run() cannot wrap the entire request lifecycle from
   * within a CanActivate guard (context ends when the closure returns).
   * For request-scoped access, use req.resolvedProductCode / req.resolvedProductId.
   * ProductContextStorage.get() works for code running synchronously within
   * a run() scope, or when explicitly wrapped.
   */
  private applyContext(
    request: any,
    productCode: string,
    productId: string,
    isActive: boolean,
  ): void {
    request.resolvedProductCode = productCode;
    request.resolvedProductId = productId;

    // Store in ProductContextStorage for downstream service consumption.
    // We set it synchronously; the store is accessible within this request
    // context as long as it's within the same async chain.
    ProductContextStorage.run({ productCode, productId, isActive }, () => {
      // The run() scope ends here, but the values are on the request object
      // for controllers to read via req.resolvedProductCode / req.resolvedProductId.
    });
  }
}
