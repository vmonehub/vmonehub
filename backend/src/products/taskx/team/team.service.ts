import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { TaskAccessRole } from '@prisma/client';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { TaskxAccessService, ROLE_WEIGHT } from '../taskx/taskx-access.service';
import { AddTeamMemberDto } from './dto/add-team-member.dto';
import { CreateTeamDto } from './dto/create-team.dto';
import { ListTeamMembersDto } from './dto/list-team-members.dto';
import { ListTeamsDto } from './dto/list-teams.dto';
import { UpdateTeamMemberRoleDto } from './dto/update-team-member-role.dto';
import { TeamRepository } from './team.repository';

@Injectable()
export class TeamService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly repository: TeamRepository,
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

  async createTeam(actor: any, dto: CreateTeamDto) {
    const tenantId = this.access.getTenantIdOrThrow(actor);
    const actorId = this.access.getUserIdOrThrow(actor);

    if (!this.access.hasTenantWideManageAccess(actor)) {
      throw new ForbiddenException('Only tenant admins can create teams');
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const team = await this.repository.create(
        {
          tenantId,
          name: dto.name,
          description: dto.description,
          createdById: actorId,
        },
        tx,
      );

      await this.repository.upsertMember(
        tenantId,
        team.id,
        actorId,
        TaskAccessRole.OWNER,
        tx,
      );

      return this.repository.findById(tenantId, team.id, tx);
    });

    return created;
  }

  async listTeams(actor: any, query: ListTeamsDto) {
    const tenantId = this.access.getTenantIdOrThrow(actor);
    const userId = this.access.getUserIdOrThrow(actor);
    const { page, limit, skip } = this.parsePagination(query);

    const search = String(query.search || '').trim() || undefined;

    const [data, total] = this.access.hasTenantWideManageAccess(actor)
      ? await Promise.all([
          this.repository.listForTenant(tenantId, {
            search,
            skip,
            take: limit,
          }),
          this.repository.countForTenant(tenantId, search),
        ])
      : await Promise.all([
          this.repository.listForUser(tenantId, userId, {
            search,
            skip,
            take: limit,
          }),
          this.repository.countForUser(tenantId, userId, search),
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

  async listMembers(actor: any, teamId: string, query: ListTeamMembersDto) {
    const tenantId = this.access.getTenantIdOrThrow(actor);
    const actorUserId = this.access.getUserIdOrThrow(actor);

    await this.access.assertTeamExists(tenantId, teamId);

    if (!this.access.hasTenantWideManageAccess(actor)) {
      const role = await this.access.getTeamRoleForUser(
        tenantId,
        teamId,
        actorUserId,
      );
      if (!role) {
        throw new ForbiddenException('Team access denied');
      }
    }

    const { page, limit, skip } = this.parsePagination(query);
    const [data, total] = await Promise.all([
      this.repository.listMembers(tenantId, teamId, skip, limit),
      this.repository.countMembers(tenantId, teamId),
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

  async addMember(actor: any, teamId: string, dto: AddTeamMemberDto) {
    const tenantId = this.access.getTenantIdOrThrow(actor);
    await this.access.assertTeamExists(tenantId, teamId);
    const actorRole = await this.access.assertTeamManageAccess(
      actor,
      tenantId,
      teamId,
    );

    if (ROLE_WEIGHT[dto.role] > ROLE_WEIGHT[actorRole]) {
      throw new ForbiddenException('Cannot assign a role higher than your own');
    }

    await this.ensureUserBelongsToTenant(tenantId, dto.userId);

    return this.repository.upsertMember(tenantId, teamId, dto.userId, dto.role);
  }

  async updateMemberRole(
    actor: any,
    teamId: string,
    userId: string,
    dto: UpdateTeamMemberRoleDto,
  ) {
    const tenantId = this.access.getTenantIdOrThrow(actor);
    await this.access.assertTeamExists(tenantId, teamId);
    const actorRole = await this.access.assertTeamManageAccess(
      actor,
      tenantId,
      teamId,
    );

    if (ROLE_WEIGHT[dto.role] > ROLE_WEIGHT[actorRole]) {
      throw new ForbiddenException('Cannot assign a role higher than your own');
    }

    const existing = await this.repository.findMember(tenantId, teamId, userId);
    if (!existing) {
      throw new NotFoundException('Team member not found');
    }

    if (
      existing.role === TaskAccessRole.OWNER &&
      dto.role !== TaskAccessRole.OWNER
    ) {
      const ownerCount = await this.repository.countOwners(tenantId, teamId);
      if (ownerCount <= 1) {
        throw new BadRequestException(
          'At least one owner must remain in the team',
        );
      }
    }

    return this.repository.updateMemberRole(tenantId, teamId, userId, dto.role);
  }

  async removeMember(actor: any, teamId: string, userId: string) {
    const tenantId = this.access.getTenantIdOrThrow(actor);
    await this.access.assertTeamExists(tenantId, teamId);
    const actorRole = await this.access.assertTeamManageAccess(
      actor,
      tenantId,
      teamId,
    );

    const existing = await this.repository.findMember(tenantId, teamId, userId);
    if (!existing) {
      throw new NotFoundException('Team member not found');
    }

    if (ROLE_WEIGHT[existing.role] > ROLE_WEIGHT[actorRole]) {
      throw new ForbiddenException(
        'Cannot remove a member with a role higher than your own',
      );
    }

    if (existing.role === TaskAccessRole.OWNER) {
      const ownerCount = await this.repository.countOwners(tenantId, teamId);
      if (ownerCount <= 1) {
        throw new BadRequestException(
          'Cannot remove the last owner from the team',
        );
      }
    }

    return this.repository.deleteMember(tenantId, teamId, userId);
  }
}
