import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../core/prisma/prisma.service';

type DbClient = Prisma.TransactionClient | PrismaService;

@Injectable()
export class CommentRepository {
  constructor(private readonly prisma: PrismaService) {}

  private db(tx?: Prisma.TransactionClient): DbClient {
    return tx ?? this.prisma;
  }

  create(
    data: {
      tenantId: string;
      taskId: string;
      userId: string;
      content: string;
    },
    tx?: Prisma.TransactionClient,
  ) {
    return this.db(tx).taskComment.create({
      data,
      include: {
        user: {
          select: {
            id: true,
            email: true,
          },
        },
      },
    });
  }

  list(tenantId: string, taskId: string, skip: number, take: number) {
    return this.prisma.taskComment.findMany({
      where: {
        tenantId,
        taskId,
      },
      orderBy: [{ createdAt: 'asc' }],
      skip,
      take,
      include: {
        user: {
          select: {
            id: true,
            email: true,
          },
        },
      },
    });
  }

  count(tenantId: string, taskId: string) {
    return this.prisma.taskComment.count({
      where: {
        tenantId,
        taskId,
      },
    });
  }
}
