import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  UseGuards,
  Request,
} from '@nestjs/common';
import { SuppliersService } from './suppliers.service';
import { JwtAuthGuard } from '../../../core/auth/jwt-auth.guard';
import { FeatureGuard } from '../../../core/common/guards/feature.guard';
import { Feature } from '../../../core/common/decorators/feature.decorator';
import { GlobalRole, TenantRole } from '@prisma/client';
import { Roles } from '../../../core/auth/roles.decorator';
import { RolesGuard } from '../../../core/auth/roles.guard';

@Controller('suppliers')
@UseGuards(JwtAuthGuard, FeatureGuard)
export class SuppliersController {
  constructor(private readonly suppliersService: SuppliersService) {}

  @Feature('contacts_basic')
  @Post()
  @UseGuards(RolesGuard)
  @Roles(TenantRole.ADMIN, TenantRole.USER)
  create(@Body() body: any, @Request() req: any) {
    const tenantId = req.user.tenantId;
    return this.suppliersService.create(body, tenantId);
  }

  @Feature('contacts_bulk_import')
  @Post('bulk')
  @UseGuards(RolesGuard)
  @Roles(TenantRole.ADMIN, TenantRole.USER)
  createBulk(@Body() bulkSuppliers: any[], @Request() req: any) {
    const tenantId = req.user.tenantId;
    return this.suppliersService.createBulk(bulkSuppliers, tenantId);
  }

  @Feature('contacts_basic')
  @Get()
  findAll(@Request() req: any) {
    const tenantId = req.user.tenantId;
    return this.suppliersService.findAll(tenantId);
  }

  @Feature('contacts_basic')
  @Get(':id')
  findOne(@Param('id') id: string, @Request() req: any) {
    const tenantId = req.user.tenantId;
    return this.suppliersService.findOne(id, tenantId);
  }

  @Feature('contacts_basic')
  @Put(':id')
  @UseGuards(RolesGuard)
  @Roles(TenantRole.ADMIN, TenantRole.USER)
  update(@Param('id') id: string, @Body() body: any, @Request() req: any) {
    const tenantId = req.user.tenantId;
    return this.suppliersService.update(id, body, tenantId);
  }

  @Feature('contacts_basic')
  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles(TenantRole.ADMIN, TenantRole.USER)
  delete(@Param('id') id: string, @Request() req: any) {
    const tenantId = req.user.tenantId;
    return this.suppliersService.delete(id, tenantId);
  }

  @Feature('contacts_basic')
  @Post('bulk-delete')
  @UseGuards(RolesGuard)
  @Roles(TenantRole.ADMIN, TenantRole.USER)
  deleteBulk(@Body() body: { ids: string[] }, @Request() req: any) {
    const tenantId = req.user.tenantId;
    return this.suppliersService.deleteBulk(body.ids, tenantId);
  }
}
