import { PrismaClient, RegionType, AddOnType, UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
    console.log('Seeding Revised Subscription Architecture...');

    // 1. Define Plans with NEW PRICING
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
                // Canonical module capabilities
                'contacts_advanced', 'contacts_bulk_import', 'purchases_advanced', 'expenses_advanced',
                'inventory_advanced', 'inventory_bulk_import', 'reports_advanced',
                // Legacy compatibility keys (transition period)
                'advanced_supplier', 'advanced_purchase', 'advanced_inventory', 'advanced_reports',
                'basic_customer', 'basic_purchase', 'expense_management',
                // Existing non-module features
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
                // Canonical module capabilities
                'contacts_basic', 'purchases_basic', 'expenses_basic', 'inventory_basic', 'reports_basic',
                // Legacy compatibility keys (transition period)
                'basic_customer', 'basic_purchase', 'expense_management', 'basic_inventory', 'basic_reports', 'basic_supplier',
                // Existing non-module features
                'billing', 'quotation',
            ],
        },
        {
            name: 'Standard',
            description: 'Advanced Inventory & Management',
            monthlyPrice: 349, // UPDATED from 399
            yearlyPrice: 3499,
            userLimit: 2,
            branchLimit: 1,
            invoiceLimit: 2000,
            features: [
                // Canonical module capabilities
                'contacts_basic', 'purchases_basic', 'expenses_basic', 'inventory_advanced', 'inventory_bulk_import', 'reports_basic',
                // Legacy compatibility keys (transition period)
                'basic_customer', 'basic_purchase', 'expense_management', 'advanced_inventory', 'basic_reports',
                // Existing non-module features
                'billing', 'quotation', 'batch_expiry', 'stock_adjustments',
            ],
        },
        {
            name: 'Professional',
            description: 'Scaling Business & Cloud Integration',
            monthlyPrice: 599, // UPDATED from 799
            yearlyPrice: 5999, // UPDATED from 7499
            userLimit: 3,
            branchLimit: 2,
            invoiceLimit: 10000,
            features: [
                // Canonical module capabilities
                'contacts_advanced', 'contacts_bulk_import', 'purchases_advanced', 'expenses_advanced',
                'inventory_advanced', 'inventory_bulk_import', 'reports_advanced',
                // Legacy compatibility keys (transition period)
                'advanced_supplier', 'advanced_purchase', 'advanced_inventory', 'advanced_reports',
                'basic_customer', 'basic_purchase', 'expense_management',
                // Existing non-module features
                'billing', 'quotation',
                'batch_expiry', 'stock_adjustments',
                'cloud_backup', 'tally_export', 'whatsapp_api', 'whatsapp_reminders',
            ],
        },
        {
            name: 'Enterprise',
            description: 'All-inclusive Enterprise Solution',
            monthlyPrice: 799, // UPDATED from 1499
            yearlyPrice: 7999, // UPDATED from 14999
            userLimit: 5,
            branchLimit: 3,
            invoiceLimit: 999999,
            features: [
                // Canonical module capabilities
                'contacts_advanced', 'contacts_bulk_import', 'purchases_advanced', 'expenses_advanced',
                'inventory_advanced', 'inventory_bulk_import', 'reports_advanced',
                // Legacy compatibility keys (transition period)
                'advanced_supplier', 'advanced_purchase', 'advanced_inventory', 'advanced_reports',
                'basic_customer', 'basic_purchase', 'expense_management',
                // Existing non-module features
                'billing', 'quotation',
                'batch_expiry', 'stock_adjustments',
                'cloud_backup', 'tally_export', 'whatsapp_api', 'whatsapp_reminders',
                'quote_to_invoice', 'e_invoice', 'e_way_bill', 'priority_support',
            ],
        }
    ];

    // 2. Create/Update Plans
    const createdPlans: any[] = [];
    for (const planData of plansData) {
        // Check if plan exists
        let plan = await prisma.plan.findFirst({
            where: { name: planData.name }
        });

        if (plan) {
            // Update existing plan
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
        } else {
            // Create new plan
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

        // Delete existing features
        await prisma.planFeature.deleteMany({ where: { planId: plan.id } });

        // Create features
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

    // 3. Define BUNDLED ADD-ONS
    const addOnsData = [
        {
            name: 'Inventory Pro Pack',
            description: 'Advanced inventory management bundle',
            type: AddOnType.BUNDLE,
            priceYearly: 799,
            features: ['inventory_advanced', 'inventory_bulk_import', 'advanced_inventory', 'batch_expiry', 'stock_adjustments'],
            availablePlans: ['Trial', 'Starter'], // Trial + Starter
        },
        {
            name: 'Contacts Pro Pack',
            description: 'Unlock advanced contacts and bulk import',
            type: AddOnType.BUNDLE,
            priceYearly: 699,
            features: ['contacts_advanced', 'contacts_bulk_import', 'advanced_supplier'],
            availablePlans: ['Trial', 'Starter', 'Standard'],
        },
        {
            name: 'Reports Pro Pack',
            description: 'Unlock advanced reporting and analytics',
            type: AddOnType.BUNDLE,
            priceYearly: 799,
            features: ['reports_advanced', 'advanced_reports'],
            availablePlans: ['Trial', 'Starter', 'Standard'],
        },
        {
            name: 'Automation Pack',
            description: 'Cloud backup and integrations',
            type: AddOnType.BUNDLE,
            priceYearly: 999,
            features: ['cloud_backup', 'tally_export', 'whatsapp_api', 'whatsapp_reminders'],
            availablePlans: ['Trial', 'Starter', 'Standard'], // Trial + Starter + Standard
        },
        {
            name: 'Compliance Pack',
            description: 'E-Invoice and E-Way Bill compliance',
            type: AddOnType.BUNDLE,
            priceYearly: 1499,
            features: ['quote_to_invoice', 'e_invoice', 'e_way_bill'],
            availablePlans: ['Trial', 'Starter', 'Standard', 'Professional'], // All except Enterprise
        },
        {
            name: 'Scale Pack',
            description: 'Add 1 User and 1 Branch',
            type: AddOnType.COUNT,
            priceYearly: 499,
            features: [], // This is a count-based add-on, not feature-based
            availablePlans: ['Trial', 'Starter', 'Standard', 'Professional', 'Enterprise'], // All plans
        },
        {
            name: 'Invoice Booster +1000',
            description: 'Add 1000 invoices per year',
            type: AddOnType.COUNT,
            priceYearly: 499,
            features: [],
            availablePlans: ['Trial', 'Starter', 'Standard', 'Professional'], // All except Enterprise
        },
        {
            name: 'Invoice Booster +5000',
            description: 'Add 5000 invoices per year',
            type: AddOnType.COUNT,
            priceYearly: 1499,
            features: [],
            availablePlans: ['Trial', 'Starter', 'Standard', 'Professional'], // All except Enterprise
        },
    ];

    // 4. Create/Update Add-Ons
    for (const addonData of addOnsData) {
        // Check if addon exists
        let addon = await prisma.addOn.findFirst({
            where: { name: addonData.name }
        });

        if (addon) {
            // Update existing addon
            addon = await prisma.addOn.update({
                where: { id: addon.id },
                data: {
                    description: addonData.description,
                    type: addonData.type,
                    priceYearly: addonData.priceYearly,
                    isActive: true,
                },
            });
        } else {
            // Create new addon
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

        // Delete existing features and mappings
        await prisma.addonFeature.deleteMany({ where: { addonId: addon.id } });
        await prisma.addonPlanMapping.deleteMany({ where: { addonId: addon.id } });

        // Create addon features
        for (const featureKey of addonData.features) {
            await prisma.addonFeature.create({
                data: {
                    addonId: addon.id,
                    featureKey,
                },
            });
        }

        // Create plan mappings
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

    // 5. Seed Users (Admin)
    console.log('Seeding Users...');

    const defaultAdminEmail = (process.env.DEFAULT_SUPER_ADMIN_EMAIL || 'admin@vmbillx.com').trim();
    const defaultAdminPassword = process.env.DEFAULT_SUPER_ADMIN_PASSWORD || 'admin123';

    if (!defaultAdminEmail) {
        throw new Error('DEFAULT_SUPER_ADMIN_EMAIL cannot be empty');
    }
    if (defaultAdminPassword.length < 8) {
        throw new Error('DEFAULT_SUPER_ADMIN_PASSWORD must be at least 8 characters');
    }

    const adminHash = await bcrypt.hash(defaultAdminPassword, 10);

    await prisma.user.upsert({
        where: { email: defaultAdminEmail },
        update: {
            passwordHash: adminHash,
            role: UserRole.SUPER_ADMIN,
        },
        create: {
            email: defaultAdminEmail,
            passwordHash: adminHash,
            role: UserRole.SUPER_ADMIN,
        },
    });

    console.log(`✓ Super admin ready: ${defaultAdminEmail}`);
    if (process.env.NODE_ENV !== 'production') {
        console.log(`  default password: ${defaultAdminPassword}`);
    }

    // 6. Create Sample Tenant with Subscription
    console.log('Creating sample tenant...');

    const starterPlan = createdPlans.find(p => p.name === 'Starter');

    if (starterPlan) {
        const sampleTenant = await prisma.tenant.findFirst({
            where: { name: 'Sample Store' }
        });

        if (!sampleTenant) {
            const tenant = await prisma.tenant.create({
                data: {
                    name: 'Sample Store',
                    email: 'sample@store.com',
                    phone: '9876543210',
                    gstin: '29ABCDE1234F1Z5',
                    address: '123 Main Street',
                    city: 'Bangalore',
                    state: 'Karnataka',
                    status: 'ACTIVE',
                },
            });

            // Create subscription for the tenant
            await prisma.subscription.create({
                data: {
                    tenantId: tenant.id,
                    planId: starterPlan.id,
                    status: 'ACTIVE',
                    billingCycle: 'YEARLY',
                    startDate: new Date(),
                    endDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 year from now
                },
            });

            // Create sample items for the tenant
            const sampleItems = [
                { name: 'Laptop', price: 45000, taxRate: 18 },
                { name: 'Mouse', price: 500, taxRate: 18 },
                { name: 'Rice (1kg)', price: 60, taxRate: 5 },
                { name: 'Notebook', price: 40, taxRate: 12 },
                { name: 'Pen', price: 10, taxRate: 12 },
            ];

            for (const item of sampleItems) {
                await prisma.item.create({
                    data: {
                        tenantId: tenant.id,
                        name: item.name,
                        price: item.price,
                        taxRate: item.taxRate,
                        hsnCode: '1234',
                        unit: 'PCS',
                    },
                });
            }

            console.log(`✓ Sample tenant created: ${tenant.name}`);
            console.log(`✓ Created ${sampleItems.length} sample items`);
        }
    }

    // 7. Seed HSN/SAC Master Data
    console.log('Seeding HSN/SAC master data...');

    const hsnData = [
        // Electronics
        { code: '8471', description: 'Automatic data processing machines', gstRate: 18, type: 'GOODS' },
        { code: '8473', description: 'Parts and accessories for computers', gstRate: 18, type: 'GOODS' },
        { code: '8517', description: 'Telephone sets, mobile phones', gstRate: 18, type: 'GOODS' },

        // Groceries
        { code: '1006', description: 'Rice', gstRate: 5, type: 'GOODS' },
        { code: '1001', description: 'Wheat and meslin', gstRate: 5, type: 'GOODS' },
        { code: '0402', description: 'Milk and cream', gstRate: 5, type: 'GOODS' },
        { code: '1701', description: 'Cane or beet sugar', gstRate: 5, type: 'GOODS' },

        // Textiles
        { code: '6109', description: 'T-shirts, singlets', gstRate: 5, type: 'GOODS' },
        { code: '6203', description: 'Mens suits, trousers', gstRate: 12, type: 'GOODS' },

        // Stationery
        { code: '4820', description: 'Registers, notebooks', gstRate: 12, type: 'GOODS' },
        { code: '9608', description: 'Pens, pencils', gstRate: 12, type: 'GOODS' },

        // Services (SAC)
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
