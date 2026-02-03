import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ReportsService {
    constructor(private prisma: PrismaService) { }

    async getDashboardMetrics(tenantId: string, start?: string, end?: string) {
        const startDate = start ? new Date(start) : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
        const endDate = end ? new Date(end) : new Date();

        const invoices = await this.prisma.invoice.findMany({
            where: {
                tenantId,
                createdAt: { gte: startDate, lte: endDate },
                status: { not: 'DRAFT' } // Exclude drafts
            },
            include: { items: true }
        });

        const totalSales = invoices.reduce((sum, inv) => sum + Number(inv.grandTotal), 0);
        const totalPaid = invoices.reduce((sum, inv) => sum + Number(inv.amountPaid), 0);

        // Outstanding (Logic: Sum of balanceDue of all UNPAID/PARTIAL invoices till now)
        // Note: Outstanding is accumulating, so we might want total outstanding irrespective of date range, or within range. 
        // Usually, Total Outstanding is a snapshot.
        const allOutstandingInvoices = await this.prisma.invoice.findMany({
            where: {
                tenantId,
                balanceDue: { gt: 0 }
            }
        });
        const totalOutstanding = allOutstandingInvoices.reduce((sum, inv) => sum + Number(inv.balanceDue), 0);

        return {
            totalSales,
            totalPaid,
            totalOutstanding,
            invoiceCount: invoices.length
        };
    }

    async getOutstandingReport(tenantId: string) {
        const customers = await this.prisma.customer.findMany({
            where: { tenantId },
            include: {
                invoices: {
                    where: { balanceDue: { gt: 0 } }
                }
            }
        });

        // Filter out customers with 0 balance
        return customers
            .map(c => {
                const totalDue = c.invoices.reduce((sum, inv) => sum + Number(inv.balanceDue), 0);
                return {
                    id: c.id,
                    name: c.name,
                    phone: c.phone,
                    totalDue,
                    invoices: c.invoices.map(i => ({
                        id: i.id,
                        number: i.number,
                        date: i.date,
                        amount: i.grandTotal,
                        due: i.balanceDue
                    }))
                };
            })
            .filter(c => c.totalDue > 0);
    }

    async getSalesSummary(tenantId: string, start?: string, end?: string) {
        const startDate = start ? new Date(start) : new Date(0); // All time if not specified
        const endDate = end ? new Date(end) : new Date();

        const invoices = await this.prisma.invoice.findMany({
            where: {
                tenantId,
                createdAt: { gte: startDate, lte: endDate }
            },
            include: { customer: true, items: true }
        });

        return invoices.map(i => ({
            id: i.id,
            date: i.date,
            number: i.number,
            customer: i.customer?.name || 'Walk-in',
            amount: i.grandTotal,
            status: i.status,
            paymentMode: i.paymentMode
        }));
    }

    async getGSTSummary(tenantId: string, start?: string, end?: string) {
        const startDate = start ? new Date(start) : new Date(0);
        const endDate = end ? new Date(end) : new Date();

        const invoices = await this.prisma.invoice.findMany({
            where: {
                tenantId,
                createdAt: { gte: startDate, lte: endDate },
                status: { not: 'DRAFT' }
            }
        });

        const totalOutputTax = invoices.reduce((sum, inv) => sum + Number(inv.taxTotal), 0);
        const taxableValue = invoices.reduce((sum, inv) => sum + Number(inv.subtotal), 0);

        return {
            totalOutputTax,
            taxableValue,
            invoiceCount: invoices.length
        };
    }

    async getProfitLoss(tenantId: string, start?: string, end?: string) {
        // Since we don't have Cost Price in Item model yet, P&L is essentially Revenue for now.
        // Future: Add Cost Price to Items and calculate Gross Profit.
        const summary = await this.getDashboardMetrics(tenantId, start, end);

        return {
            revenue: summary.totalSales,
            expenses: 0, // Placeholder
            netProfit: summary.totalSales // Placeholder
        };
    }
}
