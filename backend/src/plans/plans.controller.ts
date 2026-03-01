import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import { PlansService } from './plans.service';
import { CreatePlanDto } from './dto/create-plan.dto';
import { SettingsService } from '../settings/settings.service';

@Controller('plans')
export class PlansController {
  constructor(
    private readonly plansService: PlansService,
    private readonly settingsService: SettingsService,
  ) {}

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
  async create(@Body() createPlanDto: CreatePlanDto) {
    await this.assertPlansEditable();
    return this.plansService.create(createPlanDto);
  }

  @Get()
  async findAll() {
    return this.plansService.findAll();
  }

  @Put(':id')
  async update(@Param('id') id: string, @Body() updatePlanDto: any) {
    await this.assertPlansEditable();
    return this.plansService.update(id, updatePlanDto);
  }

  @Delete(':id')
  async remove(@Param('id') id: string) {
    await this.assertPlansEditable();
    return this.plansService.remove(id);
  }
}
