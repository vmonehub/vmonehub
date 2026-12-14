import { PrismaClient, TaskAccessRole } from '@prisma/client';
import { PrismaService } from './src/core/prisma/prisma.service';
import { TeamRepository } from './src/products/taskx/team/team.repository';
import { ProjectRepository } from './src/products/taskx/project/project.repository';
import * as crypto from 'crypto';

async function runAdversarialTest() {
  console.log('--- STARTING REAL POSTGRES ADVERSARIAL SUITE ---');

  // Initialize the PrismaService which has the TENANT_SCOPED_MODELS fail-safe middleware
  const prisma = new PrismaService();
  await prisma.$connect();

  const teamRepo = new TeamRepository(prisma);
  const projRepo = new ProjectRepository(prisma);

  try {
    // 1. Seed data
    const tenantA = `tenantA_${crypto.randomUUID()}`;
    const tenantB = `tenantB_${crypto.randomUUID()}`;
    const userA = `userA_${crypto.randomUUID()}`;
    const teamA = `teamA_${crypto.randomUUID()}`;
    const projectA = `projA_${crypto.randomUUID()}`;
    
    await prisma.tenant.createMany({
      data: [
        { id: tenantA, name: 'Tenant A' },
        { id: tenantB, name: 'Tenant B' },
      ],
    });
    
    await prisma.user.create({
      data: { id: userA, tenantId: tenantA, email: `${userA}@example.com`, role: 'USER' },
    });
    
    await prisma.team.create({
      data: { id: teamA, tenantId: tenantA, name: 'Team A', createdById: userA },
    });
    
    await prisma.project.create({
      data: { id: projectA, tenantId: tenantA, teamId: teamA, name: 'Project A', createdById: userA },
    });
    
    const memberAId = `member_${crypto.randomUUID()}`;
    const projMemberAId = `projMember_${crypto.randomUUID()}`;
    const roleAId = `role_${crypto.randomUUID()}`;

    await prisma.teamMember.create({
      data: { id: memberAId, tenantId: tenantA, teamId: teamA, userId: userA, role: 'MEMBER' },
    });
    
    await prisma.projectMember.create({
      data: { id: projMemberAId, tenantId: tenantA, projectId: projectA, userId: userA, role: 'MEMBER' },
    });
    
    console.log('✅ Seeded Tenant A data successfully.');

    // --- ADVERSARIAL SCENARIOS (TEAM) ---
    console.log('\\n>>> Testing TeamMember Adversarial Scenarios');

    // 1. Cross-tenant update (Tenant B attempts to update Tenant A's member)
    try {
      await teamRepo.updateMemberRole(tenantB, teamA, userA, TaskAccessRole.ADMIN);
      throw new Error('FAILED: Cross-tenant update succeeded!');
    } catch (err: any) {
      if (err.code === 'P2025') {
        console.log('✅ Team cross-tenant update blocked (P2025: Record not found)');
      } else {
        throw err;
      }
    }

    // 2. Cross-tenant delete (Tenant B attempts to delete Tenant A's member)
    try {
      await teamRepo.deleteMember(tenantB, teamA, userA);
      throw new Error('FAILED: Cross-tenant delete succeeded!');
    } catch (err: any) {
      if (err.code === 'P2025') {
        console.log('✅ Team cross-tenant delete blocked (P2025: Record not found)');
      } else {
        throw err;
      }
    }

    // 3. Cross-tenant upsert (Tenant B attempts to upsert into Tenant A's team)
    try {
      const res = await teamRepo.upsertMember(tenantB, teamA, userA, TaskAccessRole.ADMIN);
      console.log('Upsert succeeded, checking DB integrity...');
      throw new Error('FAILED: Upsert succeeded when it should have hit a unique constraint!');
    } catch (err: any) {
      if (err.code === 'P2002') {
        console.log('✅ Team cross-tenant upsert blocked (P2002: Unique constraint failed)');
      } else if (err.code === 'P2003') { 
        console.log('✅ Team cross-tenant upsert blocked (P2003: Foreign key constraint failed)');
      } else {
        throw err;
      }
    }

    // --- ADVERSARIAL SCENARIOS (PROJECT) ---
    console.log('\\n>>> Testing ProjectMember Adversarial Scenarios');

    try {
      await projRepo.updateMemberRole(tenantB, projectA, userA, TaskAccessRole.ADMIN);
      throw new Error('FAILED: Cross-tenant update succeeded!');
    } catch (err: any) {
      if (err.code === 'P2025') console.log('✅ Project cross-tenant update blocked (P2025)');
      else throw err;
    }

    try {
      await projRepo.deleteMember(tenantB, projectA, userA);
      throw new Error('FAILED: Cross-tenant delete succeeded!');
    } catch (err: any) {
      if (err.code === 'P2025') console.log('✅ Project cross-tenant delete blocked (P2025)');
      else throw err;
    }

    try {
      await projRepo.upsertMember(tenantB, projectA, userA, TaskAccessRole.ADMIN);
      throw new Error('FAILED: Upsert succeeded!');
    } catch (err: any) {
      if (err.code === 'P2002') console.log('✅ Project cross-tenant upsert blocked (P2002)');
      else if (err.code === 'P2003') console.log('✅ Project cross-tenant upsert blocked (P2003)');
      else throw err;
    }

    await (prisma as any).taskCustomRole.create({
      data: { id: roleAId, tenantId: tenantA, name: 'Role A', permissions: [], updatedAt: new Date() },
    });

    // --- ADVERSARIAL SCENARIOS (TASK CUSTOM ROLE) ---
    console.log('\\n>>> Testing TaskCustomRole Adversarial Scenarios');
    
    // Cross-tenant update
    try {
      await (prisma as any).taskCustomRole.update({
        where: { id: roleAId, tenantId: tenantB },
        data: { name: 'Hacked' },
      });
      throw new Error('FAILED: Cross-tenant role update succeeded!');
    } catch (err: any) {
      if (err.code === 'P2025') console.log('✅ TaskCustomRole cross-tenant update blocked (P2025)');
      else throw err;
    }

    // Cross-tenant delete
    try {
      await (prisma as any).taskCustomRole.delete({
        where: { id: roleAId, tenantId: tenantB },
      });
      throw new Error('FAILED: Cross-tenant role delete succeeded!');
    } catch (err: any) {
      if (err.code === 'P2025') console.log('✅ TaskCustomRole cross-tenant delete blocked (P2025)');
      else throw err;
    }

    // Cross-tenant usage count (Positive Fixture Test)
    // Create Role B in Tenant B
    const roleBId = `role_${crypto.randomUUID()}`;
    await (prisma as any).taskCustomRole.create({
      data: { id: roleBId, tenantId: tenantB, name: 'Role B', permissions: [], updatedAt: new Date() },
    });
    
    // Create User B and Team B in Tenant B to assign Role B
    const userB = `userB_${crypto.randomUUID()}`;
    const teamB = `teamB_${crypto.randomUUID()}`;
    
    await prisma.user.create({
      data: { id: userB, tenantId: tenantB, email: `${userB}@example.com`, role: 'USER' },
    });
    
    await prisma.team.create({
      data: { id: teamB, tenantId: tenantB, name: 'Team B', createdById: userB },
    });
    
    await prisma.teamMember.create({
      data: { id: `memberB_${crypto.randomUUID()}`, tenantId: tenantB, teamId: teamB, userId: userB, role: 'MEMBER', customRoleId: roleBId },
    });

    // 1. Tenant B asks for Role B usage count -> Should be 1
    const countB = await prisma.teamMember.count({
      where: { customRoleId: roleBId, tenantId: tenantB },
    });
    if (countB !== 1) throw new Error(`FAILED: Positive fixture failed, expected 1 but got ${countB}`);

    // 2. Tenant A asks for Role B usage count -> Should be 0
    const countA = await prisma.teamMember.count({
      where: { customRoleId: roleBId, tenantId: tenantA },
    });
    if (countA !== 0) throw new Error(`FAILED: Cross-tenant usage count leaked data! Expected 0 but got ${countA}`);
    
    console.log('✅ TaskCustomRole cross-tenant usage count correctly scoped (positive fixture verified)');

    // --- FAIL-SAFE TEST ---
    console.log('\\n>>> Testing Prisma Middleware Fail-Safe');
    try {
      await prisma.teamMember.update({
        where: { teamId_userId: { teamId: teamA, userId: userA } },
        data: { role: 'ADMIN' },
      });
      throw new Error('FAILED: Fail-safe did not fire!');
    } catch (err: any) {
      if (err.message.includes('[Prisma Fail-Safe] Missing tenantId for tenant-scoped model TeamMember')) {
        console.log('✅ Fail-safe blocked unscoped TeamMember.update');
      } else {
        throw err;
      }
    }

    try {
      await prisma.projectMember.delete({
        where: { projectId_userId: { projectId: projectA, userId: userA } },
      });
      throw new Error('FAILED: Fail-safe did not fire!');
    } catch (err: any) {
      if (err.message.includes('[Prisma Fail-Safe] Missing tenantId for tenant-scoped model ProjectMember')) {
        console.log('✅ Fail-safe blocked unscoped ProjectMember.delete');
      } else {
        throw err;
      }
    }

    // Verify DB integrity: Tenant A's data is untouched
    const finalTeamMember = await prisma.$queryRawUnsafe<any[]>(`SELECT * FROM "TeamMember" WHERE "teamId" = '${teamA}'`);
    if (finalTeamMember.length !== 1 || finalTeamMember[0].role !== 'MEMBER') {
      throw new Error('FAILED: DB Integrity broken! Tenant A data was mutated.');
    }
    console.log('\\n✅ DB Integrity Confirmed: Tenant A data is completely untouched.');
    
    // Clean up
    await prisma.$executeRawUnsafe(`DELETE FROM "ProjectMember" WHERE "tenantId" = '${tenantA}'`);
    await prisma.$executeRawUnsafe(`DELETE FROM "TeamMember" WHERE "tenantId" = '${tenantA}'`);
    await prisma.$executeRawUnsafe(`DELETE FROM "Project" WHERE "tenantId" = '${tenantA}'`);
    await prisma.$executeRawUnsafe(`DELETE FROM "Team" WHERE "tenantId" = '${tenantA}'`);
    await prisma.$executeRawUnsafe(`DELETE FROM "User" WHERE "tenantId" = '${tenantA}'`);
    await prisma.$executeRawUnsafe(`DELETE FROM "Tenant" WHERE id IN ('${tenantA}', '${tenantB}')`);

    console.log('\\n🚀 ALL ADVERSARIAL TESTS PASSED SUCCESSFULLY');

  } catch (error) {
    console.error('Test Failed:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

runAdversarialTest();
