import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { NotesService } from './notes.service';

@Controller(['credit-note', 'credit-notes'])
@UseGuards(JwtAuthGuard)
export class CreditNoteController {
  constructor(private readonly notesService: NotesService) {}

  @Get('register')
  getRegister(@Query() query: any, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.notesService.getCreditNoteRegister(tenantId, query || {});
  }

  @Get('list')
  getList(@Query() query: any, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.notesService.getCreditNoteRegister(tenantId, query || {});
  }

  @Get('view/:id')
  findOne(@Param('id') id: string, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.notesService.getCreditNoteById(tenantId, id);
  }

  @Get('issued/:invoiceId')
  findIssuedByInvoice(@Param('invoiceId') invoiceId: string, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.notesService.findIssuedCreditNoteByInvoice(
      tenantId,
      invoiceId,
    );
  }

  @Post('create')
  create(@Body() body: any, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.notesService.createCreditNote(tenantId, body, req.user);
  }

  @Post('settle')
  settle(@Body() body: any, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.notesService.settleCreditNote(tenantId, body, req.user);
  }
}
