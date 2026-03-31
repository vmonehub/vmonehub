import { Injectable } from '@nestjs/common';
import { Prisma, TaskActivityAction } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type DbClient = Prisma.TransactionClient | PrismaService;

@Injectable()
export class TaskRepository {
  constructor(private readonly prisma: PrismaService) {}

  private db(tx?: Prisma.TransactionClient): DbClient {
    return tx ?? this.prisma;
  }

  create(
    data: {
      tenantId: string;
      projectId: string;
      title: string;
      description?: string;
      status?: Prisma.TaskCreateInput['status'];
      priority?: Prisma.TaskCreateInput['priority'];
      assigneeId?: string | null;
      createdById: string;
      dueDate?: Date | null;
    },
    tx?: Prisma.TransactionClient,
  ) {
    return this.db(tx).task.create({
      data,
      include: {
        assignee: {
          select: {
            id: true,
            email: true,
          },
        },
        createdBy: {
          select: {
            id: true,
            email: true,
          },
        },
        project: {
          select: {
            id: true,
            name: true,
            teamId: true,
          },
        },
      },
    });
  }

  findById(tenantId: string, taskId: string) {
    return this.prisma.task.findFirst({
      where: {
        id: taskId,
        tenantId,
      },
      include: {
        assignee: {
          select: {
            id: true,
            email: true,
          },
        },
        createdBy: {
          select: {
            id: true,
            email: true,
          },
        },
        project: {
          select: {
            id: true,
            name: true,
            teamId: true,
          },
        },
      },
    });
  }

  list(
    where: Prisma.TaskWhereInput,
    args: {
      skip: number;
      take: number;
    },
  ) {
    return this.prisma.task.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { updatedAt: 'desc' }],
      skip: args.skip,
      take: args.take,
      include: {
        assignee: {
          select: {
            id: true,
            email: true,
          },
        },
        createdBy: {
          select: {
            id: true,
            email: true,
          },
        },
        project: {
          select: {
            id: true,
            name: true,
            teamId: true,
          },
        },
      },
    });
  }

  count(where: Prisma.TaskWhereInput) {
    return this.prisma.task.count({ where });
  }

  update(
    tenantId: string,
    taskId: string,
    data: Prisma.TaskUpdateInput,
    tx?: Prisma.TransactionClient,
  ) {
    return this.db(tx).task.update({
      where: {
        id: taskId,
        tenantId,
      },
      data,
      include: {
        assignee: {
          select: {
            id: true,
            email: true,
          },
        },
        createdBy: {
          select: {
            id: true,
            email: true,
          },
        },
        project: {
          select: {
            id: true,
            name: true,
            teamId: true,
          },
        },
      },
    });
  }

  createActivity(
    data: {
      tenantId: string;
      taskId: string;
      actorUserId: string;
      action: TaskActivityAction;
      fromValue?: string | null;
      toValue?: string | null;
      metadata?: Prisma.InputJsonValue;
    },
    tx?: Prisma.TransactionClient,
  ) {
    return this.db(tx).taskActivity.create({
      data,
    });
  }

  listActivities(
    tenantId: string,
    taskId: string,
    skip: number,
    take: number,
  ) {
    return this.prisma.taskActivity.findMany({
      where: {
        tenantId,
        taskId,
      },
      orderBy: [{ createdAt: 'desc' }],
      skip,
      take,
      include: {
        actor: {
          select: {
            id: true,
            email: true,
          },
        },
      },
    });
  }

  countActivities(tenantId: string, taskId: string) {
    return this.prisma.taskActivity.count({
      where: {
        tenantId,
        taskId,
      },
    });
  }
}
