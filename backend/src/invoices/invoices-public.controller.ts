import { Controller, Get, Param } from '@nestjs/common';
import { InvoicesService } from './invoices.service';

@Controller('invoices/public')
export class InvoicesPublicController {
  constructor(private readonly invoicesService: InvoicesService) {}

  @Get(':token')
  getPublicInvoice(@Param('token') token: string) {
    return this.invoicesService.getPublicInvoiceByShareToken(token);
  }
}
