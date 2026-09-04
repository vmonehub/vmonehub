import { ForbiddenException, Injectable } from '@nestjs/common';
import { TaskAccessRole } from '@prisma/client';
import { TaskxAccessService } from '../taskx/taskx-access.service';
import { CreateTaskCommentDto } from './dto/create-task-comment.dto';
import { ListTaskCommentsDto } from './dto/list-task-comments.dto';
import { CommentRepository } from './comment.repository';

@Injectable()
export class CommentService {
  constructor(
    private readonly repository: CommentRepository,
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

  async createComment(actor: any, taskId: string, dto: CreateTaskCommentDto) {
    const tenantId = this.access.getTenantIdOrThrow(actor);
    const actorUserId = this.access.getUserIdOrThrow(actor);

    const task = await this.access.assertTaskWithProject(tenantId, taskId);

    if (!this.access.hasTenantWideManageAccess(actor)) {
      const role = await this.access.getProjectRoleForUser(
        tenantId,
        task.projectId,
        actorUserId,
      );

      if (!this.access.canCommentOnTask(role)) {
        throw new ForbiddenException('Task comment access denied');
      }

      if (role === TaskAccessRole.MEMBER && task.assigneeId !== actorUserId) {
        throw new ForbiddenException(
          'Members can comment only on assigned tasks',
        );
      }
    }

    return this.repository.create({
      tenantId,
      taskId,
      userId: actorUserId,
      content: dto.content,
    });
  }

  async listComments(actor: any, taskId: string, query: ListTaskCommentsDto) {
    const tenantId = this.access.getTenantIdOrThrow(actor);
    const actorUserId = this.access.getUserIdOrThrow(actor);

    const task = await this.access.assertTaskWithProject(tenantId, taskId);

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
          'Members can view comments only on assigned tasks',
        );
      }
    }

    const { page, limit, skip } = this.parsePagination(query);
    const [data, total] = await Promise.all([
      this.repository.list(tenantId, taskId, skip, limit),
      this.repository.count(tenantId, taskId),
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
