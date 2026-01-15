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
exports.SalesService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../prisma/prisma.service");
const client_1 = require("@prisma/client");
let SalesService = class SalesService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async createProfile(userId) {
        return this.prisma.salesExecutive.create({
            data: { userId, name: "Sales Executive" },
        });
    }
    async createExecutive(data) {
        const hash = await import('bcrypt').then(m => m.hash(data.password, 10));
        return this.prisma.$transaction(async (tx) => {
            const user = await tx.user.create({
                data: {
                    email: data.email,
                    passwordHash: hash,
                    role: 'SALES_EXECUTIVE',
                    phone: data.phone,
                }
            });
            const profile = await tx.salesExecutive.create({
                data: {
                    userId: user.id,
                    name: data.name
                }
            });
            return { user, profile };
        });
    }
    async findAll() {
        return this.prisma.salesExecutive.findMany({
            include: { user: true }
        });
    }
    async registerTenant(salesId, data) {
        const tenant = await this.prisma.tenant.create({
            data: {
                name: data.name,
                businessType: data.businessType,
                phone: data.phone,
                businessConfig: {
                    "onboardingStatus": "PENDING_PAYMENT"
                }
            }
        });
        await this.prisma.salesActivation.create({
            data: {
                salesId,
                tenantId: tenant.id,
                status: 'COMPLETED'
            }
        });
        const startDate = new Date();
        const endDate = new Date();
        endDate.setDate(startDate.getDate() + 30);
        await this.prisma.subscription.create({
            data: {
                tenantId: tenant.id,
                planId: data.planId,
                status: 'ACTIVE',
                startDate,
                endDate
            }
        });
        await this.prisma.commission.create({
            data: {
                salesId,
                tenantId: tenant.id,
                amount: 500.0,
                type: client_1.CommissionType.ACTIVATION,
                status: client_1.CommissionStatus.PENDING,
                description: `Activation bonus for ${data.name}`
            }
        });
        return tenant;
    }
    async getDashboard(salesId) {
        const profile = await this.prisma.salesExecutive.findUnique({
            where: { id: salesId },
            include: {
                activations: { include: { tenant: true } },
                commissions: true
            }
        });
        return profile;
    }
};
exports.SalesService = SalesService;
exports.SalesService = SalesService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], SalesService);
//# sourceMappingURL=sales.service.js.map