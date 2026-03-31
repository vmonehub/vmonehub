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

    await repository.update('tenant-1', 'task-1', { title: 'Updated' } as any);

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
});
