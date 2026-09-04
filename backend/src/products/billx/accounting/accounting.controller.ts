import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../../core/auth/jwt-auth.guard';
import { AccountingService } from './accounting.service';

@Controller('accounting')
@UseGuards(JwtAuthGuard)
export class AccountingController {
  constructor(private readonly accountingService: AccountingService) {}

  @Get('chart-of-accounts')
  listChartOfAccounts(@Request() req) {
    return this.accountingService.listChartOfAccounts(req.user.tenantId);
  }

  @Post('chart-of-accounts')
  createAccount(@Request() req, @Body() body: any) {
    return this.accountingService.createAccount(req.user.tenantId, body);
  }

  @Patch('chart-of-accounts/:id')
  updateAccount(@Request() req, @Param('id') id: string, @Body() body: any) {
    return this.accountingService.updateAccount(req.user.tenantId, id, body);
  }

  @Delete('chart-of-accounts/:id')
  deleteAccount(@Request() req, @Param('id') id: string) {
    return this.accountingService.deleteAccount(req.user.tenantId, id);
  }

  @Get('journal-entries')
  listJournalEntries(
    @Request() req,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('sourceType') sourceType?: string,
  ) {
    return this.accountingService.listJournalEntries(req.user.tenantId, {
      startDate,
      endDate,
      sourceType,
    });
  }

  @Post('journal-entries')
  createJournalEntry(@Request() req, @Body() body: any) {
    return this.accountingService.createJournalEntry(
      req.user.tenantId,
      req.user.userId || req.user.id,
      body,
    );
  }

  @Get('general-ledger')
  getGeneralLedger(
    @Request() req,
    @Query('accountId') accountId: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.accountingService.getGeneralLedger(
      req.user.tenantId,
      accountId,
      startDate,
      endDate,
    );
  }

  @Get('trial-balance')
  getTrialBalance(@Request() req, @Query('endDate') endDate?: string) {
    return this.accountingService.getTrialBalance(req.user.tenantId, endDate);
  }

  @Get('profit-loss')
  getProfitAndLoss(
    @Request() req,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.accountingService.getProfitAndLoss(
      req.user.tenantId,
      startDate,
      endDate,
    );
  }

  @Get('balance-sheet')
  getBalanceSheet(@Request() req, @Query('endDate') endDate?: string) {
    return this.accountingService.getBalanceSheet(req.user.tenantId, endDate);
  }

  @Get('cash-flow')
  getCashFlow(
    @Request() req,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.accountingService.getCashFlow(
      req.user.tenantId,
      startDate,
      endDate,
    );
  }

  @Post('bank-statements/import')
  importBankStatement(@Request() req, @Body() body: any) {
    return this.accountingService.importBankStatement(req.user.tenantId, body);
  }

  @Get('bank-statements')
  listBankStatements(
    @Request() req,
    @Query('accountId') accountId?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('unreconciledOnly') unreconciledOnly?: string,
  ) {
    return this.accountingService.listBankStatements(req.user.tenantId, {
      accountId,
      startDate,
      endDate,
      unreconciledOnly: String(unreconciledOnly || '') === 'true',
    });
  }

  @Patch('bank-statements/:id/reconcile')
  reconcileBankStatement(
    @Request() req,
    @Param('id') id: string,
    @Body() body: { journalLineId?: string },
  ) {
    return this.accountingService.reconcileBankStatement(
      req.user.tenantId,
      id,
      body?.journalLineId,
    );
  }

  @Patch('bank-statements/:id/unreconcile')
  unreconcileBankStatement(@Request() req, @Param('id') id: string) {
    return this.accountingService.unreconcileBankStatement(
      req.user.tenantId,
      id,
    );
  }

  @Get('bank-reconciliation')
  getBankReconciliation(
    @Request() req,
    @Query('accountId') accountId: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.accountingService.getBankReconciliation(
      req.user.tenantId,
      accountId,
      startDate,
      endDate,
    );
  }
}
