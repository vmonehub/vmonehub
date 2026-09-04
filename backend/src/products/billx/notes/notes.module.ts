import { Module } from '@nestjs/common';
import { AccountingModule } from '../accounting/accounting.module';
import { LedgerModule } from '../ledger/ledger.module';
import { PrismaModule } from '../../../core/prisma/prisma.module';
import { BranchInventoryModule } from '../branch-inventory/branch-inventory.module';
import { CreditNoteController } from './credit-note.controller';
import { DebitNoteController } from './debit-note.controller';
import { NotesService } from './notes.service';

@Module({
  imports: [
    PrismaModule,
    AccountingModule,
    LedgerModule,
    BranchInventoryModule,
  ],
  controllers: [CreditNoteController, DebitNoteController],
  providers: [NotesService],
  exports: [NotesService],
})
export class NotesModule {}
