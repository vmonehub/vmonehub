import { Controller, Get, UseGuards, Request } from '@nestjs/common';
import { BranchInventoryService } from './branch-inventory.service';
import { JwtAuthGuard } from '../../../core/auth/jwt-auth.guard';
import { FeatureGuard } from '../../../core/common/guards/feature.guard';
import { Feature } from '../../../core/common/decorators/feature.decorator';

@Controller('branch-inventory')
@UseGuards(JwtAuthGuard, FeatureGuard)
export class BranchInventoryController {
  constructor(
    private readonly branchInventoryService: BranchInventoryService,
  ) {}
}
