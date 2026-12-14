import { Injectable } from '@nestjs/common';
import { Prisma, TaskAccessRole } from '@prisma/client';
import { PrismaService } from '../../../core/prisma/prisma.service';

type DbClient = Prisma.TransactionClient | PrismaService;

@Injectable()
export class ProjectRepository {
  constructor(private readonly prisma: PrismaService) {}

  private db(tx?: Prisma.TransactionClient): DbClient {
    return tx ?? this.prisma;
  }

  create(
    data: {
      tenantId: string;
      teamId: string;
      name: string;
      description?: string;
      settings?: Prisma.InputJsonValue;
      createdById: string;
    },
    tx?: Prisma.TransactionClient,
  ) {
    return this.db(tx).project.create({
      data,
      include: {
        team: {
          select: {
            id: true,
            name: true,
          },
        },
        _count: {
          select: {
            members: true,
            tasks: true,
          },
        },
      },
    });
  }

  findById(tenantId: string, projectId: string, tx?: Prisma.TransactionClient) {
    return this.db(tx).project.findFirst({
      where: {
        id: projectId,
        tenantId,
      },
      include: {
        team: {
          select: {
            id: true,
            name: true,
          },
        },
        _count: {
          select: {
            members: true,
            tasks: true,
          },
        },
      },
    });
  }

  listForTenant(
    tenantId: string,
    args: {
      teamId?: string;
      search?: string;
      skip: number;
      take: number;
    },
  ) {
    return this.prisma.project.findMany({
      where: {
        tenantId,
        ...(args.teamId ? { teamId: args.teamId } : {}),
        ...(args.search
          ? {
              name: {
                contains: args.search,
                mode: 'insensitive',
              },
            }
          : {}),
      },
      orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
      skip: args.skip,
      take: args.take,
      include: {
        team: {
          select: {
            id: true,
            name: true,
          },
        },
        _count: {
          select: {
            members: true,
            tasks: true,
          },
        },
      },
    });
  }

  countForTenant(tenantId: string, teamId?: string, search?: string) {
    return this.prisma.project.count({
      where: {
        tenantId,
        ...(teamId ? { teamId } : {}),
        ...(search
          ? {
              name: {
                contains: search,
                mode: 'insensitive',
              },
            }
          : {}),
      },
    });
  }

  listForUser(
    tenantId: string,
    userId: string,
    args: {
      teamId?: string;
      search?: string;
      skip: number;
      take: number;
    },
  ) {
    return this.prisma.project.findMany({
      where: {
        tenantId,
        ...(args.teamId ? { teamId: args.teamId } : {}),
        ...(args.search
          ? {
              name: {
                contains: args.search,
                mode: 'insensitive',
              },
            }
          : {}),
        OR: [
          {
            members: {
              some: {
                userId,
              },
            },
          },
          {
            team: {
              members: {
                some: {
                  userId,
                },
              },
            },
          },
        ],
      },
      orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
      skip: args.skip,
      take: args.take,
      include: {
        members: {
          where: { userId },
          select: { role: true },
          take: 1,
        },
        team: {
          select: {
            id: true,
            name: true,
            members: {
              where: { userId },
              select: { role: true },
              take: 1,
            },
          },
        },
        _count: {
          select: {
            members: true,
            tasks: true,
          },
        },
      },
    });
  }

  countForUser(
    tenantId: string,
    userId: string,
    teamId?: string,
    search?: string,
  ) {
    return this.prisma.project.count({
      where: {
        tenantId,
        ...(teamId ? { teamId } : {}),
        ...(search
          ? {
              name: {
                contains: search,
                mode: 'insensitive',
              },
            }
          : {}),
        OR: [
          {
            members: {
              some: {
                userId,
              },
            },
          },
          {
            team: {
              members: {
                some: {
                  userId,
                },
              },
            },
          },
        ],
      },
    });
  }

  upsertMember(
    tenantId: string,
    projectId: string,
    userId: string,
    role: TaskAccessRole,
    tx?: Prisma.TransactionClient,
  ) {
    return this.db(tx).projectMember.upsert({
      where: {
        projectId_userId: {
          projectId,
          userId,
        },
        tenantId,
      },
      create: {
        tenantId,
        projectId,
        userId,
        role,
      },
      update: {
        role,
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            role: true,
            isActive: true,
          },
        },
      },
    });
  }

  updateMemberRole(
    tenantId: string,
    projectId: string,
    userId: string,
    role: TaskAccessRole,
    tx?: Prisma.TransactionClient,
  ) {
    return this.db(tx).projectMember.update({
      where: {
        projectId_userId: {
          projectId,
          userId,
        },
        tenantId,
      },
      data: {
        role,
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            role: true,
            isActive: true,
          },
        },
      },
    });
  }

  deleteMember(
    tenantId: string,
    projectId: string,
    userId: string,
    tx?: Prisma.TransactionClient,
  ) {
    return this.db(tx).projectMember.delete({
      where: {
        projectId_userId: {
          projectId,
          userId,
        },
        tenantId,
      },
    });
  }

  findMember(tenantId: string, projectId: string, userId: string) {
    return this.prisma.projectMember.findFirst({
      where: {
        tenantId,
        projectId,
        userId,
      },
    });
  }

  countOwners(tenantId: string, projectId: string) {
    return this.prisma.projectMember.count({
      where: {
        tenantId,
        projectId,
        role: TaskAccessRole.OWNER,
      },
    });
  }

  listMembers(tenantId: string, projectId: string, skip: number, take: number) {
    return this.prisma.projectMember.findMany({
      where: {
        tenantId,
        projectId,
      },
      orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
      skip,
      take,
      include: {
        user: {
          select: {
            id: true,
            email: true,
            role: true,
            isActive: true,
            createdAt: true,
          },
        },
      },
    });
  }

  countMembers(tenantId: string, projectId: string) {
    return this.prisma.projectMember.count({
      where: {
        tenantId,
        projectId,
      },
    });
  }

  updateProject(
    tenantId: string,
    projectId: string,
    data: Prisma.ProjectUpdateInput,
  ) {
    return this.prisma.project.update({
      where: {
        id: projectId,
        tenantId,
      },
      data,
      include: {
        team: {
          select: {
            id: true,
            name: true,
          },
        },
        _count: {
          select: {
            members: true,
            tasks: true,
          },
        },
      },
    });
  }
}
