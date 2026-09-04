import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import { LedgerService } from './ledger.service';
import { AuthGuard } from '@nestjs/passport';
import { GlobalRole, TenantRole } from '@prisma/client';
import { Roles } from '../../../core/auth/roles.decorator';
import { RolesGuard } from '../../../core/auth/roles.guard';

@Controller('ledger')
@UseGuards(AuthGuard('jwt'))
export class LedgerController {
  constructor(private readonly ledgerService: LedgerService) {}

  @Get(':customerId')
  getHistory(
    @Request() req,
    @Param('customerId') customerId: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('type') type?: string,
  ) {
    return this.ledgerService.getHistory(req.user.tenantId, customerId, {
      startDate,
      endDate,
      type,
    });
  }

  @Post('advance')
  @UseGuards(RolesGuard)
  @Roles(TenantRole.ADMIN, TenantRole.USER)
  recordAdvance(
    @Request() req,
    @Body()
    body: {
      customerId: string;
      amount: number;
      paymentMode: string;
      description?: string;
    },
  ) {
    return this.ledgerService.recordAdvance(
      req.user.tenantId,
      body.customerId,
      body.amount,
      body.paymentMode,
      body.description,
    );
  }

  @Post('close-invoice')
  @UseGuards(RolesGuard)
  @Roles(TenantRole.ADMIN, TenantRole.USER)
  closeInvoice(
    @Request() req,
    @Body()
    body: { invoiceId: string; closingAmount: number; description: string },
  ) {
    return this.ledgerService.closeInvoiceManually(
      req.user.tenantId,
      body.invoiceId,
      body.closingAmount,
      body.description,
    );
  }
}
