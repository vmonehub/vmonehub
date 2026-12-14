import { Injectable } from '@nestjs/common';
import { Prisma, TaskAccessRole } from '@prisma/client';
import { PrismaService } from '../../../core/prisma/prisma.service';

type DbClient = Prisma.TransactionClient | PrismaService;

@Injectable()
export class TeamRepository {
  constructor(private readonly prisma: PrismaService) {}

  private db(tx?: Prisma.TransactionClient): DbClient {
    return tx ?? this.prisma;
  }

  create(
    data: {
      tenantId: string;
      name: string;
      description?: string;
      createdById: string;
    },
    tx?: Prisma.TransactionClient,
  ) {
    return this.db(tx).team.create({
      data,
      include: {
        _count: {
          select: {
            members: true,
            projects: true,
          },
        },
      },
    });
  }

  findById(tenantId: string, teamId: string, tx?: Prisma.TransactionClient) {
    return this.db(tx).team.findFirst({
      where: {
        id: teamId,
        tenantId,
      },
      include: {
        _count: {
          select: {
            members: true,
            projects: true,
          },
        },
      },
    });
  }

  listForTenant(
    tenantId: string,
    args: {
      search?: string;
      skip: number;
      take: number;
    },
  ) {
    return this.prisma.team.findMany({
      where: {
        tenantId,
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
        _count: {
          select: {
            members: true,
            projects: true,
          },
        },
      },
    });
  }

  countForTenant(tenantId: string, search?: string) {
    return this.prisma.team.count({
      where: {
        tenantId,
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
      search?: string;
      skip: number;
      take: number;
    },
  ) {
    return this.prisma.team.findMany({
      where: {
        tenantId,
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
            projects: {
              some: {
                members: {
                  some: {
                    userId,
                  },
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
        _count: {
          select: {
            members: true,
            projects: true,
          },
        },
      },
    });
  }

  countForUser(tenantId: string, userId: string, search?: string) {
    return this.prisma.team.count({
      where: {
        tenantId,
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
            projects: {
              some: {
                members: {
                  some: {
                    userId,
                  },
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
    teamId: string,
    userId: string,
    role: TaskAccessRole,
    tx?: Prisma.TransactionClient,
  ) {
    return this.db(tx).teamMember.upsert({
      where: {
        teamId_userId: {
          teamId,
          userId,
        },
        tenantId,
      },
      create: {
        tenantId,
        teamId,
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
    teamId: string,
    userId: string,
    role: TaskAccessRole,
    tx?: Prisma.TransactionClient,
  ) {
    return this.db(tx).teamMember.update({
      where: {
        teamId_userId: {
          teamId,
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
    teamId: string,
    userId: string,
    tx?: Prisma.TransactionClient,
  ) {
    return this.db(tx).teamMember.delete({
      where: {
        teamId_userId: {
          teamId,
          userId,
        },
        tenantId,
      },
    });
  }

  findMember(tenantId: string, teamId: string, userId: string) {
    return this.prisma.teamMember.findFirst({
      where: {
        tenantId,
        teamId,
        userId,
      },
    });
  }

  countOwners(tenantId: string, teamId: string) {
    return this.prisma.teamMember.count({
      where: {
        tenantId,
        teamId,
        role: TaskAccessRole.OWNER,
      },
    });
  }

  listMembers(tenantId: string, teamId: string, skip: number, take: number) {
    return this.prisma.teamMember.findMany({
      where: {
        tenantId,
        teamId,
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

  countMembers(tenantId: string, teamId: string) {
    return this.prisma.teamMember.count({
      where: {
        tenantId,
        teamId,
      },
    });
  }
}
