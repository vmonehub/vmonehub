"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.InvoicesService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../prisma/prisma.service");
let InvoicesService = class InvoicesService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async create(tenantId, data) {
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
        let subtotal = 0;
        let taxTotal = 0;
        const invoiceItemsData = [];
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
        const invoice = await this.prisma.invoice.create({
            data: {
                tenantId,
                customerId,
                number: `INV-${Date.now()}`,
                subtotal,
                taxTotal,
                grandTotal,
                status: 'PAID',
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
    async findAll(tenantId) {
        return this.prisma.invoice.findMany({
            where: { tenantId },
            include: { customer: true, items: true },
            orderBy: { createdAt: 'desc' }
        });
    }
};
exports.InvoicesService = InvoicesService;
exports.InvoicesService = InvoicesService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], InvoicesService);
//# sourceMappingURL=invoices.service.js.map