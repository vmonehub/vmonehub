"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const bcrypt = __importStar(require("bcrypt"));
const prisma = new client_1.PrismaClient();
async function main() {
    console.log('Seeding Revised Subscription Architecture...');
    const plansData = [
        {
            name: 'Trial',
            description: '7-day trial with full module access (100 invoices)',
            monthlyPrice: 0,
            yearlyPrice: 0,
            userLimit: 50,
            branchLimit: 20,
            invoiceLimit: 100,
            features: [
                'contacts_advanced', 'contacts_bulk_import', 'purchases_advanced', 'expenses_advanced',
                'inventory_advanced', 'inventory_bulk_import', 'reports_advanced',
                'advanced_supplier', 'advanced_purchase', 'advanced_inventory', 'advanced_reports',
                'basic_customer', 'basic_purchase', 'expense_management',
                'billing', 'quotation',
                'batch_expiry', 'stock_adjustments',
                'cloud_backup', 'tally_export', 'whatsapp_api', 'whatsapp_reminders',
                'quote_to_invoice', 'e_invoice', 'e_way_bill', 'priority_support',
            ],
        },
        {
            name: 'Starter',
            description: 'GST Compliant Billing for Small Shops',
            monthlyPrice: 199,
            yearlyPrice: 1999,
            userLimit: 1,
            branchLimit: 1,
            invoiceLimit: 500,
            features: [
                'contacts_basic', 'purchases_basic', 'expenses_basic', 'inventory_basic', 'reports_basic',
                'basic_customer', 'basic_purchase', 'expense_management', 'basic_inventory', 'basic_reports', 'basic_supplier',
                'billing', 'quotation',
            ],
        },
        {
            name: 'Standard',
            description: 'Advanced Inventory & Management',
            monthlyPrice: 349,
            yearlyPrice: 3499,
            userLimit: 2,
            branchLimit: 1,
            invoiceLimit: 2000,
            features: [
                'contacts_basic', 'purchases_basic', 'expenses_basic', 'inventory_advanced', 'inventory_bulk_import', 'reports_basic',
                'basic_customer', 'basic_purchase', 'expense_management', 'advanced_inventory', 'basic_reports',
                'billing', 'quotation', 'batch_expiry', 'stock_adjustments',
            ],
        },
        {
            name: 'Professional',
            description: 'Scaling Business & Cloud Integration',
            monthlyPrice: 599,
            yearlyPrice: 5999,
            userLimit: 3,
            branchLimit: 2,
            invoiceLimit: 10000,
            features: [
                'contacts_advanced', 'contacts_bulk_import', 'purchases_advanced', 'expenses_advanced',
                'inventory_advanced', 'inventory_bulk_import', 'reports_advanced',
                'advanced_supplier', 'advanced_purchase', 'advanced_inventory', 'advanced_reports',
                'basic_customer', 'basic_purchase', 'expense_management',
                'billing', 'quotation',
                'batch_expiry', 'stock_adjustments',
                'cloud_backup', 'tally_export', 'whatsapp_api', 'whatsapp_reminders',
            ],
        },
        {
            name: 'Enterprise',
            description: 'All-inclusive Enterprise Solution',
            monthlyPrice: 799,
            yearlyPrice: 7999,
            userLimit: 5,
            branchLimit: 3,
            invoiceLimit: 999999,
            features: [
                'contacts_advanced', 'contacts_bulk_import', 'purchases_advanced', 'expenses_advanced',
                'inventory_advanced', 'inventory_bulk_import', 'reports_advanced',
                'advanced_supplier', 'advanced_purchase', 'advanced_inventory', 'advanced_reports',
                'basic_customer', 'basic_purchase', 'expense_management',
                'billing', 'quotation',
                'batch_expiry', 'stock_adjustments',
                'cloud_backup', 'tally_export', 'whatsapp_api', 'whatsapp_reminders',
                'quote_to_invoice', 'e_invoice', 'e_way_bill', 'priority_support',
            ],
        }
    ];
    const createdPlans = [];
    for (const planData of plansData) {
        let plan = await prisma.plan.findFirst({
            where: { name: planData.name }
        });
        if (plan) {
            plan = await prisma.plan.update({
                where: { id: plan.id },
                data: {
                    description: planData.description,
                    monthlyPrice: planData.monthlyPrice,
                    yearlyPrice: planData.yearlyPrice,
                    userLimit: planData.userLimit,
                    branchLimit: planData.branchLimit,
                    invoiceLimit: planData.invoiceLimit,
                },
            });
        }
        else {
            plan = await prisma.plan.create({
                data: {
                    name: planData.name,
                    description: planData.description,
                    monthlyPrice: planData.monthlyPrice,
                    yearlyPrice: planData.yearlyPrice,
                    userLimit: planData.userLimit,
                    branchLimit: planData.branchLimit,
                    invoiceLimit: planData.invoiceLimit,
                    trialDays: 14,
                    isActive: true,
                },
            });
        }
        await prisma.planFeature.deleteMany({ where: { planId: plan.id } });
        for (const featureKey of planData.features) {
            await prisma.planFeature.create({
                data: {
                    planId: plan.id,
                    featureKey,
                    isEnabled: true,
                },
            });
        }
        createdPlans.push(plan);
        console.log(`✓ Plan: ${plan.name}`);
    }
    const addOnsData = [
        {
            name: 'Inventory Pro Pack',
            description: 'Advanced inventory management bundle',
            type: client_1.AddOnType.BUNDLE,
            priceYearly: 799,
            features: ['inventory_advanced', 'inventory_bulk_import', 'advanced_inventory', 'batch_expiry', 'stock_adjustments'],
            availablePlans: ['Trial', 'Starter'],
        },
        {
            name: 'Contacts Pro Pack',
            description: 'Unlock advanced contacts and bulk import',
            type: client_1.AddOnType.BUNDLE,
            priceYearly: 699,
            features: ['contacts_advanced', 'contacts_bulk_import', 'advanced_supplier'],
            availablePlans: ['Trial', 'Starter', 'Standard'],
        },
        {
            name: 'Reports Pro Pack',
            description: 'Unlock advanced reporting and analytics',
            type: client_1.AddOnType.BUNDLE,
            priceYearly: 799,
            features: ['reports_advanced', 'advanced_reports'],
            availablePlans: ['Trial', 'Starter', 'Standard'],
        },
        {
            name: 'Automation Pack',
            description: 'Cloud backup and integrations',
            type: client_1.AddOnType.BUNDLE,
            priceYearly: 999,
            features: ['cloud_backup', 'tally_export', 'whatsapp_api', 'whatsapp_reminders'],
            availablePlans: ['Trial', 'Starter', 'Standard'],
        },
        {
            name: 'Compliance Pack',
            description: 'E-Invoice and E-Way Bill compliance',
            type: client_1.AddOnType.BUNDLE,
            priceYearly: 1499,
            features: ['quote_to_invoice', 'e_invoice', 'e_way_bill'],
            availablePlans: ['Trial', 'Starter', 'Standard', 'Professional'],
        },
        {
            name: 'Scale Pack',
            description: 'Add 1 User and 1 Branch',
            type: client_1.AddOnType.COUNT,
            priceYearly: 499,
            features: [],
            availablePlans: ['Trial', 'Starter', 'Standard', 'Professional', 'Enterprise'],
        },
        {
            name: 'Invoice Booster +1000',
            description: 'Add 1000 invoices per year',
            type: client_1.AddOnType.COUNT,
            priceYearly: 499,
            features: [],
            availablePlans: ['Trial', 'Starter', 'Standard', 'Professional'],
        },
        {
            name: 'Invoice Booster +5000',
            description: 'Add 5000 invoices per year',
            type: client_1.AddOnType.COUNT,
            priceYearly: 1499,
            features: [],
            availablePlans: ['Trial', 'Starter', 'Standard', 'Professional'],
        },
    ];
    for (const addonData of addOnsData) {
        let addon = await prisma.addOn.findFirst({
            where: { name: addonData.name }
        });
        if (addon) {
            addon = await prisma.addOn.update({
                where: { id: addon.id },
                data: {
                    description: addonData.description,
                    type: addonData.type,
                    priceYearly: addonData.priceYearly,
                    isActive: true,
                },
            });
        }
        else {
            addon = await prisma.addOn.create({
                data: {
                    name: addonData.name,
                    description: addonData.description,
                    type: addonData.type,
                    priceYearly: addonData.priceYearly,
                    isActive: true,
                },
            });
        }
        await prisma.addonFeature.deleteMany({ where: { addonId: addon.id } });
        await prisma.addonPlanMapping.deleteMany({ where: { addonId: addon.id } });
        for (const featureKey of addonData.features) {
            await prisma.addonFeature.create({
                data: {
                    addonId: addon.id,
                    featureKey,
                },
            });
        }
        for (const planName of addonData.availablePlans) {
            const plan = createdPlans.find(p => p.name === planName);
            if (plan) {
                await prisma.addonPlanMapping.create({
                    data: {
                        addonId: addon.id,
                        planId: plan.id,
                        isAvailable: true,
                    },
                });
            }
        }
        console.log(`✓ Add-on: ${addon.name}`);
    }
    console.log('Seeding Users...');
    const defaultAdminEmail = String(process.env.DEFAULT_SUPER_ADMIN_EMAIL || '')
        .trim()
        .toLowerCase();
    const defaultAdminPassword = String(process.env.DEFAULT_SUPER_ADMIN_PASSWORD || '');
    if (!defaultAdminEmail || !defaultAdminPassword) {
        console.log('⚠️ Skipping SUPER_ADMIN seed: set DEFAULT_SUPER_ADMIN_EMAIL and DEFAULT_SUPER_ADMIN_PASSWORD to create/update admin.');
    }
    else {
        if (defaultAdminPassword.length < 8) {
            throw new Error('DEFAULT_SUPER_ADMIN_PASSWORD must be at least 8 characters');
        }
        const adminHash = await bcrypt.hash(defaultAdminPassword, 10);
        await prisma.user.upsert({
            where: { email: defaultAdminEmail },
            update: {
                passwordHash: adminHash,
                role: client_1.UserRole.SUPER_ADMIN,
            },
            create: {
                email: defaultAdminEmail,
                passwordHash: adminHash,
                role: client_1.UserRole.SUPER_ADMIN,
            },
        });
        console.log(`✓ Super admin ready: ${defaultAdminEmail}`);
    }
    console.log('Seeding HSN/SAC master data...');
    const hsnData = [
        { code: '8471', description: 'Automatic data processing machines', gstRate: 18, type: 'GOODS' },
        { code: '8473', description: 'Parts and accessories for computers', gstRate: 18, type: 'GOODS' },
        { code: '8517', description: 'Telephone sets, mobile phones', gstRate: 18, type: 'GOODS' },
        { code: '1006', description: 'Rice', gstRate: 5, type: 'GOODS' },
        { code: '1001', description: 'Wheat and meslin', gstRate: 5, type: 'GOODS' },
        { code: '0402', description: 'Milk and cream', gstRate: 5, type: 'GOODS' },
        { code: '1701', description: 'Cane or beet sugar', gstRate: 5, type: 'GOODS' },
        { code: '6109', description: 'T-shirts, singlets', gstRate: 5, type: 'GOODS' },
        { code: '6203', description: 'Mens suits, trousers', gstRate: 12, type: 'GOODS' },
        { code: '4820', description: 'Registers, notebooks', gstRate: 12, type: 'GOODS' },
        { code: '9608', description: 'Pens, pencils', gstRate: 12, type: 'GOODS' },
        { code: '998314', description: 'Information technology software services', gstRate: 18, type: 'SERVICES' },
        { code: '996511', description: 'Accounting, auditing and book-keeping services', gstRate: 18, type: 'SERVICES' },
        { code: '997212', description: 'Consulting services', gstRate: 18, type: 'SERVICES' },
        { code: '996331', description: 'Transport of goods by road', gstRate: 5, type: 'SERVICES' },
    ];
    for (const hsn of hsnData) {
        await prisma.hSNMaster.upsert({
            where: { code: hsn.code },
            update: {},
            create: {
                code: hsn.code,
                description: hsn.description,
                gstRate: hsn.gstRate,
                type: hsn.type,
            },
        });
    }
    console.log(`✓ Created ${hsnData.length} HSN/SAC codes`);
    console.log('✅ Seeding Complete!');
}
main()
    .catch((e) => {
    console.error(e);
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
});
//# sourceMappingURL=seed.js.map