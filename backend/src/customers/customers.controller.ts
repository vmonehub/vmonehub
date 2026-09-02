import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import { CustomersService } from './customers.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { FeatureGuard } from '../common/guards/feature.guard';
import { Feature } from '../common/decorators/feature.decorator';
import { UserRole } from '@prisma/client';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';

@Controller('customers')
@UseGuards(JwtAuthGuard, FeatureGuard)
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  @Feature('contacts_basic')
  @Post()
  @UseGuards(RolesGuard)
  @Roles(UserRole.TENANT_ADMIN, UserRole.TENANT_USER)
  create(@Body() body: any, @Request() req: any) {
    const tenantId = req.user.tenantId;
    if (!tenantId) throw new Error('User not associated with a tenant');
    return this.customersService.create(body, tenantId);
  }

  @Feature('contacts_basic')
  @Post('check-duplicates')
  @UseGuards(RolesGuard)
  @Roles(UserRole.TENANT_ADMIN, UserRole.TENANT_USER)
  checkDuplicates(@Body() body: any, @Request() req: any) {
    const tenantId = req.user.tenantId;
    if (!tenantId) throw new Error('User not associated with a tenant');
    return this.customersService.checkDuplicates(body, tenantId);
  }

  @Feature('contacts_bulk_import')
  @Post('bulk')
  @UseGuards(RolesGuard)
  @Roles(UserRole.TENANT_ADMIN, UserRole.TENANT_USER)
  createBulk(@Body() bulkCustomers: any[], @Request() req: any) {
    const tenantId = req.user.tenantId;
    return this.customersService.createBulk(bulkCustomers, tenantId);
  }

  @Feature('contacts_advanced')
  @Get('diagnostics/duplicate-candidates')
  diagnoseDuplicates(@Request() req: any, @Query('name') name?: string) {
    const tenantId = req.user.tenantId;
    return this.customersService.diagnoseCustomerName(tenantId, name || '');
  }

  @Feature('contacts_basic')
  @Get()
  findAll(@Request() req: any, @Query('search') search?: string) {
    console.log('GET /customers HIT. User:', req.user); // DEBUG
    try {
      const tenantId = req.user.tenantId;
      if (!tenantId) {
        console.log('No tenantId found in user');
        return [];
      }
      return this.customersService.findAll(tenantId, search);
    } catch (error) {
      console.error('Error in findAll:', error);
      throw error;
    }
  }

  @Feature('contacts_basic')
  @Get(':id')
  findOne(@Param('id') id: string, @Request() req: any) {
    const tenantId = req.user.tenantId;
    return this.customersService.findOne(id, tenantId);
  }

  @Feature('contacts_basic')
  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles(UserRole.TENANT_ADMIN, UserRole.TENANT_USER)
  delete(@Param('id') id: string, @Request() req: any) {
    const tenantId = req.user.tenantId;
    return this.customersService.delete(id, tenantId);
  }

  @Feature('contacts_basic')
  @Put(':id')
  @UseGuards(RolesGuard)
  @Roles(UserRole.TENANT_ADMIN, UserRole.TENANT_USER)
  update(@Param('id') id: string, @Body() body: any, @Request() req: any) {
    const tenantId = req.user.tenantId;
    return this.customersService.update(id, body, tenantId);
  }

  @Feature('contacts_basic')
  @Get(':id/invoices')
  getCustomerInvoices(@Param('id') id: string, @Request() req: any) {
    console.log(
      `[DEBUG] GET /customers/${id}/invoices hit by user:`,
      req.user.email,
    );
    const tenantId = req.user.tenantId;
    try {
      return this.customersService.getCustomerInvoices(id, tenantId);
    } catch (e) {
      console.error(`[DEBUG] getCustomerInvoices error:`, e);
      throw e;
    }
  }

  @Feature('contacts_basic')
  @Post('bulk-delete')
  @UseGuards(RolesGuard)
  @Roles(UserRole.TENANT_ADMIN, UserRole.TENANT_USER)
  deleteBulk(@Body() body: { ids: string[] }, @Request() req: any) {
    const tenantId = req.user.tenantId;
    return this.customersService.deleteBulk(body.ids, tenantId);
  }

  @Feature('contacts_advanced')
  @Post('merge')
  @UseGuards(RolesGuard)
  @Roles(UserRole.TENANT_ADMIN, UserRole.TENANT_USER)
  mergeCustomers(
    @Body() body: { sourceCustomerId: string; targetCustomerId: string },
    @Request() req: any,
  ) {
    const role = req.user?.role;
    const tenantId = req.user?.tenantId;
    const operatorUserId = req.user?.id || req.user?.sub || null;
    const allowedRoles = ['SUPER_ADMIN', 'TENANT_ADMIN'];

    if (!allowedRoles.includes(role)) {
      throw new Error('Forbidden: only admin users can merge customers');
    }

    return this.customersService.mergeCustomers({
      tenantId,
      sourceCustomerId: body.sourceCustomerId,
      targetCustomerId: body.targetCustomerId,
      operatorUserId,
    });
  }

  @Feature('contacts_basic')
  @Get(':id/balance')
  getBalance(@Param('id') id: string, @Request() req: any) {
    const tenantId = req.user.tenantId;
    return this.customersService.getBalance(id, tenantId);
  }
}
