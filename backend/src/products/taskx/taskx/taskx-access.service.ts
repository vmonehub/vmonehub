import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { TaskAccessRole, GlobalRole, TenantRole } from '@prisma/client';

type AuthUser = {
  id?: string;
  userId?: string;
  role?: string; // Legacy fallback
  tenantRole?: string;
  globalRole?: string;
  isImpersonated?: boolean;
  tenantId?: string | null;
};

export const ROLE_WEIGHT: Record<TaskAccessRole, number> = {
  OWNER: 5,
  ADMIN: 4,
  MANAGER: 3,
  MEMBER: 2,
  VIEWER: 1,
  GUEST: 0,
};

@Injectable()
export class TaskxAccessService {
  constructor(private readonly prisma: PrismaService) {}

  getTenantIdOrThrow(user: AuthUser | null | undefined): string {
    const tenantId = String(user?.tenantId || '').trim();
    if (!tenantId) {
      throw new ForbiddenException('Tenant context is required');
    }
    return tenantId;
  }

  getUserIdOrThrow(user: AuthUser | null | undefined): string {
    const userId = String(user?.id || user?.userId || '').trim();
    if (!userId) {
      throw new ForbiddenException('Authenticated user is required');
    }
    return userId;
  }

  isGlobalAdminRole(role?: string | null) {
    return role === GlobalRole.SUPER_ADMIN;
  }

  isTenantAdminRole(role?: string | null) {
    return role === TenantRole.ADMIN;
  }

  hasTenantWideManageAccess(user: AuthUser | null | undefined) {
    const globalRole = String(user?.globalRole || '').trim();
    const tenantRole = String(user?.tenantRole || user?.role || '').trim();

    if (this.isGlobalAdminRole(globalRole)) {
      return Boolean(user?.isImpersonated);
    }

    return this.isTenantAdminRole(tenantRole);
  }

  private highestRole(
    left: TaskAccessRole | null,
    right: TaskAccessRole | null,
  ): TaskAccessRole | null {
    if (!left) return right;
    if (!right) return left;
    return ROLE_WEIGHT[left] >= ROLE_WEIGHT[right] ? left : right;
  }

  async getTeamRoleForUser(
    tenantId: string,
    teamId: string,
    userId: string,
  ): Promise<TaskAccessRole | null> {
    const membership = await this.prisma.teamMember.findFirst({
      where: {
        tenantId,
        teamId,
        userId,
      },
      select: { role: true },
    });

    return membership?.role || null;
  }

  async getProjectRoleForUser(
    tenantId: string,
    projectId: string,
    userId: string,
  ): Promise<TaskAccessRole | null> {
    const [projectMembership, project] = await Promise.all([
      this.prisma.projectMember.findFirst({
        where: {
          tenantId,
          projectId,
          userId,
        },
        select: { role: true },
      }),
      this.prisma.project.findFirst({
        where: {
          id: projectId,
          tenantId,
        },
        select: { teamId: true },
      }),
    ]);

    if (!project) {
      return null;
    }

    const teamMembership = await this.prisma.teamMember.findFirst({
      where: {
        tenantId,
        teamId: project.teamId,
        userId,
      },
      select: { role: true },
    });

    return this.highestRole(
      projectMembership?.role || null,
      teamMembership?.role || null,
    );
  }

  canManageTeam(role: TaskAccessRole | null) {
    return role === TaskAccessRole.OWNER || role === TaskAccessRole.ADMIN;
  }

  canManageProject(role: TaskAccessRole | null) {
    return (
      role === TaskAccessRole.OWNER ||
      role === TaskAccessRole.ADMIN ||
      role === TaskAccessRole.MANAGER
    );
  }

  canReadProject(role: TaskAccessRole | null) {
    return Boolean(role);
  }

  canWriteTask(role: TaskAccessRole | null) {
    return this.canManageProject(role) || role === TaskAccessRole.MEMBER;
  }

  canCommentOnTask(role: TaskAccessRole | null) {
    return (
      role === TaskAccessRole.OWNER ||
      role === TaskAccessRole.ADMIN ||
      role === TaskAccessRole.MANAGER ||
      role === TaskAccessRole.MEMBER
    );
  }

  async assertTeamExists(tenantId: string, teamId: string) {
    const team = await this.prisma.team.findFirst({
      where: {
        id: teamId,
        tenantId,
      },
      select: {
        id: true,
      },
    });

    if (!team) {
      throw new NotFoundException('Team not found');
    }

    return team;
  }

  async assertProjectExists(tenantId: string, projectId: string) {
    const project = await this.prisma.project.findFirst({
      where: {
        id: projectId,
        tenantId,
      },
      select: {
        id: true,
        teamId: true,
      },
    });

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    return project;
  }

  async assertTaskWithProject(tenantId: string, taskId: string) {
    const task = await this.prisma.task.findFirst({
      where: {
        id: taskId,
        tenantId,
      },
      include: {
        project: {
          select: {
            id: true,
            teamId: true,
          },
        },
      },
    });

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    return task;
  }

  async assertTeamManageAccess(
    user: AuthUser | null | undefined,
    tenantId: string,
    teamId: string,
  ) {
    if (this.hasTenantWideManageAccess(user)) {
      return TaskAccessRole.ADMIN;
    }

    const userId = this.getUserIdOrThrow(user);
    const role = await this.getTeamRoleForUser(tenantId, teamId, userId);
    if (!this.canManageTeam(role)) {
      throw new ForbiddenException('Team admin access is required');
    }
    return role;
  }

  async assertProjectReadAccess(
    user: AuthUser | null | undefined,
    tenantId: string,
    projectId: string,
  ) {
    if (this.hasTenantWideManageAccess(user)) {
      return TaskAccessRole.ADMIN;
    }

    const userId = this.getUserIdOrThrow(user);
    const role = await this.getProjectRoleForUser(tenantId, projectId, userId);
    if (!this.canReadProject(role)) {
      throw new ForbiddenException('Project access denied');
    }

    return role;
  }

  async assertProjectManageAccess(
    user: AuthUser | null | undefined,
    tenantId: string,
    projectId: string,
  ) {
    if (this.hasTenantWideManageAccess(user)) {
      return TaskAccessRole.ADMIN;
    }

    const userId = this.getUserIdOrThrow(user);
    const role = await this.getProjectRoleForUser(tenantId, projectId, userId);
    if (!this.canManageProject(role)) {
      throw new ForbiddenException('Project write access is required');
    }

    return role;
  }
}
