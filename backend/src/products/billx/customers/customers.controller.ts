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
import { JwtAuthGuard } from '../../../core/auth/jwt-auth.guard';
import { FeatureGuard } from '../../../core/common/guards/feature.guard';
import { Feature } from '../../../core/common/decorators/feature.decorator';
import { TenantContextGuard } from '../../../core/tenants/tenant-context.guard';
import { ProductContextGuard } from '../../../core/products/product-context.guard';
import { PermissionGuard } from '../../../core/auth/permission.guard';
import { RequirePermission } from '../../../core/auth/require-permission.decorator';
import { RequireProductContext } from '../../../core/products/require-product-context.decorator';

@Controller('customers')
@RequireProductContext('VMBILLX')
@UseGuards(
  JwtAuthGuard,
  TenantContextGuard,
  ProductContextGuard,
  FeatureGuard,
  PermissionGuard,
)
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  @Feature('contacts_basic')
  @RequirePermission('customers.create')
  @Post()
  create(@Body() body: any, @Request() req: any) {
    const tenantId = req.user.tenantId;
    if (!tenantId) throw new Error('User not associated with a tenant');
    return this.customersService.create(body, tenantId);
  }

  @Feature('contacts_basic')
  @RequirePermission('customers.read')
  @Post('check-duplicates')
  checkDuplicates(@Body() body: any, @Request() req: any) {
    const tenantId = req.user.tenantId;
    if (!tenantId) throw new Error('User not associated with a tenant');
    return this.customersService.checkDuplicates(body, tenantId);
  }

  @Feature('contacts_bulk_import')
  @RequirePermission('customers.create')
  @Post('bulk')
  createBulk(@Body() bulkCustomers: any[], @Request() req: any) {
    const tenantId = req.user.tenantId;
    return this.customersService.createBulk(bulkCustomers, tenantId);
  }

  @Feature('contacts_advanced')
  @RequirePermission('customers.read')
  @Get('diagnostics/duplicate-candidates')
  diagnoseDuplicates(@Request() req: any, @Query('name') name?: string) {
    const tenantId = req.user.tenantId;
    return this.customersService.diagnoseCustomerName(tenantId, name || '');
  }

  @Feature('contacts_basic')
  @RequirePermission('customers.read')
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
  @RequirePermission('customers.read')
  @Get(':id')
  findOne(@Param('id') id: string, @Request() req: any) {
    const tenantId = req.user.tenantId;
    return this.customersService.findOne(id, tenantId);
  }

  @Feature('contacts_basic')
  @RequirePermission('customers.delete')
  @Delete(':id')
  delete(@Param('id') id: string, @Request() req: any) {
    const tenantId = req.user.tenantId;
    return this.customersService.delete(id, tenantId);
  }

  @Feature('contacts_basic')
  @RequirePermission('customers.update')
  @Put(':id')
  update(@Param('id') id: string, @Body() body: any, @Request() req: any) {
    const tenantId = req.user.tenantId;
    return this.customersService.update(id, body, tenantId);
  }

  @Feature('contacts_basic')
  @RequirePermission('customers.read')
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
  @RequirePermission('customers.delete')
  @Post('bulk-delete')
  deleteBulk(@Body() body: { ids: string[] }, @Request() req: any) {
    const tenantId = req.user.tenantId;
    return this.customersService.deleteBulk(body.ids, tenantId);
  }

  @Feature('contacts_advanced')
  @RequirePermission('customers.update')
  @Post('merge')
  mergeCustomers(
    @Body() body: { sourceCustomerId: string; targetCustomerId: string },
    @Request() req: any,
  ) {
    const tenantId = req.user?.tenantId;
    const operatorUserId = req.user?.userId;

    return this.customersService.mergeCustomers({
      tenantId,
      sourceCustomerId: body.sourceCustomerId,
      targetCustomerId: body.targetCustomerId,
      operatorUserId,
    });
  }

  @Feature('contacts_basic')
  @RequirePermission('customers.read')
  @Get(':id/balance')
  getBalance(@Param('id') id: string, @Request() req: any) {
    const tenantId = req.user.tenantId;
    return this.customersService.getBalance(id, tenantId);
  }
}
