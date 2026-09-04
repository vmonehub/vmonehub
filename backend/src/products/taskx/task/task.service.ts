// @ts-nocheck
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  TaskAccessRole,
  TaskActivityAction,
  TaskPriority,
  TaskStatus,
} from '@prisma/client';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { TaskxAccessService } from '../taskx/taskx-access.service';
import { CreateTaskDto } from './dto/create-task.dto';
import { ListTaskActivityDto } from './dto/list-task-activity.dto';
import { ListTasksDto } from './dto/list-tasks.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { TaskRepository } from './task.repository';

@Injectable()
export class TaskService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly repository: TaskRepository,
    private readonly access: TaskxAccessService,
  ) {}

  private parsePagination(query: { page?: number; limit?: number }) {
    const pageRaw = Number(query.page ?? 1);
    const limitRaw = Number(query.limit ?? 20);

    const page =
      Number.isFinite(pageRaw) && pageRaw > 0 ? Math.floor(pageRaw) : 1;
    const limit = Number.isFinite(limitRaw)
      ? Math.min(100, Math.max(1, Math.floor(limitRaw)))
      : 20;

    const skip = (page - 1) * limit;
    return { page, limit, skip };
  }

  private toDateOrNull(value?: string | null) {
    if (value === undefined) return undefined;
    if (value === null) return null;
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      throw new BadRequestException('Invalid due date value');
    }
    return parsed;
  }

  private highestRole(
    left: TaskAccessRole | null,
    right: TaskAccessRole | null,
  ): TaskAccessRole | null {
    const score: Record<TaskAccessRole, number> = {
      OWNER: 5,
      ADMIN: 4,
      MANAGER: 3,
      MEMBER: 2,
      VIEWER: 1,
      GUEST: 0,
    };

    if (!left) return right;
    if (!right) return left;
    return score[left] >= score[right] ? left : right;
  }

  private async ensureAssigneeIsValid(
    tenantId: string,
    projectId: string,
    assigneeId: string,
  ) {
    const assignee = await this.prisma.user.findUnique({
      where: { id: assigneeId },
      include: {
        tenantMemberships: {
          where: { tenantId },
          select: { userId: true },
          take: 1,
        },
      },
    });

    if (!assignee) {
      throw new NotFoundException('Assignee user not found');
    }

    const belongsToTenant =
      assignee.tenantId === tenantId || assignee.tenantMemberships.length > 0;
    if (!belongsToTenant) {
      throw new BadRequestException('Assignee does not belong to this tenant');
    }

    if (
      assignee.role === 'SUPER_ADMIN' ||
      assignee.role === 'SALES_EXECUTIVE' ||
      assignee.role === 'ADMIN'
    ) {
      return;
    }

    const projectRole = await this.access.getProjectRoleForUser(
      tenantId,
      projectId,
      assigneeId,
    );

    if (!projectRole) {
      throw new BadRequestException(
        'Assignee must be a member of the team or project',
      );
    }
  }

  private buildBaseWhere(
    tenantId: string,
    query: ListTasksDto,
  ): Prisma.TaskWhereInput {
    const projectId =
      String(query.projectId || (query as any).project_id || '').trim() ||
      undefined;
    const assigneeId =
      String(query.assigneeId || (query as any).assignee_id || '').trim() ||
      undefined;

    return {
      tenantId,
      ...(projectId ? { projectId } : {}),
      ...(assigneeId ? { assigneeId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.priority ? { priority: query.priority } : {}),
      ...(query.search
        ? {
            OR: [
              {
                title: {
                  contains: query.search,
                  mode: 'insensitive',
                },
              },
              {
                description: {
                  contains: query.search,
                  mode: 'insensitive',
                },
              },
            ],
          }
        : {}),
    };
  }

  private async resolveProjectRoleMap(tenantId: string, userId: string) {
    const [projectMemberships, teamMemberships] = await Promise.all([
      this.prisma.projectMember.findMany({
        where: {
          tenantId,
          userId,
        },
        select: {
          projectId: true,
          role: true,
        },
      }),
      this.prisma.teamMember.findMany({
        where: {
          tenantId,
          userId,
        },
        select: {
          teamId: true,
          role: true,
        },
      }),
    ]);

    const roleByProject = new Map<string, TaskAccessRole>();

    for (const membership of projectMemberships) {
      roleByProject.set(membership.projectId, membership.role);
    }

    if (teamMemberships.length) {
      const teamRoleById = new Map<string, TaskAccessRole>();
      for (const membership of teamMemberships) {
        const previous = teamRoleById.get(membership.teamId) || null;
        teamRoleById.set(
          membership.teamId,
          this.highestRole(previous, membership.role) || membership.role,
        );
      }

      const teamProjects = await this.prisma.project.findMany({
        where: {
          tenantId,
          teamId: {
            in: Array.from(teamRoleById.keys()),
          },
        },
        select: {
          id: true,
          teamId: true,
        },
      });

      for (const project of teamProjects) {
        const teamRole = teamRoleById.get(project.teamId) || null;
        if (!teamRole) continue;
        const previous = roleByProject.get(project.id) || null;
        const merged = this.highestRole(previous, teamRole);
        if (merged) {
          roleByProject.set(project.id, merged);
        }
      }
    }

    return roleByProject;
  }

  async createTask(actor: any, dto: CreateTaskDto) {
    const tenantId = this.access.getTenantIdOrThrow(actor);
    const actorUserId = this.access.getUserIdOrThrow(actor);

    await this.access.assertProjectExists(tenantId, dto.projectId);
    await this.access.assertProjectManageAccess(actor, tenantId, dto.projectId);

    if (dto.assigneeId) {
      await this.ensureAssigneeIsValid(tenantId, dto.projectId, dto.assigneeId);
    }

    const dueDate = this.toDateOrNull(dto.dueDate);

    return this.prisma.$transaction(async (tx) => {
      const created = await this.repository.create(
        {
          tenantId,
          projectId: dto.projectId,
          title: dto.title,
          description: dto.description,
          status: dto.status || TaskStatus.TODO,
          priority: dto.priority || TaskPriority.MEDIUM,
          assigneeId: dto.assigneeId || null,
          createdById: actorUserId,
          dueDate: dueDate === undefined ? null : dueDate,
        },
        tx,
      );

      await this.repository.createActivity(
        {
          tenantId,
          taskId: created.id,
          actorUserId,
          action: TaskActivityAction.TASK_CREATED,
          metadata: {
            projectId: created.projectId,
          },
        },
        tx,
      );

      if (created.assigneeId) {
        await this.repository.createActivity(
          {
            tenantId,
            taskId: created.id,
            actorUserId,
            action: TaskActivityAction.ASSIGNEE_CHANGED,
            fromValue: null,
            toValue: created.assigneeId,
          },
          tx,
        );
      }

      return created;
    });
  }

  async listTasks(actor: any, query: ListTasksDto) {
    const tenantId = this.access.getTenantIdOrThrow(actor);
    const actorUserId = this.access.getUserIdOrThrow(actor);
    const { page, limit, skip } = this.parsePagination(query);

    const baseWhere = this.buildBaseWhere(tenantId, query);

    const requestedProjectId =
      String(query.projectId || (query as any).project_id || '').trim() ||
      undefined;

    if (requestedProjectId) {
      const role = await this.access.assertProjectReadAccess(
        actor,
        tenantId,
        requestedProjectId,
      );

      const scopedWhere: Prisma.TaskWhereInput =
        role === TaskAccessRole.MEMBER
          ? {
              ...baseWhere,
              assigneeId: actorUserId,
            }
          : baseWhere;

      const [data, total] = await Promise.all([
        this.repository.list(scopedWhere, { skip, take: limit }),
        this.repository.count(scopedWhere),
      ]);

      return {
        data,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      };
    }

    if (this.access.hasTenantWideManageAccess(actor)) {
      const [data, total] = await Promise.all([
        this.repository.list(baseWhere, { skip, take: limit }),
        this.repository.count(baseWhere),
      ]);

      return {
        data,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      };
    }

    const roleByProject = await this.resolveProjectRoleMap(
      tenantId,
      actorUserId,
    );
    if (!roleByProject.size) {
      return {
        data: [],
        pagination: {
          page,
          limit,
          total: 0,
          totalPages: 1,
        },
      };
    }

    const fullAccessProjectIds: string[] = [];
    const memberAccessProjectIds: string[] = [];

    for (const [projectId, role] of roleByProject.entries()) {
      if (role === TaskAccessRole.MEMBER) {
        memberAccessProjectIds.push(projectId);
      } else {
        fullAccessProjectIds.push(projectId);
      }
    }

    const scopedWhere: Prisma.TaskWhereInput = {
      ...baseWhere,
      OR: [
        ...(fullAccessProjectIds.length
          ? [{ projectId: { in: fullAccessProjectIds } }]
          : []),
        ...(memberAccessProjectIds.length
          ? [
              {
                projectId: { in: memberAccessProjectIds },
                assigneeId: actorUserId,
              },
            ]
          : []),
      ],
    };

    if (
      !Array.isArray((scopedWhere as any).OR) ||
      !(scopedWhere as any).OR.length
    ) {
      return {
        data: [],
        pagination: {
          page,
          limit,
          total: 0,
          totalPages: 1,
        },
      };
    }

    const [data, total] = await Promise.all([
      this.repository.list(scopedWhere, { skip, take: limit }),
      this.repository.count(scopedWhere),
    ]);

    return {
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async updateTask(actor: any, taskId: string, dto: UpdateTaskDto) {
    const tenantId = this.access.getTenantIdOrThrow(actor);
    const actorUserId = this.access.getUserIdOrThrow(actor);

    const current = await this.repository.findById(tenantId, taskId);
    if (!current) {
      throw new NotFoundException('Task not found');
    }

    const isTenantWideManager = this.access.hasTenantWideManageAccess(actor);

    let role: TaskAccessRole | null = null;
    if (!isTenantWideManager) {
      role = await this.access.getProjectRoleForUser(
        tenantId,
        current.projectId,
        actorUserId,
      );

      if (!role) {
        throw new ForbiddenException('Task access denied');
      }

      if (!this.access.canWriteTask(role)) {
        throw new ForbiddenException('Task write access is required');
      }

      if (
        role === TaskAccessRole.MEMBER &&
        current.assigneeId !== actorUserId
      ) {
        throw new ForbiddenException(
          'Members can update only their assigned tasks',
        );
      }
    }

    if (!isTenantWideManager && role === TaskAccessRole.MEMBER) {
      if (
        dto.assigneeId !== undefined &&
        dto.assigneeId !== current.assigneeId
      ) {
        throw new ForbiddenException('Members cannot reassign tasks');
      }
      if (dto.priority !== undefined || dto.title !== undefined) {
        throw new ForbiddenException(
          'Members can only update status, description, or due date',
        );
      }
    }

    if (
      dto.assigneeId !== undefined &&
      dto.assigneeId !== null &&
      dto.assigneeId !== current.assigneeId
    ) {
      await this.ensureAssigneeIsValid(
        tenantId,
        current.projectId,
        dto.assigneeId,
      );
    }

    const updateData: Prisma.TaskUpdateInput = {};

    if (dto.title !== undefined) updateData.title = dto.title;
    if (dto.description !== undefined) updateData.description = dto.description;
    if (dto.status !== undefined) updateData.status = dto.status;
    if (dto.priority !== undefined) updateData.priority = dto.priority;
    if (dto.assigneeId !== undefined) {
      updateData.assignee =
        dto.assigneeId === null
          ? { disconnect: true }
          : { connect: { id: dto.assigneeId } };
    }
    if (dto.dueDate !== undefined) {
      updateData.dueDate = this.toDateOrNull(dto.dueDate) ?? null;
    }

    if (Object.keys(updateData).length === 0) {
      throw new BadRequestException('No task fields provided for update');
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await this.repository.update(
        tenantId,
        taskId,
        updateData,
        tx,
      );

      if (current.status !== updated.status) {
        await this.repository.createActivity(
          {
            tenantId,
            taskId,
            actorUserId,
            action: TaskActivityAction.STATUS_CHANGED,
            fromValue: current.status,
            toValue: updated.status,
          },
          tx,
        );
      }

      if (current.assigneeId !== updated.assigneeId) {
        await this.repository.createActivity(
          {
            tenantId,
            taskId,
            actorUserId,
            action: TaskActivityAction.ASSIGNEE_CHANGED,
            fromValue: current.assigneeId || null,
            toValue: updated.assigneeId || null,
          },
          tx,
        );
      }

      return updated;
    });
  }

  async listTaskActivity(
    actor: any,
    taskId: string,
    query: ListTaskActivityDto,
  ) {
    const tenantId = this.access.getTenantIdOrThrow(actor);
    const actorUserId = this.access.getUserIdOrThrow(actor);

    const task = await this.repository.findById(tenantId, taskId);
    if (!task) {
      throw new NotFoundException('Task not found');
    }

    if (!this.access.hasTenantWideManageAccess(actor)) {
      const role = await this.access.getProjectRoleForUser(
        tenantId,
        task.projectId,
        actorUserId,
      );

      if (!role) {
        throw new ForbiddenException('Task access denied');
      }

      if (role === TaskAccessRole.MEMBER && task.assigneeId !== actorUserId) {
        throw new ForbiddenException(
          'Members can view only their assigned tasks',
        );
      }
    }

    const { page, limit, skip } = this.parsePagination(query);
    const [data, total] = await Promise.all([
      this.repository.listActivities(tenantId, taskId, skip, limit),
      this.repository.countActivities(tenantId, taskId),
    ]);

    return {
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }
}
