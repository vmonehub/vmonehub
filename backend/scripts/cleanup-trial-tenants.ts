/**
 * cleanup-trial-tenants.ts
 *
 * Cleans up existing trial tenants that have more than 1 branch or more than 1 user.
 * Keeps: the main branch, the oldest TENANT_ADMIN user.
 * Deletes: all other branches, all TENANT_USER accounts.
 *
 * Also patches the Trial plan DB record to enforce: userLimit=1, branchLimit=1, invoiceLimit=100.
 *
 * Usage:
 *   DRY_RUN=true npx ts-node scripts/cleanup-trial-tenants.ts    (preview only)
 *   DRY_RUN=false npx ts-node scripts/cleanup-trial-tenants.ts   (executes deletions)
 */

import { PrismaClient, UserRole } from '@prisma/client';

const prisma = new PrismaClient();
const DRY_RUN = process.env.DRY_RUN !== 'false'; // default is DRY_RUN mode

async function main() {
    console.log(`\n🔍 Trial Tenant Cleanup Script`);
    console.log(`Mode: ${DRY_RUN ? '🟡 DRY RUN (no changes will be made)' : '🔴 LIVE (changes WILL be applied)'}\n`);

    // ─── Step 1: Patch the Trial plan DB record ────────────────────────────────
    const trialPlan = await prisma.plan.findFirst({
        where: { name: { equals: 'Trial', mode: 'insensitive' } },
    });

    if (trialPlan) {
        console.log(`📋 Found Trial plan in DB: id=${trialPlan.id}`);
        console.log(`   Current limits: users=${trialPlan.userLimit}, branches=${trialPlan.branchLimit}, invoices=${trialPlan.invoiceLimit}`);
        if (!DRY_RUN) {
            await prisma.plan.update({
                where: { id: trialPlan.id },
                data: { userLimit: 1, branchLimit: 1, invoiceLimit: 100 },
            });
            console.log(`   ✅ Updated Trial plan limits to: users=1, branches=1, invoices=100\n`);
        } else {
            console.log(`   [DRY RUN] Would update Trial plan limits to: users=1, branches=1, invoices=100\n`);
        }
    } else {
        console.log(`⚠️  No Trial plan found in DB. Will be created with correct limits on next trial registration.\n`);
    }

    // ─── Step 2: Find all trial tenants ───────────────────────────────────────
    const trialTenants = await prisma.tenant.findMany({
        where: { isTrial: true },
        select: { id: true, name: true, email: true },
        orderBy: { createdAt: 'asc' },
    });

    console.log(`🏢 Found ${trialTenants.length} trial tenant(s)\n`);

    let totalBranchesDeleted = 0;
    let totalUsersDeleted = 0;

    for (const tenant of trialTenants) {
        console.log(`─── Tenant: "${tenant.name}" (${tenant.email ?? 'no email'}) [id: ${tenant.id}]`);

        // ── Branches ──────────────────────────────────────────────────────────────
        const branches = await prisma.branch.findMany({
            where: { tenantId: tenant.id },
            orderBy: [{ isMain: 'desc' }, { createdAt: 'asc' }],
            select: { id: true, name: true, isMain: true },
        });

        // Pick the main branch (first one that is main, or simply oldest)
        const mainBranch = branches.find((b) => b.isMain) ?? branches[0];
        const extraBranches = branches.filter((b) => b.id !== mainBranch?.id);

        if (extraBranches.length === 0) {
            console.log(`   ✓ Branches: only 1 branch (OK)`);
        } else {
            console.log(`   ⚠️  Branches: ${branches.length} total, keeping "${mainBranch?.name}", deleting ${extraBranches.length}:`);
            for (const branch of extraBranches) {
                console.log(`      - DELETE branch: "${branch.name}" [id: ${branch.id}]`);
            }

            if (!DRY_RUN) {
                // Reassign users from deleted branches to main branch before deleting
                if (mainBranch) {
                    await prisma.user.updateMany({
                        where: {
                            tenantId: tenant.id,
                            branchId: { in: extraBranches.map((b) => b.id) },
                        },
                        data: { branchId: mainBranch.id },
                    });
                }

                await prisma.branch.deleteMany({
                    where: { id: { in: extraBranches.map((b) => b.id) } },
                });
                console.log(`      ✅ Deleted ${extraBranches.length} branch(es)`);
            }
            totalBranchesDeleted += extraBranches.length;
        }

        // ── Users ─────────────────────────────────────────────────────────────────
        const users = await prisma.user.findMany({
            where: {
                tenantId: tenant.id,
                role: { in: [UserRole.TENANT_ADMIN, UserRole.TENANT_USER] },
            },
            orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
            select: { id: true, email: true, role: true },
        });

        // Keep the oldest TENANT_ADMIN
        const adminUser = users.find((u) => u.role === UserRole.TENANT_ADMIN);
        // Delete all TENANT_USER role users and any additional TENANT_ADMINs
        const extraUsers = users.filter(
            (u) => u.id !== adminUser?.id,
        );

        if (extraUsers.length === 0) {
            console.log(`   ✓ Users: only 1 admin user (OK)`);
        } else {
            console.log(`   ⚠️  Users: ${users.length} total, keeping "${adminUser?.email ?? 'unknown'}", deleting ${extraUsers.length}:`);
            for (const user of extraUsers) {
                console.log(`      - DELETE user: "${user.email}" [${user.role}]`);
            }

            if (!DRY_RUN) {
                await prisma.user.deleteMany({
                    where: { id: { in: extraUsers.map((u) => u.id) } },
                });
                console.log(`      ✅ Deleted ${extraUsers.length} user(s)`);
            }
            totalUsersDeleted += extraUsers.length;
        }

        console.log('');
    }

    // ─── Summary ──────────────────────────────────────────────────────────────
    console.log(`─────────────────────────────────────────────`);
    console.log(`📊 Summary:`);
    console.log(`   Trial tenants processed : ${trialTenants.length}`);
    if (DRY_RUN) {
        console.log(`   Extra branches to delete: ${totalBranchesDeleted} (DRY RUN — not deleted)`);
        console.log(`   Extra users to delete   : ${totalUsersDeleted} (DRY RUN — not deleted)`);
        console.log(`\n💡 To apply changes, run: DRY_RUN=false npx ts-node scripts/cleanup-trial-tenants.ts`);
    } else {
        console.log(`   Extra branches deleted  : ${totalBranchesDeleted}`);
        console.log(`   Extra users deleted     : ${totalUsersDeleted}`);
        console.log(`\n✅ Cleanup complete!`);
    }
}

main()
    .catch((error) => {
        console.error('Script failed:', error);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
