import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class InvoicesService {
    constructor(private prisma: PrismaService) { }

    async create(tenantId: string, data: any) {
        // data: { customerName, items: [{ name, price, quantity, taxRate }] }

        // 1. Create Customer if needed (simplified logic)
        let customerId = data.customerId;
        if (!customerId && data.customerName) {
            const customer = await this.prisma.customer.create({
                data: {
                    tenantId,
                    name: data.customerName,
                    phone: data.customerPhone
                }
            });
            customerId = customer.id;
        }

        // 2. Calculate Totals
        let subtotal = 0;
        let taxTotal = 0;
        const invoiceItemsData: any[] = [];

        for (const item of data.items) {
            const lineTotal = item.price * item.quantity;
            const lineTax = lineTotal * (item.taxRate / 100);

            subtotal += lineTotal;
            taxTotal += lineTax;

            invoiceItemsData.push({
                description: item.name,
                quantity: item.quantity,
                unitPrice: item.price,
                taxRate: item.taxRate,
                total: lineTotal + lineTax
            });
        }

        const grandTotal = subtotal + taxTotal;

        // 3. Create Invoice
        const invoice = await this.prisma.invoice.create({
            data: {
                tenantId,
                customerId,
                number: `INV-${Date.now()}`, // Simple ID generation
                subtotal,
                taxTotal,
                grandTotal,
                status: 'PAID', // Assuming instant payment for retail
                paymentStatus: 'PAID',
                items: {
                    create: invoiceItemsData
                }
            },
            include: {
                items: true,
                customer: true
            }
        });

        return invoice;
    }

    async findAll(tenantId: string) {
        return this.prisma.invoice.findMany({
            where: { tenantId },
            include: { customer: true, items: true },
            orderBy: { createdAt: 'desc' }
        });
    }
}
