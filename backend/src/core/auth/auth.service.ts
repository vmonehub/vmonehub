// @ts-nocheck
import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcrypt';
import {
  GlobalRole,
  TenantRole,
  SalesStatus,
  TenantStatus,
} from '@prisma/client';
import { MailService } from '../mail/mail.service';
import * as crypto from 'crypto';
import { ProductRegistryService } from '../products/product-registry.service';

type ForgotPasswordScope = 'sales' | 'tenant' | 'all';
type AuthPortal =
  'vmbillx' | 'vmtaskx' | 'admin-panel' | 'sales-panel' | 'mobile';

type ResolvedTenantContext = {
  tenantId: string;
  name: string;
  status: TenantStatus;
  role: GlobalRole | TenantRole;
  branchId: string | null;
  isDefault: boolean;
  products: string[];
};

type BuiltAuthContext = {
  activeTenantId: string | null;
  activeBranchId: string | null;
  activeTenantRole: GlobalRole | TenantRole | null;
  tenantIds: string[];
  tenantRolesById: Record<string, string>;
  tenants: ResolvedTenantContext[];
  appAccess: string[];
  products: string[];
};

import { SessionService } from './session.service';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private mailService: MailService,
    private productRegistry: ProductRegistryService,
    private sessionService: SessionService,
  ) {}

  private normalizeEmail(email: string) {
    return String(email || '')
      .trim()
      .toLowerCase();
  }

  private normalizeTenantId(tenantId: unknown) {
    return String(tenantId || '').trim();
  }

  /**
   * Validates password strength. Throws BadRequestException with a clear
   * message if the password does not meet the minimum security requirements.
   *
   * Rules:
   *  - Minimum 8 characters
   *  - At least 1 uppercase letter
   *  - At least 1 lowercase letter
   *  - At least 1 digit
   *  - At least 1 special character (e.g. @$!%*?&#)
   */
  private validatePasswordStrength(password: string): void {
    const pw = String(password || '');
    const errors: string[] = [];

    if (pw.length < 8) errors.push('at least 8 characters');
    if (!/[A-Z]/.test(pw)) errors.push('at least 1 uppercase letter');
    if (!/[a-z]/.test(pw)) errors.push('at least 1 lowercase letter');
    if (!/[0-9]/.test(pw)) errors.push('at least 1 number');
    if (!/[@$!%*?&#^()\-_=+\[\]{};:'",.<>/?|`~\\]/.test(pw))
      errors.push('at least 1 special character');

    if (errors.length > 0) {
      throw new BadRequestException(
        `Password must contain: ${errors.join(', ')}.`,
      );
    }
  }

  private resolvePortalAppAccess(
    role: GlobalRole | TenantRole,
    tenantProducts: string[] = [],
  ): string[] {
    const apps = new Set<string>(['mobile']);

    if (role === GlobalRole.SUPER_ADMIN) {
      apps.add('admin-panel');
    }

    if (role === GlobalRole.SALES_EXECUTIVE) {
      apps.add('sales-panel');
    }

    // Add all products available across the user's tenants
    tenantProducts.forEach((product) => apps.add(product));

    return Array.from(apps);
  }

  private resolveTenantProducts(productCode?: string): string[] {
    if (productCode) {
      return [productCode.toLowerCase()];
    }
    // Default fallback via central registry instead of hardcoding
    return this.productRegistry
      .getDefaultProductCodes()
      .map((c) => c.toLowerCase());
  }

  private async getUserForAuthByEmail(email: string) {
    const normalizedEmail = this.normalizeEmail(email);
    return this.prisma.user.findFirst({
      where: {
        email: {
          equals: normalizedEmail,
          mode: 'insensitive',
        },
      },
      include: {
        salesProfile: true,
        tenant: {
          select: {
            id: true,
            name: true,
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
                name: true,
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
  }

  private async getUserForAuthById(userId: string) {
    const id = String(userId || '').trim();
    if (!id) return null;

    return this.prisma.user.findUnique({
      where: { id },
      include: {
        salesProfile: true,
        tenant: {
          select: {
            id: true,
            name: true,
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
                name: true,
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
  }

  private pushTenantMembership(
    map: Map<string, ResolvedTenantContext>,
    membership: {
      tenantId: string | null | undefined;
      tenant?: {
        id: string;
        name: string;
        status: TenantStatus;
        subscription?: { productCode: string; status: string } | null;
      } | null;
      role: GlobalRole | TenantRole;
      branchId?: string | null;
      isDefault?: boolean;
    },
  ) {
    const tenantId = this.normalizeTenantId(membership.tenantId);
    if (!tenantId || !membership.tenant) return;

    const existing = map.get(tenantId);
    const productCode = membership.tenant.subscription?.productCode;
    const next: ResolvedTenantContext = {
      tenantId,
      name: membership.tenant.name,
      status: membership.tenant.status,
      role: membership.role,
      branchId: membership.branchId || null,
      isDefault: Boolean(membership.isDefault),
      products: this.resolveTenantProducts(productCode),
    };

    if (!existing) {
      map.set(tenantId, next);
      return;
    }

    // Preserve explicit default mapping and explicit branch preference.
    map.set(tenantId, {
      ...existing,
      ...next,
      isDefault: existing.isDefault || next.isDefault,
      branchId: existing.branchId || next.branchId || null,
    });
  }

  private buildAuthContextFromUser(
    user: any,
    options?: { preferredTenantId?: string | null },
  ): BuiltAuthContext {
    const role = user?.role as GlobalRole | TenantRole;
    const membershipMap = new Map<string, ResolvedTenantContext>();

    if (
      user?.tenantId &&
      (role === TenantRole.ADMIN ||
        role === TenantRole.USER ||
        role === TenantRole.CA)
    ) {
      this.pushTenantMembership(membershipMap, {
        tenantId: user.tenantId,
        tenant: user.tenant || null,
        role,
        branchId: user.branchId || null,
        isDefault: true,
      });
    }

    for (const row of user?.tenantMemberships || []) {
      this.pushTenantMembership(membershipMap, {
        tenantId: row.tenantId,
        tenant: row.tenant || null,
        role: row.role,
        branchId: row.branchId || null,
        isDefault: Boolean(row.isDefault),
      });
    }

    const tenants = Array.from(membershipMap.values());
    const activeTenants = tenants.filter(
      (t) => t.status === TenantStatus.ACTIVE,
    );
    const requestedTenantId = this.normalizeTenantId(
      options?.preferredTenantId,
    );

    let activeTenant: ResolvedTenantContext | null = null;
    if (requestedTenantId) {
      activeTenant =
        activeTenants.find((t) => t.tenantId === requestedTenantId) || null;
      if (!activeTenant) {
        const knownTenant = tenants.find(
          (t) => t.tenantId === requestedTenantId,
        );
        if (knownTenant) {
          throw new UnauthorizedException(
            knownTenant.status === TenantStatus.SUSPENDED
              ? 'Selected tenant is suspended.'
              : 'Selected tenant is removed.',
          );
        }
        throw new UnauthorizedException(
          'You do not have access to the selected tenant.',
        );
      }
    }

    if (!activeTenant) {
      activeTenant =
        activeTenants.find((t) => t.isDefault) ||
        activeTenants.find(
          (t) => t.tenantId === this.normalizeTenantId(user?.tenantId),
        ) ||
        activeTenants[0] ||
        null;
    }

    if (
      (role === TenantRole.ADMIN ||
        role === TenantRole.USER ||
        role === TenantRole.CA) &&
      !activeTenant
    ) {
      if (tenants.some((t) => t.status === TenantStatus.SUSPENDED)) {
        throw new UnauthorizedException(
          'All your tenant accounts are suspended. Please contact support.',
        );
      }
      if (tenants.some((t) => t.status === TenantStatus.REMOVED)) {
        throw new UnauthorizedException(
          'All your tenant accounts were removed. Please contact support.',
        );
      }
      throw new UnauthorizedException(
        'No active tenant access found for this account.',
      );
    }

    const tenantIds = activeTenants.map((t) => t.tenantId);
    const tenantRolesById: Record<string, string> = {};
    for (const tenant of activeTenants) {
      tenantRolesById[tenant.tenantId] = tenant.role;
    }

    const tenantProducts = Array.from(
      new Set(tenants.flatMap((t) => t.products)),
    );
    const appAccess = this.resolvePortalAppAccess(role, tenantProducts);
    const products = activeTenant ? [...activeTenant.products] : [];

    return {
      activeTenantId: activeTenant?.tenantId || null,
      activeBranchId: activeTenant?.branchId || null,
      activeTenantRole: activeTenant?.role || null,
      tenantIds,
      tenantRolesById,
      tenants,
      appAccess,
      products,
    };
  }

  private async createLoginResponse(
    user: any,
    options?: {
      preferredTenantId?: string | null;
      portal?: string | null;
      metadata?: { userAgent?: string; ipAddress?: string };
    },
  ) {
    const context = this.buildAuthContextFromUser(user, {
      preferredTenantId: options?.preferredTenantId || null,
    });

    const sessionId = await this.sessionService.createSession(
      user.id,
      options?.metadata,
    );

    const payload = {
      userId: user.id,
      tenantIds: context.tenantIds,
      sessionId,
      globalRole: user.role,
    };

    const requestedPortal = String(options?.portal || '').trim() as AuthPortal;
    const effectivePortal = context.appAccess.includes(requestedPortal)
      ? requestedPortal
      : null;

    return {
      access_token: this.jwtService.sign(payload),
      user: {
        ...payload,
        activeTenantId: context.activeTenantId,
        activeTenantRole: context.activeTenantRole,
        tenants: context.tenants,
        portal: effectivePortal,
        appAccess: context.appAccess,
        products: context.products,
      },
      session: {
        activeTenantId: context.activeTenantId,
        activeTenantRole: context.activeTenantRole,
        tenantIds: context.tenantIds,
        tenants: context.tenants,
        appAccess: context.appAccess,
        products: context.products,
      },
    };
  }

  async impersonateTenant(
    superAdminUser: any,
    tenantId: string,
    portal?: string,
    metadata?: { userAgent?: string; ipAddress?: string },
  ) {
    const targetTenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      include: {
        subscription: {
          select: {
            productCode: true,
            status: true,
          },
        },
      },
    });

    if (!targetTenant) {
      throw new BadRequestException('Tenant not found.');
    }
    if (
      targetTenant.status === TenantStatus.SUSPENDED ||
      targetTenant.status === TenantStatus.REMOVED
    ) {
      throw new BadRequestException(
        'Cannot impersonate a suspended or removed tenant.',
      );
    }

    const resolvedTenant: ResolvedTenantContext = {
      tenantId: targetTenant.id,
      name: targetTenant.name,
      status: targetTenant.status,
      role: TenantRole.ADMIN,
      branchId: null,
      isDefault: true,
      products: this.resolveTenantProducts(
        targetTenant.subscription?.productCode,
      ),
    };

    const appAccess = this.resolvePortalAppAccess(
      TenantRole.ADMIN,
      resolvedTenant.products,
    );
    const products = resolvedTenant.products;

    const sessionId = await this.sessionService.createSession(
      superAdminUser.id,
      metadata,
      {
        isImpersonated: true,
      },
    );

    const payload = {
      userId: superAdminUser.id,
      tenantIds: [targetTenant.id],
      sessionId,
      globalRole: superAdminUser.role, // GlobalRole.SUPER_ADMIN
    };

    const requestedPortal = String(portal || '').trim() as AuthPortal;
    const effectivePortal = appAccess.includes(requestedPortal)
      ? requestedPortal
      : null;

    return {
      access_token: this.jwtService.sign(payload),
      user: {
        ...payload,
        activeTenantId: targetTenant.id,
        activeTenantRole: TenantRole.ADMIN,
        tenants: [resolvedTenant],
        portal: effectivePortal,
        appAccess,
        products,
      },
      session: {
        activeTenantId: targetTenant.id,
        activeTenantRole: TenantRole.ADMIN,
        tenantIds: [targetTenant.id],
        tenants: [resolvedTenant],
        appAccess,
        products,
      },
    };
  }

  async validateUser(
    email: string,
    pass: string,
    options?: { tenantId?: string | null },
  ): Promise<any> {
    const normalizedEmail = String(email || '').trim();

    const user = await this.getUserForAuthByEmail(normalizedEmail);

    if (
      user &&
      user.passwordHash &&
      (await bcrypt.compare(pass, user.passwordHash))
    ) {
      if (user.isActive === false) {
        throw new UnauthorizedException(
          'Your account has been paused. Please contact your tenant admin.',
        );
      }

      // Check if user is a sales executive and validate status
      if (user.role === 'SALES_EXECUTIVE' && user.salesProfile) {
        if (user.salesProfile.status === 'INACTIVE') {
          throw new UnauthorizedException(
            'Your account has been inactive. Please contact helpdesk.',
          );
        }
        if (user.salesProfile.status === 'REMOVED') {
          throw new UnauthorizedException(
            'Your account has been removed. Please contact helpdesk.',
          );
        }
      }

      // Check Tenant Status for Tenant Users/Admins
      this.buildAuthContextFromUser(user, {
        preferredTenantId: options?.tenantId || null,
      });

      const { passwordHash, ...result } = user;
      return result;
    }
    return null;
  }

  async login(
    user: any,
    options?: {
      tenantId?: string | null;
      portal?: string | null;
      metadata?: { userAgent?: string; ipAddress?: string };
    },
  ) {
    return this.createLoginResponse(user, {
      preferredTenantId: options?.tenantId || null,
      portal: options?.portal || null,
      metadata: options?.metadata,
    });
  }

  async loginByUserId(
    userId: string,
    options?: {
      tenantId?: string | null;
      portal?: string | null;
      metadata?: { userAgent?: string; ipAddress?: string };
    },
  ) {
    const user = await this.getUserForAuthById(userId);
    if (!user) {
      throw new UnauthorizedException('User account no longer exists.');
    }

    if (user.isActive === false) {
      throw new UnauthorizedException(
        'Your account has been paused. Please contact your tenant admin.',
      );
    }

    if (user.role === GlobalRole.SALES_EXECUTIVE && user.salesProfile) {
      if (user.salesProfile.status === SalesStatus.INACTIVE) {
        throw new UnauthorizedException('Your account is currently inactive.');
      }
      if (user.salesProfile.status === SalesStatus.REMOVED) {
        throw new UnauthorizedException('Your account has been removed.');
      }
    }

    return this.createLoginResponse(user, {
      preferredTenantId: options?.tenantId || null,
      portal: options?.portal || null,
      metadata: options?.metadata,
    });
  }

  async getSession(userId: string) {
    return this.loginByUserId(userId);
  }

  async register(data: {
    email: string;
    password: string;
    role: GlobalRole | TenantRole;
    phone?: string;
  }) {
    const normalizedEmail = String(data.email || '')
      .trim()
      .toLowerCase();

    if (
      !normalizedEmail ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
    ) {
      throw new BadRequestException('A valid email address is required.');
    }

    // Enforce strong password on all new registrations.
    this.validatePasswordStrength(data.password);

    const existing = await this.prisma.user.findFirst({
      where: {
        email: {
          equals: normalizedEmail,
          mode: 'insensitive',
        },
      },
    });
    if (existing) {
      // Return a generic message to avoid user enumeration.
      throw new BadRequestException(
        'Registration failed. Please check your details and try again.',
      );
    }
    const hash = await bcrypt.hash(data.password, 12); // cost factor 12 for production strength
    const user = await this.prisma.user.create({
      data: {
        email: normalizedEmail,
        passwordHash: hash,
        // User.role is GlobalRole — always USER for self-registrations.
        // Tenant-level roles (ADMIN, etc.) live on the TenantUser record.
        role: GlobalRole.USER,
        phone: data.phone,
      },
    });
    const { passwordHash, ...result } = user;
    return result;
  }

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ) {
    if (!newPassword) {
      throw new BadRequestException('New password is required');
    }
    if (newPassword.length < 8) {
      throw new BadRequestException(
        'New password must be at least 8 characters',
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, passwordHash: true },
    });

    if (!user || !user.passwordHash) {
      if (!user) {
        throw new UnauthorizedException('Invalid user credentials');
      }
      const newHash = await bcrypt.hash(newPassword, 10);
      await this.prisma.user.update({
        where: { id: userId },
        data: { passwordHash: newHash },
      });
      await this.sessionService.revokeAllUserSessions(userId);
      return { success: true };
    }

    if (!currentPassword) {
      throw new BadRequestException('Current password is required');
    }

    const isCurrentValid = await bcrypt.compare(
      currentPassword,
      user.passwordHash,
    );
    if (!isCurrentValid) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    const isSamePassword = await bcrypt.compare(newPassword, user.passwordHash);
    if (isSamePassword) {
      throw new BadRequestException(
        'New password cannot be the same as current password',
      );
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash: newHash },
    });

    await this.sessionService.revokeAllUserSessions(userId);

    return { success: true };
  }

  async forgotPassword(
    email: string,
    options?: { scope?: ForgotPasswordScope; portal?: string },
  ) {
    const normalizedEmail = String(email || '').trim();
    const scope = (String(options?.scope || 'all')
      .trim()
      .toLowerCase() || 'all') as ForgotPasswordScope;

    const user = await this.prisma.user.findFirst({
      where: {
        email: {
          equals: normalizedEmail,
          mode: 'insensitive',
        },
        ...(scope === 'sales'
          ? { role: GlobalRole.SALES_EXECUTIVE }
          : scope === 'tenant'
            ? {
                role: {
                  in: [TenantRole.ADMIN, TenantRole.USER, TenantRole.CA],
                },
              }
            : {}),
      },
    });

    if (!user) {
      // Security: Do not reveal that the email does not exist to prevent enumeration
      return {
        success: true,
        message:
          'If an account with that email exists, a password reset link has been sent.',
      };
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetTokenHash = crypto
      .createHash('sha256')
      .update(resetToken)
      .digest('hex');
    const resetTokenExpiry = new Date(Date.now() + 3600000); // 1 hour from now

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        resetPasswordToken: resetTokenHash,
        resetPasswordExpires: resetTokenExpiry,
      },
    });

    const requestedPortal = String(options?.portal || '').trim();
    const isSalesExecutive = user.role === GlobalRole.SALES_EXECUTIVE;
    const portal = isSalesExecutive
      ? requestedPortal || (scope === 'sales' ? 'sales' : '')
      : requestedPortal === 'sales'
        ? ''
        : requestedPortal;
    await this.mailService.sendPasswordResetEmail(user.email, resetToken, {
      portal,
    });

    return {
      success: true,
      message:
        'If an account with that email exists, a password reset link has been sent.',
    };
  }

  async resetPassword(token: string, newPassword: string) {
    // Enforce password strength at reset time too.
    this.validatePasswordStrength(newPassword);

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    const user = await this.prisma.user.findFirst({
      where: {
        resetPasswordToken: tokenHash,
        resetPasswordExpires: {
          gt: new Date(),
        },
      },
    });

    if (!user) {
      throw new BadRequestException(
        'Password reset token is invalid or has expired.',
      );
    }

    const newHash = await bcrypt.hash(newPassword, 10);

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: newHash,
        resetPasswordToken: null,
        resetPasswordExpires: null,
      },
    });

    await this.sessionService.revokeAllUserSessions(user.id);

    return { success: true, message: 'Password has been successfully reset.' };
  }
}
