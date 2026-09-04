import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { AddOnsService } from './add-ons.service';
import { CreateAddOnDto } from './dto/create-add-on.dto';

@Controller('add-ons')
export class AddOnsController {
  constructor(private readonly addOnsService: AddOnsService) {}

  @Get()
  findAll(@Query('planName') planName?: string) {
    if (planName) {
      return this.addOnsService.findAvailableForPlan(planName);
    }
    return this.addOnsService.findAll();
  }

  @Get('plan/:planId')
  findByPlan(@Param('planId') planId: string) {
    return this.addOnsService.findByPlan(planId);
  }

  @Post()
  create(@Body() createAddOnDto: CreateAddOnDto) {
    return this.addOnsService.create(createAddOnDto);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() updateAddOnDto: any) {
    return this.addOnsService.update(id, updateAddOnDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.addOnsService.remove(id);
  }
}
