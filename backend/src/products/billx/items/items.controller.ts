import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Param,
  Delete,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ItemsService } from './items.service';
import { JwtAuthGuard } from '../../../core/auth/jwt-auth.guard';
import { FeatureGuard } from '../../../core/common/guards/feature.guard';
import { Feature } from '../../../core/common/decorators/feature.decorator';
import { TenantContextGuard } from '../../../core/tenants/tenant-context.guard';
import { ProductContextGuard } from '../../../core/products/product-context.guard';
import { PermissionGuard } from '../../../core/auth/permission.guard';
import { RequirePermission } from '../../../core/auth/require-permission.decorator';
import { RequireProductContext } from '../../../core/products/require-product-context.decorator';

@Controller('items')
@RequireProductContext('VMBILLX')
@UseGuards(
  JwtAuthGuard,
  TenantContextGuard,
  ProductContextGuard,
  FeatureGuard,
  PermissionGuard,
)
export class ItemsController {
  constructor(private readonly itemsService: ItemsService) {}

  @Post()
  @RequirePermission('items.create')
  @Feature('inventory_basic')
  async create(@Body() createItemDto: any, @Request() req) {
    try {
      const tenantId = req.user.tenantId;
      return await this.itemsService.create(createItemDto, tenantId);
    } catch (error) {
      console.error('Error creating item:', error);
      throw error;
    }
  }

  @Post('bulk')
  @RequirePermission('items.create')
  @Feature('inventory_bulk_import')
  async createBulk(@Body() bulkItems: any[], @Request() req) {
    try {
      const tenantId = req.user?.tenantId;

      if (!tenantId) {
        console.error('No tenantId found in request. User:', req.user);
        throw new Error(
          'Authentication error: No tenant ID found. Please log in again.',
        );
      }

      console.log(`Creating ${bulkItems.length} items for tenant: ${tenantId}`);
      return await this.itemsService.createBulk(bulkItems, tenantId);
    } catch (error) {
      console.error('Error in createBulk:', error);
      throw error;
    }
  }

  @Get()
  @RequirePermission('items.read')
  @Feature('inventory_basic')
  findAll(@Request() req, @Query('search') search?: string) {
    const tenantId = req.user.tenantId;
    if (!tenantId) return [];
    return this.itemsService.findAll(tenantId, search);
  }

  @Get('stock-history')
  @RequirePermission('items.read')
  @Feature('inventory_basic')
  getStockHistory(@Query() query: any, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.itemsService.getStockHistory(tenantId, query || {});
  }

  @Get('valuation')
  @RequirePermission('items.read')
  @Feature('inventory_basic')
  getStockValuation(@Request() req) {
    const tenantId = req.user.tenantId;
    return this.itemsService.getStockValuation(tenantId);
  }

  @Get('low-stock')
  @RequirePermission('items.read')
  @Feature('inventory_basic')
  getLowStockItems(@Request() req, @Query('threshold') threshold?: string) {
    const tenantId = req.user.tenantId;
    return this.itemsService.getLowStockItems(
      tenantId,
      threshold ? Number(threshold) : undefined,
    );
  }

  @Get(':id/stock-history')
  @RequirePermission('items.read')
  @Feature('inventory_basic')
  getItemStockHistory(
    @Param('id') id: string,
    @Query() query: any,
    @Request() req,
  ) {
    const tenantId = req.user.tenantId;
    return this.itemsService.getStockHistory(tenantId, query || {}, id);
  }

  @Put(':id')
  @RequirePermission('items.update')
  @Feature('inventory_basic')
  async update(
    @Param('id') id: string,
    @Body() updateItemDto: any,
    @Request() req,
  ) {
    try {
      const tenantId = req.user.tenantId;
      return await this.itemsService.update(id, updateItemDto, tenantId);
    } catch (error) {
      console.error('Error updating item:', error);
      throw error;
    }
  }

  @Delete(':id')
  @RequirePermission('items.delete')
  @Feature('inventory_basic')
  remove(@Param('id') id: string, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.itemsService.remove(id, tenantId);
  }

  @Post('bulk-delete')
  @RequirePermission('items.delete')
  @Feature('inventory_basic')
  async removeBulk(@Body() body: { ids: string[] }, @Request() req) {
    const tenantId = req.user.tenantId;
    return await this.itemsService.removeBulk(body.ids, tenantId);
  }

  @Post('bulk-update')
  @RequirePermission('items.update')
  @Feature('inventory_bulk_import')
  async updateBulk(@Body() bulkItems: any[], @Request() req) {
    try {
      const tenantId = req.user?.tenantId;

      if (!tenantId) {
        console.error('No tenantId found in request. User:', req.user);
        throw new Error(
          'Authentication error: No tenant ID found. Please log in again.',
        );
      }

      console.log(`Updating ${bulkItems.length} items for tenant: ${tenantId}`);
      return await this.itemsService.updateBulk(bulkItems, tenantId);
    } catch (error) {
      console.error('Error in updateBulk:', error);
      throw error;
    }
  }
}
