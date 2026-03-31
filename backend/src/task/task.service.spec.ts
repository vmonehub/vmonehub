import { ForbiddenException } from '@nestjs/common';
import { TaskAccessRole, TaskStatus } from '@prisma/client';
import { TaskService } from './task.service';

describe('TaskService RBAC + tenant scoping', () => {
  let service: TaskService;
  let prisma: any;
  let repository: any;
  let access: any;

  beforeEach(() => {
    prisma = {
      $transaction: jest.fn(async (cb: (tx: any) => Promise<any>) => cb({})),
      user: { findUnique: jest.fn() },
      projectMember: { findMany: jest.fn() },
      teamMember: { findMany: jest.fn() },
      project: { findMany: jest.fn() },
    };

    repository = {
      list: jest.fn(),
      count: jest.fn(),
      findById: jest.fn(),
      update: jest.fn(),
      createActivity: jest.fn(),
      listActivities: jest.fn(),
      countActivities: jest.fn(),
    };

    access = {
      getTenantIdOrThrow: jest.fn(() => 'tenant-1'),
      getUserIdOrThrow: jest.fn(() => 'user-1'),
      assertProjectReadAccess: jest.fn(),
      hasTenantWideManageAccess: jest.fn(() => false),
      getProjectRoleForUser: jest.fn(),
      canWriteTask: jest.fn(() => true),
    };

    service = new TaskService(prisma, repository, access);
  });

  it('limits MEMBER task listing to assignee when projectId is provided', async () => {
    access.assertProjectReadAccess.mockResolvedValue(TaskAccessRole.MEMBER);
    repository.list.mockResolvedValue([]);
    repository.count.mockResolvedValue(0);

    await service.listTasks(
      { tenantId: 'tenant-1', userId: 'user-1' },
      { project_id: 'project-1', page: 1, limit: 20 } as any,
    );

    expect(repository.list).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: 'tenant-1',
        projectId: 'project-1',
        assigneeId: 'user-1',
      }),
      { skip: 0, take: 20 },
    );
  });

  it('blocks MEMBER from updating tasks not assigned to them', async () => {
    repository.findById.mockResolvedValue({
      id: 'task-1',
      projectId: 'project-1',
      assigneeId: 'user-2',
      status: TaskStatus.TODO,
    });
    access.getProjectRoleForUser.mockResolvedValue(TaskAccessRole.MEMBER);

    await expect(
      service.updateTask(
        { tenantId: 'tenant-1', userId: 'user-1' },
        'task-1',
        { status: TaskStatus.DONE } as any,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('blocks MEMBER from reassigning tasks', async () => {
    repository.findById.mockResolvedValue({
      id: 'task-1',
      projectId: 'project-1',
      assigneeId: 'user-1',
      status: TaskStatus.TODO,
    });
    access.getProjectRoleForUser.mockResolvedValue(TaskAccessRole.MEMBER);

    await expect(
      service.updateTask(
        { tenantId: 'tenant-1', userId: 'user-1' },
        'task-1',
        { assigneeId: 'user-2' } as any,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('uses tenant-scoped update path for tenant-wide managers', async () => {
    access.hasTenantWideManageAccess.mockReturnValue(true);
    repository.findById.mockResolvedValue({
      id: 'task-1',
      projectId: 'project-1',
      assigneeId: 'user-1',
      status: TaskStatus.TODO,
    });
    repository.update.mockResolvedValue({
      id: 'task-1',
      projectId: 'project-1',
      assigneeId: 'user-1',
      status: TaskStatus.DONE,
    });
    repository.createActivity.mockResolvedValue({});

    await service.updateTask(
      { tenantId: 'tenant-1', userId: 'user-1' },
      'task-1',
      { status: TaskStatus.DONE } as any,
    );

    expect(repository.update).toHaveBeenCalledWith(
      'tenant-1',
      'task-1',
      expect.objectContaining({ status: TaskStatus.DONE }),
      expect.anything(),
    );
  });
});
