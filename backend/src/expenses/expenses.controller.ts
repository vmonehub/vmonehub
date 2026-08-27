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
import { ExpensesService } from './expenses.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { FeatureGuard } from '../common/guards/feature.guard';
import { Feature } from '../common/decorators/feature.decorator';
import { UserRole } from '@prisma/client';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';

@Controller('expenses')
@UseGuards(JwtAuthGuard, FeatureGuard)
export class ExpensesController {
  constructor(private readonly expensesService: ExpensesService) {}

  @Feature('expenses_basic')
  @Post()
  @UseGuards(RolesGuard)
  @Roles(UserRole.TENANT_ADMIN, UserRole.TENANT_USER)
  create(@Body() body: any, @Request() req: any) {
    const tenantId = req.user.tenantId;
    return this.expensesService.create(body, tenantId);
  }

  @Feature('expenses_basic')
  @Get()
  findAll(
    @Request() req: any,
    @Query('type') type?: string,
    @Query('supplierId') supplierId?: string,
    @Query('category') category?: string,
    @Query('paymentMode') paymentMode?: string,
    @Query('search') search?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('paginated') paginated?: string,
  ) {
    const tenantId = req.user.tenantId;
    return this.expensesService.findAll(tenantId, {
      type,
      supplierId,
      category,
      paymentMode,
      search,
      startDate,
      endDate,
      page,
      limit,
      paginated,
    });
  }

  @Feature('expenses_basic')
  @Get('stats')
  getStats(
    @Request() req: any,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    const tenantId = req.user.tenantId;
    return this.expensesService.getStats(tenantId, startDate, endDate);
  }

  @Feature('expenses_advanced')
  @Get('advanced/insights')
  getAdvancedInsights(
    @Request() req: any,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    const tenantId = req.user.tenantId;
    return this.expensesService.getAdvancedInsights(
      tenantId,
      startDate,
      endDate,
    );
  }

  @Feature('expenses_basic')
  @Get('master')
  getTenantExpenseMaster(@Request() req: any) {
    const tenantId = req.user.tenantId;
    return this.expensesService.getTenantExpenseMaster(tenantId);
  }

  @Feature('expenses_basic')
  @Get('master/available')
  getAvailableExpenseMaster(@Request() req: any) {
    const tenantId = req.user.tenantId;
    return this.expensesService.getAvailableExpenseMaster(tenantId);
  }

  @Feature('expenses_basic')
  @Post('master/select')
  @UseGuards(RolesGuard)
  @Roles(UserRole.TENANT_ADMIN, UserRole.TENANT_USER)
  selectExpenseMaster(
    @Body() body: { masterIds: string[] },
    @Request() req: any,
  ) {
    const tenantId = req.user.tenantId;
    return this.expensesService.selectExpenseMaster(
      tenantId,
      body?.masterIds || [],
    );
  }

  @Feature('expenses_basic')
  @Post('master')
  @UseGuards(RolesGuard)
  @Roles(UserRole.TENANT_ADMIN, UserRole.TENANT_USER)
  createTenantExpenseMaster(
    @Body() body: { category: string; description?: string },
    @Request() req: any,
  ) {
    const tenantId = req.user.tenantId;
    return this.expensesService.createTenantExpenseMaster(tenantId, body);
  }

  @Feature('expenses_basic')
  @Put('master/:id')
  @UseGuards(RolesGuard)
  @Roles(UserRole.TENANT_ADMIN, UserRole.TENANT_USER)
  updateTenantExpenseMaster(
    @Param('id') id: string,
    @Body() body: { category?: string; description?: string },
    @Request() req: any,
  ) {
    const tenantId = req.user.tenantId;
    return this.expensesService.updateTenantExpenseMaster(id, tenantId, body);
  }

  @Feature('expenses_basic')
  @Delete('master/:id')
  @UseGuards(RolesGuard)
  @Roles(UserRole.TENANT_ADMIN, UserRole.TENANT_USER)
  deleteTenantExpenseMaster(@Param('id') id: string, @Request() req: any) {
    const tenantId = req.user.tenantId;
    return this.expensesService.deleteTenantExpenseMaster(id, tenantId);
  }

  @Feature('expenses_basic')
  @Get(':id')
  findOne(@Param('id') id: string, @Request() req: any) {
    const tenantId = req.user.tenantId;
    return this.expensesService.findOne(id, tenantId);
  }

  @Feature('expenses_basic')
  @Put(':id')
  @UseGuards(RolesGuard)
  @Roles(UserRole.TENANT_ADMIN, UserRole.TENANT_USER)
  update(@Param('id') id: string, @Body() body: any, @Request() req: any) {
    const tenantId = req.user.tenantId;
    return this.expensesService.update(id, body, tenantId);
  }

  @Feature('expenses_basic')
  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles(UserRole.TENANT_ADMIN, UserRole.TENANT_USER)
  delete(@Param('id') id: string, @Request() req: any) {
    const tenantId = req.user.tenantId;
    return this.expensesService.delete(id, tenantId);
  }
}
