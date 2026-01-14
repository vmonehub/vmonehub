import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PlansService {
    constructor(private prisma: PrismaService) { }

    async create(data: any) {
        return this.prisma.plan.create({
            data: {
                name: data.name,
                price: data.price,
                interval: data.interval,
                description: data.description,
                config: data.config || {}
            }
        });
    }

    async findAll() {
        return this.prisma.plan.findMany();
    }
}
