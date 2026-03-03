import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { TenantsService } from './tenants.service';
import { AuthGuard } from '@nestjs/passport';
import { CreateTenantDto } from './dto/create-tenant.dto';

@Controller('tenants')
export class TenantsController {
  constructor(private readonly tenantsService: TenantsService) {}

  @Post()
  create(@Body() body: CreateTenantDto) {
    // In production, add a Guard to checking if user is SALES_EXECUTIVE or ADMIN
    return this.tenantsService.create(body);
  }

  @Get()
  //@UseGuards(AuthGuard('jwt'))
  findAll() {
    return this.tenantsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Query('branchId') branchId?: string) {
    return this.tenantsService.findOne(id, branchId);
  }

  @Get(':id/payment-profile')
  getPaymentProfile(
    @Param('id') id: string,
    @Query('branchId') branchId?: string,
  ) {
    return this.tenantsService.getResolvedPaymentProfile(id, branchId);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() body: any) {
    if (body.status) {
      return this.tenantsService.updateStatus(id, body.status);
    }
    return this.tenantsService.update(id, body);
  }

  @Get(':id/delete')
  // @Delete(':id') - Using GET for easier testing, but DELETE is better REST
  // Actually user asked for "remove account to remove completely"
  // Let's use DELETE method
  delete(@Param('id') id: string) {
    // This is the permanent delete
    return this.tenantsService.permanentDelete(id);
  }

  @Post(':id/permanent-delete')
  permanentDelete(@Param('id') id: string) {
    return this.tenantsService.permanentDelete(id);
  }

  @Post(':id/upgrade/preview')
  upgradePreview(@Body() body: any) {
    return this.tenantsService.upgradePreview(body);
  }

  @Post(':id/upgrade/initiate')
  upgradeInitiate(@Param('id') id: string, @Body() body: any) {
    return this.tenantsService.initiateUpgrade(id, body);
  }
}
