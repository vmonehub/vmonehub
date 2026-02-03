import { PrismaClient, RegionType, AddOnType } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    console.log('Seeding System Data (Strict Implementation)...');

    // 0. Cleanup Legacy Data
    try {
        const legacyPlans = ['Business']; // Remove "Business" if it exists, as we are reverting/renaming to "Premium"
        for (const name of legacyPlans) {
            const plan = await prisma.plan.findFirst({ where: { name } });
            if (plan) {
                console.log(`Removing legacy "${name}" plan...`);
                await prisma.plan.delete({ where: { id: plan.id } });
            }
        }
    } catch (e) {
        console.log('Note: Cleanup optional or failed, proceeding...');
    }

    // 1. Define Plans (Strict Final Version)
    const plansData = [
        {
            name: 'Starter',
            description: 'GST Compliant Billing for Small Shops',
            pricing: [
                { region: RegionType.RURAL, price: 199 },
                { region: RegionType.SEMI_URBAN, price: 199 },
                { region: RegionType.URBAN, price: 199 },
            ],
            config: {
                features: ['gst_billing', 'non_gst_mode', 'offline_billing', 'basic_inventory'], // Basic Stock
                limits: { users: 1, branches: 1, invoices: 500 }
            }
        },
        {
            name: 'Standard',
            description: 'Advanced Inventory & Management',
            pricing: [
                { region: RegionType.RURAL, price: 399 },
                { region: RegionType.SEMI_URBAN, price: 399 },
                { region: RegionType.URBAN, price: 399 },
            ],
            config: {
                features: ['gst_billing', 'non_gst_mode', 'offline_billing', 'advanced_inventory', 'client_mgmt', 'cloud_sync', 'low_stock_alerts'],
                limits: { users: 2, branches: 1, invoices: 1500 }
            }
        },
        {
            name: 'Premium', // Updated from Business
            description: 'Scaling Business & Role Management',
            pricing: [
                { region: RegionType.RURAL, price: 799 },
                { region: RegionType.SEMI_URBAN, price: 799 },
                { region: RegionType.URBAN, price: 799 },
            ],
            config: {
                features: [
                    'gst_billing', 'non_gst_mode', 'offline_billing', 'advanced_inventory', 'client_mgmt', 'cloud_sync', 'low_stock_alerts',
                    'role_based_access', 'expense_module', 'supplier_mgmt', 'whatsapp_bill',
                    'cloud_backup', 'tally_export', 'batch_expiry', 'whatsapp_business_api'
                ],
                limits: { users: 2, branches: 2, invoices: 5000 }
            }
        },
        {
            name: 'Enterprise',
            description: 'All-inclusive Enterprise Solution',
            pricing: [
                { region: RegionType.RURAL, price: 1499 },
                { region: RegionType.SEMI_URBAN, price: 1499 },
                { region: RegionType.URBAN, price: 1499 },
            ],
            config: {
                features: [
                    'gst_billing', 'non_gst_mode', 'offline_billing', 'advanced_inventory', 'client_mgmt', 'cloud_sync', 'low_stock_alerts',
                    'role_based_access', 'expense_module', 'supplier_mgmt', 'whatsapp_bill',
                    'cloud_backup', 'tally_export', 'batch_expiry', 'whatsapp_business_api',
                    'custom_dashboard', 'dedicated_manager', 'purchase_mgmt', 'advanced_analytics', 'auto_backup',
                    'whatsapp_reminders', 'extra_user_included', 'multi_branch_included', 'invoice_packs_included'
                ],
                limits: { users: 5, branches: 3, invoices: 999999 } // Unlimited represented as high number
            }
        }
    ];

    for (const p of plansData) {
        const existing = await prisma.plan.findFirst({ where: { name: p.name } });

        if (existing) {
            await prisma.plan.update({
                where: { id: existing.id },
                data: {
                    description: p.description,
                    config: p.config,
                }
            });
            await prisma.planPricing.deleteMany({ where: { planId: existing.id } });
            await prisma.planPricing.createMany({
                data: p.pricing.map(pr => ({
                    planId: existing.id,
                    region: pr.region,
                    price: pr.price,
                    interval: 'MONTHLY'
                }))
            });
            console.log(`Updated Plan: ${p.name}`);
        } else {
            const plan = await prisma.plan.create({
                data: {
                    name: p.name,
                    description: p.description,
                    config: p.config,
                    pricing: {
                        create: p.pricing.map(pr => ({
                            region: pr.region,
                            price: pr.price,
                            interval: 'MONTHLY'
                        }))
                    }
                }
            });
            console.log(`Created Plan: ${plan.name}`);
        }
    }

    // 2. Define Add-ons (Strict)
    // Add-On Matrix:
    // Branch Add-on, Extra User Add-on, Invoice Pack (1000/5000), Cloud Backup, Tally Export, Batch & Expiry, WhatsApp Business API, WhatsApp Reminders.
    const addOnsData = [
        { type: AddOnType.MULTI_BRANCH, name: 'Branch Add-On', price: 99 },
        { type: AddOnType.EXTRA_USER, name: 'Extra User Add-On', price: 49 },
        { type: AddOnType.INVOICE_PACK_1000, name: 'Invoice Pack (1000)', price: 49 },
        { type: AddOnType.INVOICE_PACK_5000, name: 'Invoice Pack (5000)', price: 199 },
        { type: AddOnType.CLOUD_BACKUP, name: 'Cloud Backup', price: 49 },
        { type: AddOnType.TALLY_EXPORT, name: 'Tally Export', price: 99 },
        { type: AddOnType.BATCH_EXPIRY, name: 'Batch & Expiry', price: 199 },
        { type: AddOnType.WHATSAPP_SHARING, name: 'WhatsApp Business API', price: 199 },
        { type: AddOnType.WHATSAPP_REMINDERS, name: 'WhatsApp Reminders', price: 149 },
    ];

    for (const a of addOnsData) {
        await prisma.addOn.upsert({
            where: { type: a.type },
            update: { price: a.price, name: a.name },
            create: {
                type: a.type,
                name: a.name,
                price: a.price
            }
        });
        console.log(`Updated Add-on: ${a.name}`);
    }

    // 3. Admin & Sales Users
    console.log('Seeding Users...');
    const bcrypt = require('bcrypt');
    const adminPass = await bcrypt.hash('admin123', 10);
    const salesPass = await bcrypt.hash('sales123', 10);

    const adminEmail = 'admin@vmark.in';
    await prisma.user.upsert({
        where: { email: adminEmail },
        update: {},
        create: {
            email: adminEmail,
            passwordHash: adminPass,
            role: 'SUPER_ADMIN',
            phone: '9999999999'
        }
    });

    const salesEmail = 'sales@vmark.in';
    const salesUser = await prisma.user.upsert({
        where: { email: salesEmail },
        update: {},
        create: {
            email: salesEmail,
            passwordHash: salesPass,
            role: 'SALES_EXECUTIVE',
            phone: '8888888888'
        }
    });

    if (salesUser) {
        await prisma.salesExecutive.upsert({
            where: { userId: salesUser.id },
            update: {},
            create: {
                userId: salesUser.id,
                name: 'Balamurugan Sales',
                employeeId: 'VM-SALES-001',
                totalTenantsOnboarded: 0,
                activeTenantsCount: 0
            }
        });
    }

    console.log('Strict Seeding Completed.');
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
