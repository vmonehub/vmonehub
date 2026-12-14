import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service';
import { Request } from 'express';

export const REQUIRE_PRODUCT_KEY = 'require_product';

export const RequireProduct =
  (productCode: string) =>
  (target: any, key?: string | symbol, descriptor?: PropertyDescriptor) => {
    Reflector.createDecorator<string>()(productCode)(
      target,
      key as any,
      descriptor as any,
    );
  };

@Injectable()
export class AuthorizationGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredProduct = this.reflector.getAllAndOverride<string>(
      REQUIRE_PRODUCT_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredProduct) {
      return true; // No product isolation required
    }

    const request = context.switchToHttp().getRequest<Request>();
    const user: any = request.user;
    // Extract tenantId from URL params if available, else from user JWT
    const tenantId = request.params?.tenantId || user?.tenantId;

    if (!user || !tenantId) {
      throw new ForbiddenException('Missing user or tenant context');
    }

    if (user.globalRole === 'SUPER_ADMIN') {
      return true; // Platform bypass
    }

    // 1. Resolve Product
    const product = await this.prisma.product.findUnique({
      where: { code: requiredProduct.toUpperCase() },
    });
    if (!product) {
      throw new ForbiddenException('Invalid product context');
    }

    // 2. Entitlement Check (Would be Redis in prod)
    const subscriptionItem = await this.prisma.subscriptionItem.findFirst({
      where: {
        platformSubscription: { tenantId },
        productId: product.id,
        status: 'ACTIVE',
      },
    });

    // Fallback to legacy appAccess if no new subscription exists (dual-run phase)
    if (!subscriptionItem) {
      if (
        user.appAccess &&
        !user.appAccess.includes(requiredProduct.toLowerCase())
      ) {
        throw new ForbiddenException('Tenant is not entitled to this product');
      }
    }

    // 3. Role Resolution
    const productRole = await this.prisma.tenantProductRole.findUnique({
      where: {
        tenantId_userId_productId: {
          tenantId,
          userId: user.id,
          productId: product.id,
        },
      },
    });

    // Dual-run phase: if no product role exists yet, fallback to legacy tenantRolesById
    const effectiveRole =
      productRole?.role ||
      (user.tenantRolesById && user.tenantRolesById[tenantId]);
    if (!effectiveRole) {
      throw new ForbiddenException('User has no role in this product');
    }

    // Attach resolved role to request for downstream handlers
    (request as any).productRole = effectiveRole;

    return true;
  }
}
