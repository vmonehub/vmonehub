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
import { JwtAuthGuard } from '../../../core/auth/jwt-auth.guard';
import { NotesService } from './notes.service';

@Controller('debit-note')
@UseGuards(JwtAuthGuard)
export class DebitNoteController {
  constructor(private readonly notesService: NotesService) {}

  @Post('create')
  create(@Body() body: any, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.notesService.createDebitNote(tenantId, body, req.user);
  }

  @Get('register')
  getRegister(@Query() query: any, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.notesService.getDebitNoteRegister(tenantId, query);
  }

  @Get('view/:id')
  getView(@Param('id') id: string, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.notesService.getDebitNoteById(tenantId, id);
  }

  @Post('settle')
  settle(@Body() body: any, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.notesService.settleDebitNote(tenantId, body, req.user);
  }
}
