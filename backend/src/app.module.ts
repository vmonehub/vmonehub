import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { TenantsModule } from './tenants/tenants.module';
import { SalesModule } from './sales/sales.module';
import { InvoicesModule } from './invoices/invoices.module';
import { PlansModule } from './plans/plans.module';
import { AddOnsModule } from './add-ons/add-ons.module';
import { CustomersModule } from './customers/customers.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { ItemsModule } from './items/items.module';
import { MasterDataModule } from './master-data/master-data.module';
import { LedgerModule } from './ledger/ledger.module';
import { ReportsModule } from './reports/reports.module';
import { SuppliersModule } from './suppliers/suppliers.module';
import { ExpensesModule } from './expenses/expenses.module';
import { StockAdjustmentModule } from './stock-adjustment/stock-adjustment.module';
import { PurchasesModule } from './purchases/purchases.module';
import { SubscriptionsModule } from './subscriptions/subscriptions.module';
import { SettingsModule } from './settings/settings.module';
import { TenantAccountsModule } from './tenant-accounts/tenant-accounts.module';
import { NotificationsModule } from './notifications/notifications.module';
import { AccountingModule } from './accounting/accounting.module';
import { NotesModule } from './notes/notes.module';
import { MailModule } from './mail/mail.module';
import { SystemAlertsModule } from './system-alerts/system-alerts.module';
import { ImportsModule } from './imports/imports.module';
import { WaitlistModule } from './waitlist/waitlist.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    MailModule,
    AuthModule,
    TenantsModule,
    SalesModule,
    InvoicesModule,
    PlansModule,
    AddOnsModule,
    CustomersModule,
    DashboardModule,
    ItemsModule,
    MasterDataModule,
    LedgerModule,
    ReportsModule,
    SuppliersModule,
    ExpensesModule,
    StockAdjustmentModule,
    PurchasesModule,
    SubscriptionsModule,
    SettingsModule,
    TenantAccountsModule,
    NotificationsModule,
    AccountingModule,
    NotesModule,
    SystemAlertsModule,
    ImportsModule,
    WaitlistModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
