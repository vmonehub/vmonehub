import { Module } from '@nestjs/common';
import { BillxTenantListener } from './billx-tenant.listener';

@Module({
  providers: [BillxTenantListener],
})
export class BillxListenersModule {}
