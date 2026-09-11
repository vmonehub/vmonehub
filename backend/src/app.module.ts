import { Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ProductsModule } from './core/products/products.module';
import { OutboxModule } from './core/outbox/outbox.module';
import { BillxListenersModule } from './products/billx/listeners/billx-listeners.module';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AppCacheModule } from './core/cache/cache.module';
import { AuditModule } from './core/audit/audit.module';
import { PrismaModule } from './core/prisma/prisma.module';
import { AuthModule } from './core/auth/auth.module';
import { TenantsModule } from './core/tenants/tenants.module';
import { SalesModule } from './products/billx/sales/sales.module';
import { InvoicesModule } from './products/billx/invoices/invoices.module';
import { PlansModule } from './core/plans/plans.module';
import { AddOnsModule } from './core/add-ons/add-ons.module';
import { CustomersModule } from './products/billx/customers/customers.module';
import { DashboardModule } from './core/dashboard/dashboard.module';
import { ItemsModule } from './products/billx/items/items.module';
import { MasterDataModule } from './core/master-data/master-data.module';
import { LedgerModule } from './products/billx/ledger/ledger.module';
import { ReportsModule } from './products/billx/reports/reports.module';
import { SuppliersModule } from './products/billx/suppliers/suppliers.module';
import { ExpensesModule } from './products/billx/expenses/expenses.module';
import { StockAdjustmentModule } from './products/billx/stock-adjustment/stock-adjustment.module';
import { PurchasesModule } from './products/billx/purchases/purchases.module';
import { SubscriptionsModule } from './core/subscriptions/subscriptions.module';
import { SettingsModule } from './core/settings/settings.module';
import { TenantAccountsModule } from './core/tenant-accounts/tenant-accounts.module';
import { NotificationsModule } from './core/notifications/notifications.module';
import { AccountingModule } from './products/billx/accounting/accounting.module';
import { NotesModule } from './products/billx/notes/notes.module';
import { MailModule } from './core/mail/mail.module';
import { SystemAlertsModule } from './core/system-alerts/system-alerts.module';
import { ImportsModule } from './products/billx/imports/imports.module';
import { WaitlistModule } from './core/waitlist/waitlist.module';
import { TeamModule } from './products/taskx/team/team.module';
import { ProjectModule } from './products/taskx/project/project.module';
import { TaskModule } from './products/taskx/task/task.module';
import { CommentModule } from './products/taskx/comment/comment.module';
import { StoragePlatformModule } from './core/storage/storage.module';

@Module({
  imports: [
    EventEmitterModule.forRoot(),
    OutboxModule,
    ProductsModule,
    BillxListenersModule,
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
    StoragePlatformModule,
  ],
  controllers: [AppController],
  providers: [AppService, { provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
