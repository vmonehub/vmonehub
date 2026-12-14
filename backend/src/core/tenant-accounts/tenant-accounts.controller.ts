import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { GlobalRole, TenantRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantAccountsService } from './tenant-accounts.service';
import { CreateBranchDto } from './dto/create-branch.dto';
import { UpdateBranchDto } from './dto/update-branch.dto';
import { CreateTenantUserDto } from './dto/create-tenant-user.dto';
import { UpdateTenantUserDto } from './dto/update-tenant-user.dto';
import { UpdateTenantMessagingConfigDto } from './dto/update-tenant-messaging-config.dto';
import { assertTenantAccess } from '../common/auth/tenant-access.util';

@Controller('tenants/:tenantId')
@UseGuards(JwtAuthGuard)
export class TenantAccountsController {
  constructor(private readonly tenantAccountsService: TenantAccountsService) {}

  private assertTenantScope(
    req: any,
    tenantId: string,
    options?: { adminOnly?: boolean },
  ) {
    assertTenantAccess(req?.user, tenantId, options);
  }

  @Get('branches')
  async listBranches(@Param('tenantId') tenantId: string, @Req() req: any) {
    this.assertTenantScope(req, tenantId);
    return this.tenantAccountsService.listBranches(tenantId, {
      actorRole: req.user?.role,
      actorBranchId: req.user?.branchId ?? null,
    });
  }

  @Post('branches')
  async createBranch(
    @Param('tenantId') tenantId: string,
    @Body() body: CreateBranchDto,
    @Req() req: any,
  ) {
    this.assertTenantScope(req, tenantId, { adminOnly: true });
    return this.tenantAccountsService.createBranch(tenantId, body);
  }

  @Patch('branches/:branchId')
  async updateBranch(
    @Param('tenantId') tenantId: string,
    @Param('branchId') branchId: string,
    @Body() body: UpdateBranchDto,
    @Req() req: any,
  ) {
    this.assertTenantScope(req, tenantId, { adminOnly: true });
    return this.tenantAccountsService.updateBranch(tenantId, branchId, body);
  }

  @Get('users')
  async listUsers(@Param('tenantId') tenantId: string, @Req() req: any) {
    this.assertTenantScope(req, tenantId, { adminOnly: true });
    return this.tenantAccountsService.listUsers(tenantId);
  }

  @Post('users')
  async createTenantUser(
    @Param('tenantId') tenantId: string,
    @Body() body: CreateTenantUserDto,
    @Req() req: any,
  ) {
    this.assertTenantScope(req, tenantId, { adminOnly: true });
    return this.tenantAccountsService.createTenantUser(tenantId, body, {
      actorRole: req.user?.role,
      actorUserId: req.user?.id,
      allowAdminCreation:
        req.user?.role === TenantRole.ADMIN ||
        req.user?.globalRole === GlobalRole.SUPER_ADMIN ||
        req.user?.globalRole === GlobalRole.SALES_EXECUTIVE,
    });
  }

  @Patch('users/:userId')
  async updateTenantUser(
    @Param('tenantId') tenantId: string,
    @Param('userId') userId: string,
    @Body() body: UpdateTenantUserDto,
    @Req() req: any,
  ) {
    this.assertTenantScope(req, tenantId, { adminOnly: true });
    return this.tenantAccountsService.updateTenantUser(tenantId, userId, body, {
      actorRole: req.user?.role,
      actorUserId: req.user?.id,
    });
  }

  @Delete('users/:userId')
  async deleteTenantUser(
    @Param('tenantId') tenantId: string,
    @Param('userId') userId: string,
    @Req() req: any,
  ) {
    this.assertTenantScope(req, tenantId, { adminOnly: true });
    return this.tenantAccountsService.deleteTenantUser(tenantId, userId, {
      actorRole: req.user?.role,
      actorUserId: req.user?.id,
    });
  }

  @Get('messaging-config')
  async getMessagingConfig(
    @Param('tenantId') tenantId: string,
    @Req() req: any,
  ) {
    this.assertTenantScope(req, tenantId, { adminOnly: true });
    return this.tenantAccountsService.getMessagingConfig(tenantId);
  }

  @Put('messaging-config')
  async updateMessagingConfig(
    @Param('tenantId') tenantId: string,
    @Body() body: UpdateTenantMessagingConfigDto,
    @Req() req: any,
  ) {
    this.assertTenantScope(req, tenantId, { adminOnly: true });
    return this.tenantAccountsService.updateMessagingConfig(
      tenantId,
      body,
      req.user?.id,
    );
  }
}
