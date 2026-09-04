import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Product } from '@prisma/client';

@Injectable()
export class ProductRegistryService implements OnModuleInit {
  private productsCache: Map<string, Product> = new Map();

  constructor(private prisma: PrismaService) {}

  async onModuleInit() {
    await this.refreshProductsCache();
  }

  async refreshProductsCache() {
    const products = await this.prisma.product.findMany();
    this.productsCache.clear();
    for (const product of products) {
      this.productsCache.set(product.code.toUpperCase(), product);
    }
  }

  getAllProducts(): Product[] {
    return Array.from(this.productsCache.values());
  }

  getProductByCode(code: string): Product | undefined {
    return this.productsCache.get(code.toUpperCase());
  }

  getDefaultProductCodes(): string[] {
    // Legacy fallback: returning codes for products that must be available if no subscription is enforced
    // Eventually, all tenants MUST have explicit SubscriptionItems.
    return ['VMBILLX', 'VMTASKX'];
  }
}
