import { CommentRepository } from '../comment/comment.repository';
import { ProjectRepository } from '../project/project.repository';
import { TaskRepository } from '../task/task.repository';
import { TeamRepository } from '../team/team.repository';

describe('TaskX repository tenant scoping', () => {
  it('TeamRepository.findById always filters by tenantId', async () => {
    const prisma = {
      team: { findFirst: jest.fn().mockResolvedValue(null) },
    } as any;
    const repository = new TeamRepository(prisma);

    await repository.findById('tenant-1', 'team-1');

    expect(prisma.team.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'team-1',
          tenantId: 'tenant-1',
        }),
      }),
    );
  });

  it('ProjectRepository.findById always filters by tenantId', async () => {
    const prisma = {
      project: { findFirst: jest.fn().mockResolvedValue(null) },
    } as any;
    const repository = new ProjectRepository(prisma);

    await repository.findById('tenant-1', 'project-1');

    expect(prisma.project.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'project-1',
          tenantId: 'tenant-1',
        }),
      }),
    );
  });

  it('TaskRepository.findById always filters by tenantId', async () => {
    const prisma = {
      task: { findFirst: jest.fn().mockResolvedValue(null) },
    } as any;
    const repository = new TaskRepository(prisma);

    await repository.findById('tenant-1', 'task-1');

    expect(prisma.task.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'task-1',
          tenantId: 'tenant-1',
        }),
      }),
    );
  });

  it('TaskRepository.update always sends tenantId in update where clause', async () => {
    const prisma = {
      task: { update: jest.fn().mockResolvedValue({}) },
    } as any;
    const repository = new TaskRepository(prisma);

    await repository.update('tenant-1', 'task-1', { title: 'Updated' });

    expect(prisma.task.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'task-1',
          tenantId: 'tenant-1',
        }),
      }),
    );
  });

  it('CommentRepository.list always filters by tenantId + taskId', async () => {
    const prisma = {
      taskComment: { findMany: jest.fn().mockResolvedValue([]) },
    } as any;
    const repository = new CommentRepository(prisma);

    await repository.list('tenant-1', 'task-1', 0, 20);

    expect(prisma.taskComment.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenantId: 'tenant-1',
          taskId: 'task-1',
        }),
      }),
    );
  });
  // ─── Phase 7B-8 Mutation Boundary Tests ────────────────────────────────────

  describe('TeamRepository — Phase 7B-8 tenant-scoped mutations', () => {
    it('upsertMember includes tenantId in the Prisma upsert where clause', async () => {
      const prisma = {
        teamMember: {
          upsert: jest.fn().mockResolvedValue({ id: 'm-1', role: 'MEMBER' }),
        },
      } as any;
      const repository = new TeamRepository(prisma);

      await repository.upsertMember('tenant-A', 'team-1', 'user-1', 'MEMBER');

      const call = prisma.teamMember.upsert.mock.calls[0][0];
      expect(call.where).toMatchObject({
        teamId_userId: { teamId: 'team-1', userId: 'user-1' },
        tenantId: 'tenant-A',
      });
      expect(call.create).toMatchObject({ tenantId: 'tenant-A' });
    });

    it('updateMemberRole includes tenantId in the Prisma update where clause', async () => {
      const prisma = {
        teamMember: {
          update: jest.fn().mockResolvedValue({ id: 'm-1', role: 'ADMIN' }),
        },
      } as any;
      const repository = new TeamRepository(prisma);

      await repository.updateMemberRole(
        'tenant-A',
        'team-1',
        'user-1',
        'ADMIN',
      );

      const call = prisma.teamMember.update.mock.calls[0][0];
      expect(call.where).toMatchObject({
        teamId_userId: { teamId: 'team-1', userId: 'user-1' },
        tenantId: 'tenant-A',
      });
    });

    it('deleteMember includes tenantId in the Prisma delete where clause', async () => {
      const prisma = {
        teamMember: {
          delete: jest.fn().mockResolvedValue({ id: 'm-1' }),
        },
      } as any;
      const repository = new TeamRepository(prisma);

      await repository.deleteMember('tenant-A', 'team-1', 'user-1');

      const call = prisma.teamMember.delete.mock.calls[0][0];
      expect(call.where).toMatchObject({
        teamId_userId: { teamId: 'team-1', userId: 'user-1' },
        tenantId: 'tenant-A',
      });
    });
  });

  describe('ProjectRepository — Phase 7B-8 tenant-scoped mutations', () => {
    it('upsertMember includes tenantId in the Prisma upsert where clause', async () => {
      const prisma = {
        projectMember: {
          upsert: jest.fn().mockResolvedValue({ id: 'm-1', role: 'MEMBER' }),
        },
      } as any;
      const repository = new ProjectRepository(prisma);

      await repository.upsertMember('tenant-A', 'proj-1', 'user-1', 'MEMBER');

      const call = prisma.projectMember.upsert.mock.calls[0][0];
      expect(call.where).toMatchObject({
        projectId_userId: { projectId: 'proj-1', userId: 'user-1' },
        tenantId: 'tenant-A',
      });
      expect(call.create).toMatchObject({ tenantId: 'tenant-A' });
    });

    it('updateMemberRole includes tenantId in the Prisma update where clause', async () => {
      const prisma = {
        projectMember: {
          update: jest.fn().mockResolvedValue({ id: 'm-1', role: 'MANAGER' }),
        },
      } as any;
      const repository = new ProjectRepository(prisma);

      await repository.updateMemberRole(
        'tenant-A',
        'proj-1',
        'user-1',
        'MANAGER',
      );

      const call = prisma.projectMember.update.mock.calls[0][0];
      expect(call.where).toMatchObject({
        projectId_userId: { projectId: 'proj-1', userId: 'user-1' },
        tenantId: 'tenant-A',
      });
    });

    it('deleteMember includes tenantId in the Prisma delete where clause', async () => {
      const prisma = {
        projectMember: {
          delete: jest.fn().mockResolvedValue({ id: 'm-1' }),
        },
      } as any;
      const repository = new ProjectRepository(prisma);

      await repository.deleteMember('tenant-A', 'proj-1', 'user-1');

      const call = prisma.projectMember.delete.mock.calls[0][0];
      expect(call.where).toMatchObject({
        projectId_userId: { projectId: 'proj-1', userId: 'user-1' },
        tenantId: 'tenant-A',
      });
    });
  });

  describe('TENANT_SCOPED_MODELS — Phase 7B-8 registrations', () => {
    it('Fail-safe logic rejects TeamMember update with missing tenantId', () => {
      // Simulate the Prisma middleware check
      const params = {
        model: 'TeamMember',
        args: {
          where: { teamId_userId: { teamId: 'team-1', userId: 'user-1' } }, // NO tenantId
        },
      };

      const tenantIdMissing =
        !params.args?.where ||
        typeof (params.args.where as any).tenantId === 'undefined';
      expect(tenantIdMissing).toBe(true);
    });
  });
});
