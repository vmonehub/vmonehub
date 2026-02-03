import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { LedgerService } from '../ledger/ledger.service';

@Injectable()
export class InvoicesService {
    constructor(
        private prisma: PrismaService,
        private ledgerService: LedgerService
    ) { }

    async create(tenantId: string, data: any) {
        // 0. CHECK PERMISSIONS & STATUS
        const tenant = await this.prisma.tenant.findUnique({
            where: { id: tenantId },
            include: { subscription: true }
        });

        if (!tenant) throw new Error('Tenant not found');

        // Check 1: Global Block
        if (!tenant.canCreateInvoice) {
            throw new Error('Invoice creation blocked: Your account is restricted. Contact support.');
        }

        // Check 2: Trial Expiry
        if (tenant.isTrial) {
            if (tenant.trialEndDate && new Date() > tenant.trialEndDate) {
                throw new Error('Trial Period Expired. Please upgrade to a paid plan to continue creating invoices.');
            }
        }
        // Check 3: Subscription Status (if not trial)
        else {
            if (!tenant.subscription) {
                throw new Error('No active subscription found. Please subscribe to a plan.');
            }

            const subStatus = tenant.subscription.status;
            if (subStatus === 'EXPIRED' || subStatus === 'CANCELLED' || subStatus === 'PAST_DUE' || subStatus === 'INACTIVE') {
                throw new Error(`Subscription is ${subStatus}. Please renew to create invoices.`);
            }
        }

        // 1. Create Customer if needed
        let customerId = data.customerId;
        if (!customerId && data.customerName) {
            const customer = await this.prisma.customer.create({
                data: {
                    tenantId,
                    name: data.customerName,
                    phone: data.customerPhone,
                    address: data.customerAddress,
                    gstin: data.customerGstin,
                    email: data.customerEmail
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
                itemId: item.id || null,
                description: item.name,
                hsnCode: item.hsnCode,
                unit: item.unit,
                quantity: item.quantity,
                unitPrice: item.price,
                taxRate: item.taxRate,
                total: lineTotal + lineTax
            });

            // 2.1 Deduct Stock if itemId is present
            if (item.id) {
                await this.prisma.item.update({
                    where: { id: item.id, tenantId },
                    data: {
                        stock: {
                            decrement: item.quantity
                        }
                    }
                });
            }
        }

        const grandTotal = subtotal + taxTotal;
        const amountPaid = Number(data.amountPaid) || 0;
        const balanceDue = Number((grandTotal - amountPaid).toFixed(2));

        let status = 'PAID';
        let paymentStatus = 'PAID';

        if (balanceDue > 0) {
            if (amountPaid > 0) {
                status = 'PARTIAL';
                paymentStatus = 'PARTIALLY_PAID';
            } else {
                status = 'UNPAID';
                paymentStatus = 'UNPAID';
            }
        }

        // 3. Create Invoice
        const invoice = await this.prisma.invoice.create({
            data: {
                tenantId,
                customerId,
                number: `INV-${Date.now()}`,
                subtotal,
                taxTotal,
                grandTotal,
                paymentMode: data.paymentMode || 'Cash',
                amountPaid,
                balanceDue,
                status,
                paymentStatus,

                // Transport & Order details
                poNumber: data.poNumber,
                vehicleNumber: data.vehicleNumber,
                transportMode: data.transportMode,
                placeOfSupply: data.placeOfSupply,

                items: {
                    create: invoiceItemsData
                }
            },
            include: {
                items: true,
                customer: true
            }
        });

        // 4. Record in Ledger if there is a customer
        if (customerId) {
            // Always record the Debit (the purchase)
            await this.ledgerService.addEntry({
                tenantId,
                customerId,
                type: 'DEBIT',
                refType: 'INVOICE',
                refId: invoice.id,
                amount: grandTotal,
                description: `Invoice ${invoice.number}`,
            });

            // If any payment was made, record the Credit
            if (Number(data.amountPaid) > 0) {
                await this.ledgerService.addEntry({
                    tenantId,
                    customerId,
                    type: 'CREDIT',
                    refType: 'PAYMENT',
                    refId: invoice.id,
                    amount: data.amountPaid,
                    description: `Payment for ${invoice.number} (${data.paymentMode})`,
                });
            }
        }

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
