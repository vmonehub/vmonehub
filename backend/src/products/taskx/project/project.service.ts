import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, TaskAccessRole } from '@prisma/client';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { TaskxAccessService } from '../taskx/taskx-access.service';
import { AddProjectMemberDto } from './dto/add-project-member.dto';
import { CreateProjectDto } from './dto/create-project.dto';
import { ListProjectMembersDto } from './dto/list-project-members.dto';
import { ListProjectsDto } from './dto/list-projects.dto';
import { UpdateProjectMemberRoleDto } from './dto/update-project-member-role.dto';
import { UpdateProjectSettingsDto } from './dto/update-project-settings.dto';
import { ProjectRepository } from './project.repository';

@Injectable()
export class ProjectService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly repository: ProjectRepository,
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

  private async ensureUserBelongsToTenant(tenantId: string, userId: string) {
    const [tenantMembership, legacyMembership] = await Promise.all([
      this.prisma.tenantUser.findUnique({
        where: {
          tenantId_userId: {
            tenantId,
            userId,
          },
        },
        select: { id: true },
      }),
      this.prisma.user.findFirst({
        where: {
          id: userId,
          tenantId,
        },
        select: { id: true },
      }),
    ]);

    if (!tenantMembership && !legacyMembership) {
      throw new NotFoundException('User is not part of this tenant');
    }
  }

  async createProject(actor: any, dto: CreateProjectDto) {
    const tenantId = this.access.getTenantIdOrThrow(actor);
    const actorId = this.access.getUserIdOrThrow(actor);

    await this.access.assertTeamExists(tenantId, dto.teamId);

    if (!this.access.hasTenantWideManageAccess(actor)) {
      const teamRole = await this.access.getTeamRoleForUser(
        tenantId,
        dto.teamId,
        actorId,
      );
      const canCreate =
        teamRole === TaskAccessRole.OWNER ||
        teamRole === TaskAccessRole.ADMIN ||
        teamRole === TaskAccessRole.MANAGER;

      if (!canCreate) {
        throw new ForbiddenException('Team write access is required');
      }
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const project = await this.repository.create(
        {
          tenantId,
          teamId: dto.teamId,
          name: dto.name,
          description: dto.description,
          settings:
            dto.settings === undefined
              ? undefined
              : (dto.settings as Prisma.InputJsonValue),
          createdById: actorId,
        },
        tx,
      );

      await this.repository.upsertMember(
        tenantId,
        project.id,
        actorId,
        TaskAccessRole.OWNER,
        tx,
      );

      return this.repository.findById(tenantId, project.id, tx);
    });

    return created;
  }

  async listProjects(actor: any, query: ListProjectsDto) {
    const tenantId = this.access.getTenantIdOrThrow(actor);
    const userId = this.access.getUserIdOrThrow(actor);
    const { page, limit, skip } = this.parsePagination(query);

    const search = String(query.search || '').trim() || undefined;
    const teamId = String(query.teamId || '').trim() || undefined;

    if (this.access.hasTenantWideManageAccess(actor)) {
      const [data, total] = await Promise.all([
        this.repository.listForTenant(tenantId, {
          teamId,
          search,
          skip,
          take: limit,
        }),
        this.repository.countForTenant(tenantId, teamId, search),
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

    const [rows, total] = await Promise.all([
      this.repository.listForUser(tenantId, userId, {
        teamId,
        search,
        skip,
        take: limit,
      }),
      this.repository.countForUser(tenantId, userId, teamId, search),
    ]);

    const data = rows.map((project) => {
      const projectRole = project.members[0]?.role || null;
      const teamRole = project.team.members[0]?.role || null;
      const effectiveRole = this.highestRole(projectRole, teamRole);
      return {
        ...project,
        effectiveRole,
      };
    });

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

  async listMembers(
    actor: any,
    projectId: string,
    query: ListProjectMembersDto,
  ) {
    const tenantId = this.access.getTenantIdOrThrow(actor);
    await this.access.assertProjectReadAccess(actor, tenantId, projectId);

    const { page, limit, skip } = this.parsePagination(query);
    const [data, total] = await Promise.all([
      this.repository.listMembers(tenantId, projectId, skip, limit),
      this.repository.countMembers(tenantId, projectId),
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

  async addMember(actor: any, projectId: string, dto: AddProjectMemberDto) {
    const tenantId = this.access.getTenantIdOrThrow(actor);
    const actorRole = await this.access.assertProjectManageAccess(
      actor,
      tenantId,
      projectId,
    );

    if (
      actorRole === TaskAccessRole.MANAGER &&
      (dto.role === TaskAccessRole.OWNER || dto.role === TaskAccessRole.ADMIN)
    ) {
      throw new ForbiddenException(
        'Managers cannot assign OWNER or ADMIN project roles',
      );
    }

    await this.ensureUserBelongsToTenant(tenantId, dto.userId);

    return this.repository.upsertMember(
      tenantId,
      projectId,
      dto.userId,
      dto.role,
    );
  }

  async updateMemberRole(
    actor: any,
    projectId: string,
    userId: string,
    dto: UpdateProjectMemberRoleDto,
  ) {
    const tenantId = this.access.getTenantIdOrThrow(actor);
    const actorRole = await this.access.assertProjectManageAccess(
      actor,
      tenantId,
      projectId,
    );

    if (
      actorRole === TaskAccessRole.MANAGER &&
      (dto.role === TaskAccessRole.OWNER || dto.role === TaskAccessRole.ADMIN)
    ) {
      throw new ForbiddenException(
        'Managers cannot assign OWNER or ADMIN project roles',
      );
    }

    const existing = await this.repository.findMember(
      tenantId,
      projectId,
      userId,
    );
    if (!existing) {
      throw new NotFoundException('Project member not found');
    }

    if (
      actorRole === TaskAccessRole.MANAGER &&
      (existing.role === TaskAccessRole.OWNER ||
        existing.role === TaskAccessRole.ADMIN)
    ) {
      throw new ForbiddenException(
        'Managers cannot modify OWNER or ADMIN project members',
      );
    }

    if (
      existing.role === TaskAccessRole.OWNER &&
      dto.role !== TaskAccessRole.OWNER
    ) {
      const ownerCount = await this.repository.countOwners(tenantId, projectId);
      if (ownerCount <= 1) {
        throw new BadRequestException(
          'At least one owner must remain in the project',
        );
      }
    }

    return this.repository.updateMemberRole(projectId, userId, dto.role);
  }

  async removeMember(actor: any, projectId: string, userId: string) {
    const tenantId = this.access.getTenantIdOrThrow(actor);
    const actorRole = await this.access.assertProjectManageAccess(
      actor,
      tenantId,
      projectId,
    );

    const existing = await this.repository.findMember(
      tenantId,
      projectId,
      userId,
    );
    if (!existing) {
      throw new NotFoundException('Project member not found');
    }

    if (
      actorRole === TaskAccessRole.MANAGER &&
      (existing.role === TaskAccessRole.OWNER ||
        existing.role === TaskAccessRole.ADMIN)
    ) {
      throw new ForbiddenException(
        'Managers cannot remove OWNER or ADMIN project members',
      );
    }

    if (existing.role === TaskAccessRole.OWNER) {
      const ownerCount = await this.repository.countOwners(tenantId, projectId);
      if (ownerCount <= 1) {
        throw new BadRequestException(
          'Cannot remove the last owner from the project',
        );
      }
    }

    return this.repository.deleteMember(projectId, userId);
  }

  async updateSettings(
    actor: any,
    projectId: string,
    dto: UpdateProjectSettingsDto,
  ) {
    const tenantId = this.access.getTenantIdOrThrow(actor);
    await this.access.assertProjectManageAccess(actor, tenantId, projectId);

    const data: Prisma.ProjectUpdateInput = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.description !== undefined) data.description = dto.description;
    if (dto.settings !== undefined) {
      data.settings = dto.settings as Prisma.InputJsonValue;
    }

    if (Object.keys(data).length === 0) {
      throw new BadRequestException('No project settings provided to update');
    }

    return this.repository.updateProject(tenantId, projectId, data);
  }
}
