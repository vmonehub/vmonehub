import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Item } from '@prisma/client';

@Injectable()
export class ItemsService {
    constructor(private prisma: PrismaService) { }

    async create(data: any, tenantId: string): Promise<Item> {
        return this.prisma.item.create({
            data: {
                ...data,
                tenantId,
            },
        });
    }

    async createBulk(items: any[], tenantId: string) {
        try {
            // Prisma createMany is efficient for bulk inserts
            // We map the items to include tenantId
            const data = items.map(item => ({
                ...item,
                tenantId,
                // Convert hsnCode to string if it's a number, or null if empty
                hsnCode: item.hsnCode ? String(item.hsnCode) : null,
                // Convert sku to string if it's a number
                sku: item.sku ? String(item.sku) : null,
                // Ensure defaults if missing
                taxRate: item.taxRate || 0,
                stock: item.stock || 0,
            }));

            return this.prisma.item.createMany({
                data,
            });
        } catch (error) {
            // Handle specific Prisma errors
            if (error.code === 'P2003') {
                throw new Error('Invalid tenant. Please ensure you are logged in correctly.');
            }
            if (error.code === 'P2002') {
                throw new Error('Duplicate item found. Some items may already exist in your inventory.');
            }
            // Re-throw other errors
            throw error;
        }
    }

    async findAll(tenantId: string): Promise<Item[]> {
        return this.prisma.item.findMany({
            where: {
                tenantId,
            },
            orderBy: {
                createdAt: 'desc',
            },
        });
    }

    async update(id: string, data: any, tenantId: string): Promise<Item> {
        // Ensure item belongs to tenant before updating
        const item = await this.prisma.item.findFirst({
            where: { id, tenantId },
        });

        if (!item) {
            throw new Error('Item not found or access denied');
        }

        return this.prisma.item.update({
            where: { id },
            data,
        });
    }

    async remove(id: string, tenantId: string): Promise<void> {
        await this.prisma.item.deleteMany({
            where: {
                id,
                tenantId, // Security check: ensure item belongs to tenant
            },
        });
    }

    async removeBulk(ids: string[], tenantId: string): Promise<void> {
        await this.prisma.item.deleteMany({
            where: {
                id: { in: ids },
                tenantId,
            },
        });
    }

    async updateBulk(items: any[], tenantId: string) {
        try {
            let updated = 0;
            let notFound = 0;

            // Update each item by matching name
            for (const item of items) {
                const existingItem = await this.prisma.item.findFirst({
                    where: {
                        name: item.name,
                        tenantId,
                    },
                });

                if (existingItem) {
                    await this.prisma.item.update({
                        where: { id: existingItem.id },
                        data: {
                            sku: item.sku ? String(item.sku) : existingItem.sku,
                            hsnCode: item.hsnCode ? String(item.hsnCode) : existingItem.hsnCode,
                            price: item.price !== undefined ? item.price : existingItem.price,
                            stock: item.stock !== undefined ? item.stock : existingItem.stock,
                            unit: item.unit || existingItem.unit,
                            taxRate: item.taxRate !== undefined ? item.taxRate : existingItem.taxRate,
                        },
                    });
                    updated++;
                } else {
                    notFound++;
                }
            }

            return {
                success: true,
                updated,
                notFound,
                message: `Updated ${updated} items. ${notFound} items not found.`,
            };
        } catch (error) {
            console.error('Error in updateBulk:', error);
            throw error;
        }
    }
}
