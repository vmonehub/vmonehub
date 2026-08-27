import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AppCacheModule } from './cache/cache.module';
import { AuditModule } from './audit/audit.module';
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
import { TeamModule } from './team/team.module';
import { ProjectModule } from './project/project.module';
import { TaskModule } from './task/task.module';
import { CommentModule } from './comment/comment.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 100 }]),
    AppCacheModule,
    AuditModule,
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
    TeamModule,
    ProjectModule,
    TaskModule,
    CommentModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
