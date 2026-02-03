import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AddOnsService {
    constructor(private prisma: PrismaService) { }

    async findAll() {
        return this.prisma.addOn.findMany();
    }

    async create(data: any) {
        return this.prisma.addOn.create({
            data: {
                name: data.name,
                type: data.type,
                price: data.price,
                description: data.description
            }
        });
    }
}
