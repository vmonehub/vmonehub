import { Global, Module } from '@nestjs/common';
import { ProductRegistryService } from './product-registry.service';
import { ProductContextGuard } from './product-context.guard';

@Global()
@Module({
  providers: [ProductRegistryService, ProductContextGuard],
  exports: [ProductRegistryService, ProductContextGuard],
})
export class ProductsModule {}
