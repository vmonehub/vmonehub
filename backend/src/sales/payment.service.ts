import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PaymentStatus } from '@prisma/client';

@Injectable()
export class PaymentService {
    constructor(private prisma: PrismaService) { }

    /**
     * Create a new payment request
     */
    async createPaymentRequest(data: {
        quotationNumber: string;
        businessName: string;
        contactEmail: string;
        contactPhone: string;
        amount: number;
        gstAmount?: number;
        totalAmount: number;
        salesId: string;
        metadata?: any;
    }) {
        // Generate UPI QR code data
        const upiId = process.env.UPI_ID || 'merchant@upi';
        const merchantName = process.env.MERCHANT_NAME || 'VMark Ledger';

        const qrCodeData = `upi://pay?pa=${upiId}&pn=${encodeURIComponent(merchantName)}&am=${data.totalAmount}&cu=INR&tn=${encodeURIComponent(`Payment for ${data.quotationNumber}`)}`;

        // Create payment request
        const paymentRequest = await this.prisma.paymentRequest.create({
            data: {
                quotationNumber: data.quotationNumber,
                businessName: data.businessName,
                contactEmail: data.contactEmail,
                contactPhone: data.contactPhone,
                amount: data.amount,
                gstAmount: data.gstAmount || 0,
                totalAmount: data.totalAmount,
                qrCodeData,
                salesId: data.salesId,
                metadata: data.metadata || {},
                status: PaymentStatus.PENDING,
            },
            include: {
                salesExecutive: {
                    select: {
                        id: true,
                        name: true,
                    },
                },
            },
        });

        return paymentRequest;
    }

    /**
     * Get payment request by ID
     */
    async getPaymentRequest(id: string) {
        return this.prisma.paymentRequest.findUnique({
            where: { id },
            include: {
                salesExecutive: {
                    select: {
                        id: true,
                        name: true,
                    },
                },
            },
        });
    }

    /**
     * Get payment request by quotation number
     */
    async getPaymentByQuotation(quotationNumber: string) {
        return this.prisma.paymentRequest.findUnique({
            where: { quotationNumber },
            include: {
                salesExecutive: {
                    select: {
                        id: true,
                        name: true,
                    },
                },
            },
        });
    }

    /**
     * Mark payment as paid (by customer or sales)
     */
    async markAsPaid(id: string, transactionId?: string) {
        return this.prisma.paymentRequest.update({
            where: { id },
            data: {
                status: PaymentStatus.PAID,
                paidAt: new Date(),
                transactionId,
            },
        });
    }

    /**
     * Verify payment (by admin or sales)
     */
    async verifyPayment(id: string, verifiedBy: string, paymentMethod?: string) {
        return this.prisma.paymentRequest.update({
            where: { id },
            data: {
                status: PaymentStatus.VERIFIED,
                verifiedAt: new Date(),
                verifiedBy,
                paymentMethod: paymentMethod || 'UPI',
            },
        });
    }

    /**
     * Get all pending payments
     */
    async getPendingPayments() {
        return this.prisma.paymentRequest.findMany({
            where: {
                status: {
                    in: [PaymentStatus.PENDING, PaymentStatus.PAID],
                },
            },
            include: {
                salesExecutive: {
                    select: {
                        id: true,
                        name: true,
                    },
                },
            },
            orderBy: {
                createdAt: 'desc',
            },
        });
    }

    /**
     * Get payments by sales executive
     */
    async getPaymentsBySales(salesId: string) {
        return this.prisma.paymentRequest.findMany({
            where: { salesId },
            orderBy: {
                createdAt: 'desc',
            },
        });
    }

    /**
     * Update payment status
     */
    async updatePaymentStatus(id: string, status: PaymentStatus) {
        return this.prisma.paymentRequest.update({
            where: { id },
            data: { status },
        });
    }
}
