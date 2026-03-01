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
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { FeatureGuard } from '../common/guards/feature.guard';
import { Feature } from '../common/decorators/feature.decorator';

@Controller('suppliers')
@UseGuards(JwtAuthGuard, FeatureGuard)
export class SuppliersController {
  constructor(private readonly suppliersService: SuppliersService) { }

  @Feature('contacts_basic')
  @Post()
  create(@Body() body: any, @Request() req: any) {
    const tenantId = req.user.tenantId;
    return this.suppliersService.create(body, tenantId);
  }

  @Feature('contacts_bulk_import')
  @Post('bulk')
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
  update(@Param('id') id: string, @Body() body: any, @Request() req: any) {
    const tenantId = req.user.tenantId;
    return this.suppliersService.update(id, body, tenantId);
  }

  @Feature('contacts_basic')
  @Delete(':id')
  delete(@Param('id') id: string, @Request() req: any) {
    const tenantId = req.user.tenantId;
    return this.suppliersService.delete(id, tenantId);
  }

  @Feature('contacts_basic')
  @Post('bulk-delete')
  deleteBulk(@Body() body: { ids: string[] }, @Request() req: any) {
    const tenantId = req.user.tenantId;
    return this.suppliersService.deleteBulk(body.ids, tenantId);
  }
}
