import {
  BadRequestException,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Post,
  Body,
} from '@nestjs/common';
import { SalesService } from './sales.service';
import { RegisterTenantDto } from './dto/register-tenant.dto';
import { SettingsService } from '../settings/settings.service';

@Controller('sales-public')
export class SalesPublicController {
    constructor(
      private salesService: SalesService,
      private settingsService: SettingsService,
    ) { }

    private async assertTenantSignupEnabled() {
      const [allowTenantSignup, readOnlyMode] = await Promise.all([
        this.settingsService.isAdminFlagEnabled('allowTenantSignup'),
        this.settingsService.isAdminFlagEnabled('readOnlyMode'),
      ]);

      if (!allowTenantSignup) {
        throw new ForbiddenException('Tenant signup is disabled by admin');
      }
      if (readOnlyMode) {
        throw new ForbiddenException('System is in read-only mode');
      }
    }

    @Get('states')
    async getStates() {
        return this.salesService.getAllStates();
    }

    @Get('cities/:stateCode')
    async getCities(@Param('stateCode') stateCode: string) {
        return this.salesService.getCitiesByState(stateCode);
    }

    @Post('register-tenant')
    async registerTenant(@Body() body: RegisterTenantDto) {
      await this.assertTenantSignupEnabled();

      if (!body?.isTrial) {
        throw new BadRequestException(
          'Public signup supports only trial activation.',
        );
      }

      return this.salesService.registerTenant(null, {
        ...body,
        createdById: undefined,
        createdByRole: null,
      });
    }
}
