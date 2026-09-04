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
import { GlobalRole, TenantRole } from '@prisma/client';
import { Roles } from '../../../core/auth/roles.decorator';
import { RolesGuard } from '../../../core/auth/roles.guard';

@Controller('items')
@UseGuards(JwtAuthGuard, FeatureGuard)
export class ItemsController {
  constructor(private readonly itemsService: ItemsService) {}

  @Post()
  @UseGuards(RolesGuard)
  @Roles(TenantRole.ADMIN, TenantRole.USER)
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
  @UseGuards(RolesGuard)
  @Roles(TenantRole.ADMIN, TenantRole.USER)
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
  @Feature('inventory_basic')
  findAll(@Request() req, @Query('search') search?: string) {
    const tenantId = req.user.tenantId;
    if (!tenantId) return [];
    return this.itemsService.findAll(tenantId, search);
  }

  @Get('stock-history')
  @Feature('inventory_basic')
  getStockHistory(@Query() query: any, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.itemsService.getStockHistory(tenantId, query || {});
  }

  @Get('valuation')
  @Feature('inventory_basic')
  getStockValuation(@Request() req) {
    const tenantId = req.user.tenantId;
    return this.itemsService.getStockValuation(tenantId);
  }

  @Get('low-stock')
  @Feature('inventory_basic')
  getLowStockItems(@Request() req, @Query('threshold') threshold?: string) {
    const tenantId = req.user.tenantId;
    return this.itemsService.getLowStockItems(
      tenantId,
      threshold ? Number(threshold) : undefined,
    );
  }

  @Get(':id/stock-history')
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
  @UseGuards(RolesGuard)
  @Roles(TenantRole.ADMIN, TenantRole.USER)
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
  @UseGuards(RolesGuard)
  @Roles(TenantRole.ADMIN, TenantRole.USER)
  @Feature('inventory_basic')
  remove(@Param('id') id: string, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.itemsService.remove(id, tenantId);
  }

  @Post('bulk-delete')
  @UseGuards(RolesGuard)
  @Roles(TenantRole.ADMIN, TenantRole.USER)
  @Feature('inventory_basic')
  async removeBulk(@Body() body: { ids: string[] }, @Request() req) {
    const tenantId = req.user.tenantId;
    return await this.itemsService.removeBulk(body.ids, tenantId);
  }

  @Post('bulk-update')
  @UseGuards(RolesGuard)
  @Roles(TenantRole.ADMIN, TenantRole.USER)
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
