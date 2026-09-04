import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  Post,
  Query,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { GlobalRole, TenantRole } from '@prisma/client';
import { PlansService } from './plans.service';
import { CreatePlanDto } from './dto/create-plan.dto';
import { SettingsService } from '../settings/settings.service';

@Controller('plans')
export class PlansController {
  constructor(
    private readonly plansService: PlansService,
    private readonly settingsService: SettingsService,
  ) {}

  private assertSuperAdmin(req: any) {
    if (req?.user?.role !== GlobalRole.SUPER_ADMIN) {
      throw new ForbiddenException('Only super admin can manage plans');
    }
  }

  private async assertPlansEditable() {
    const [allowPlanEdits, readOnlyMode] = await Promise.all([
      this.settingsService.isAdminFlagEnabled('allowPlanEdits'),
      this.settingsService.isAdminFlagEnabled('readOnlyMode'),
    ]);

    if (!allowPlanEdits) {
      throw new ForbiddenException('Plan editing is disabled by admin');
    }
    if (readOnlyMode) {
      throw new ForbiddenException('System is in read-only mode');
    }
  }

  @Post()
  @UseGuards(AuthGuard('jwt'))
  async create(@Body() createPlanDto: CreatePlanDto, @Req() req: any) {
    this.assertSuperAdmin(req);
    await this.assertPlansEditable();
    return this.plansService.create(createPlanDto);
  }

  @Get()
  async findAll(
    @Query('productCode') productCode?: string,
    @Query('includeAll') includeAll?: string,
  ) {
    const includeAllPlans =
      String(includeAll || '')
        .trim()
        .toLowerCase() === 'true';
    return this.plansService.findAllByProduct({
      productCode,
      includeAll: includeAllPlans,
    });
  }

  @Get('products')
  async listProducts() {
    return this.plansService.listProducts();
  }

  @Put(':id')
  @UseGuards(AuthGuard('jwt'))
  async update(
    @Param('id') id: string,
    @Body() updatePlanDto: any,
    @Req() req: any,
  ) {
    this.assertSuperAdmin(req);
    await this.assertPlansEditable();
    return this.plansService.update(id, updatePlanDto);
  }

  @Delete(':id')
  @UseGuards(AuthGuard('jwt'))
  async remove(@Param('id') id: string, @Req() req: any) {
    this.assertSuperAdmin(req);
    await this.assertPlansEditable();
    return this.plansService.remove(id);
  }
}
