import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PlansService {
    constructor(private prisma: PrismaService) { }

    async create(data: any) {
        // Expect data.pricing to be array of { region, price, interval }
        const pricingData = data.pricing?.map((p: any) => ({
            region: p.region,
            price: p.price,
            interval: p.interval || 'YEARLY'
        })) || [];

        return this.prisma.plan.create({
            data: {
                name: data.name,
                description: data.description,
                config: data.config || {},
                pricing: {
                    create: pricingData
                }
            },
            include: {
                pricing: true
            }
        });
    }

    async findAll() {
        return this.prisma.plan.findMany({
            include: {
                pricing: true
            }
        });
    }
}
