import { Global, Module } from '@nestjs/common';
import { ProductRegistryService } from './product-registry.service';

@Global()
@Module({
  providers: [ProductRegistryService],
  exports: [ProductRegistryService],
})
export class ProductsModule {}
