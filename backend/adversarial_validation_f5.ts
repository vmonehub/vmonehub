import 'reflect-metadata';
import { PermissionGuard } from './src/core/auth/permission.guard';
import { RolesGuard } from './src/core/auth/roles.guard';
import { Reflector } from '@nestjs/core';
import { PrismaService } from './src/core/prisma/prisma.service';
import { ExecutionContext } from '@nestjs/common';

const reflector = new Reflector();
const prisma = new PrismaService();
const permissionGuard = new PermissionGuard(reflector, prisma);
const rolesGuard = new RolesGuard(reflector);

class TestController {
  unprotectedMethod() {}
}

const req = {
    user: { tenantId: 'tenant-123', userId: 'user-123', globalRole: 'USER', activeTenantRole: 'USER' },
    resolvedProductId: 'prod-123',
    resolvedProductCode: 'VMBILLX',
};

const context = {
    getHandler: () => TestController.prototype.unprotectedMethod,
    getClass: () => TestController,
    switchToHttp: () => ({ getRequest: () => req }),
} as any;

async function test() {
    console.log("PermissionGuard result without metadata:", await permissionGuard.canActivate(context));
    console.log("RolesGuard result without metadata:", rolesGuard.canActivate(context));
}

test().catch(console.error);

