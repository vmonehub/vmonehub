import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  Request,
} from '@nestjs/common';
import { StockAdjustmentService } from './stock-adjustment.service';
import { AuthGuard } from '@nestjs/passport';
import { FeatureGuard } from '../common/guards/feature.guard';
import { Feature } from '../common/decorators/feature.decorator';

@Controller('stock-adjustment')
export class StockAdjustmentController {
  constructor(
    private readonly stockAdjustmentService: StockAdjustmentService,
  ) {}

  @UseGuards(AuthGuard('jwt'))
  @UseGuards(FeatureGuard)
  @Feature('inventory_advanced')
  @Post()
  create(@Body() body: any, @Request() req: any) {
    const tenantId = req.user.tenantId;
    return this.stockAdjustmentService.create(body, tenantId);
  }

  @UseGuards(AuthGuard('jwt'))
  @UseGuards(FeatureGuard)
  @Feature('inventory_advanced')
  @Get()
  findAll(@Request() req: any) {
    const tenantId = req.user.tenantId;
    return this.stockAdjustmentService.findAll(tenantId);
  }

  @UseGuards(AuthGuard('jwt'))
  @UseGuards(FeatureGuard)
  @Feature('inventory_advanced')
  @Get('item/:itemId')
  findByItem(@Param('itemId') itemId: string, @Request() req: any) {
    const tenantId = req.user.tenantId;
    return this.stockAdjustmentService.findByItem(itemId, tenantId);
  }
}
