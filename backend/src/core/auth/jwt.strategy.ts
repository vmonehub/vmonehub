// @ts-nocheck
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { Request } from 'express';
import { TenantStatus, GlobalRole, TenantRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ProductRegistryService } from '../products/product-registry.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private prisma: PrismaService,
    private productRegistry: ProductRegistryService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET || 'dev-jwt-secret-change-me',
      passReqToCallback: true,
    });
  }

  private normalizeTenantId(tenantId: unknown) {
    return String(tenantId || '').trim();
  }

  private pushTenantMembership(
    map: Map<
      string,
      {
        tenantId: string;
        status: TenantStatus;
        role: GlobalRole | TenantRole;
        branchId: string | null;
        isDefault: boolean;
      }
    >,
    row: {
      tenantId?: string | null;
      tenant?: { status: TenantStatus } | null;
      role: GlobalRole | TenantRole;
      branchId?: string | null;
      isDefault?: boolean;
    },
  ) {
    const tenantId = this.normalizeTenantId(row.tenantId);
    if (!tenantId || !row.tenant) return;

    const existing = map.get(tenantId);
    const productCode = row.tenant.subscription?.productCode;
    const products = productCode 
      ? [productCode.toLowerCase()] 
      : this.productRegistry.getDefaultProductCodes().map(c => c.toLowerCase());

    const next = {
      tenantId,
      status: row.tenant.status,
      role: row.role,
      branchId: row.branchId || null,
      isDefault: Boolean(row.isDefault),
      products,
    };

    if (!existing) {
      map.set(tenantId, next);
      return;
    }

    map.set(tenantId, {
      ...existing,
      ...next,
      isDefault: existing.isDefault || next.isDefault,
      branchId: existing.branchId || next.branchId || null,
    });
  }

  async validate(req: Request, payload: any) {
    if (process.env.DEBUG_AUTH_LOGS === 'true') {
      console.log('JWT Strategy payload:', {
        sub: payload?.sub,
        role: payload?.role,
        tenantId: payload?.tenantId ?? null,
        branchId: payload?.branchId ?? null,
        tenantIds: payload?.tenantIds ?? [],
      });
    }

    if (payload.isImpersonated) {
      // Impersonated tokens already contain the resolved TenantRole.ADMIN payload
      // and do not need their memberships resolved against the DB.
      return {
        id: payload.sub,
        userId: payload.sub,
        email: payload.username,
        role: payload.role,
        tenantId: payload.tenantId,
        branchId: payload.branchId,
        tenantIds: payload.tenantIds,
        tenantRolesById: payload.tenantRolesById,
        appAccess: Array.isArray(payload.appAccess) ? payload.appAccess : [],
        products: Array.isArray(payload.products) ? payload.products : [],
        globalAuth: true,
        isImpersonated: true,
      };
    }

    // Dynamic Database Validation to enforce immediate logout on deletion
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: {
        salesProfile: true,
        tenant: {
          select: {
            id: true,
            status: true,
            subscription: {
              select: {
                productCode: true,
                status: true,
              },
            },
          },
        },
        tenantMemberships: {
          include: {
            tenant: {
              select: {
                id: true,
                status: true,
                subscription: {
                  select: {
                    productCode: true,
                    status: true,
                  },
                },
              },
            },
          },
          orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
        },
      },
    });

    if (!user) {
      throw new UnauthorizedException('User account no longer exists.');
    }

    if (user.isActive === false) {
      throw new UnauthorizedException('Your account has been paused.');
    }

    // Check Sales Executive Status.
    // A SALES_EXECUTIVE MUST have an active salesProfile. If the profile is
    // missing, removed, or inactive, access is denied to prevent orphaned accounts
    // from authenticating.
    if (user.role === 'SALES_EXECUTIVE') {
      if (!user.salesProfile) {
        throw new UnauthorizedException(
          'Sales executive profile not found. Contact your administrator.',
        );
      }
      if (user.salesProfile.status === 'INACTIVE') {
        throw new UnauthorizedException('Your account is currently inactive.');
      }
      if (user.salesProfile.status === 'REMOVED') {
        throw new UnauthorizedException('Your account has been removed.');
      }
    }

    const membershipMap = new Map<
      string,
      {
        tenantId: string;
        status: TenantStatus;
        role: GlobalRole | TenantRole;
        branchId: string | null;
        isDefault: boolean;
        products: string[];
      }
    >();

    if (
      user.tenantId &&
      (user.role === TenantRole.ADMIN ||
        user.role === TenantRole.USER ||
        user.role === TenantRole.CA)
    ) {
      this.pushTenantMembership(membershipMap, {
        tenantId: user.tenantId,
        tenant: user.tenant || null,
        role: user.role,
        branchId: user.branchId || null,
        isDefault: true,
      });
    }

    for (const row of user.tenantMemberships || []) {
      this.pushTenantMembership(membershipMap, {
        tenantId: row.tenantId,
        tenant: row.tenant || null,
        role: row.role,
        branchId: row.branchId || null,
        isDefault: Boolean(row.isDefault),
      });
    }

    const allMemberships = Array.from(membershipMap.values());
    const activeMemberships = allMemberships.filter(
      (m) => m.status === TenantStatus.ACTIVE,
    );

    const isTenantRole =
      user.role === TenantRole.ADMIN ||
      user.role === TenantRole.USER ||
      user.role === TenantRole.CA;
    if (isTenantRole && activeMemberships.length === 0) {
      if (allMemberships.some((m) => m.status === TenantStatus.SUSPENDED)) {
        throw new UnauthorizedException(
          'All your tenant accounts are suspended.',
        );
      }
      throw new UnauthorizedException('No active tenant access found.');
    }

    const requestedTenantHeader = this.normalizeTenantId(
      req?.headers?.['x-tenant-id'],
    );
    const requestedTenantPayload = this.normalizeTenantId(payload?.tenantId);
    const requestedTenantId = requestedTenantHeader || requestedTenantPayload;

    let activeTenant =
      (requestedTenantId
        ? activeMemberships.find((m) => m.tenantId === requestedTenantId)
        : null) ||
      activeMemberships.find((m) => m.isDefault) ||
      activeMemberships.find(
        (m) => m.tenantId === this.normalizeTenantId(user.tenantId),
      ) ||
      activeMemberships[0] ||
      null;

    if (requestedTenantId && !activeTenant) {
      throw new UnauthorizedException(
        'You do not have access to the selected tenant.',
      );
    }

    const tenantIds = activeMemberships.map((m) => m.tenantId);
    const tenantRolesById: Record<string, string> = {};
    for (const membership of activeMemberships) {
      tenantRolesById[membership.tenantId] = membership.role;
    }

    const tenantProducts = Array.from(
      new Set(allMemberships.flatMap((m) => m.products || [])),
    );
    const appAccess = new Set<string>(['mobile']);
    if (user.role === GlobalRole.SUPER_ADMIN) appAccess.add('admin-panel');
    if (user.role === GlobalRole.SALES_EXECUTIVE) appAccess.add('sales-panel');
    tenantProducts.forEach((product) => appAccess.add(product));

    return {
      id: payload.sub, // Ensuring req.user.id exists for Controllers
      userId: payload.sub,
      email: payload.username || user.email,
      role: user.role,
      tenantId: activeTenant?.tenantId ?? null,
      branchId: activeTenant?.branchId ?? null,
      tenantIds,
      tenantRolesById,
      appAccess: Array.from(appAccess),
      products: activeTenant?.products || [],
      globalAuth: Boolean(payload?.globalAuth),
    };
  }
}
