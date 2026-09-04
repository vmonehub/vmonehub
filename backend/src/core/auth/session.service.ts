import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { randomUUID } from 'crypto';

@Injectable()
export class SessionService {
  constructor(private prisma: PrismaService) {}

  async createSession(
    userId: string,
    metadata?: { userAgent?: string; ipAddress?: string },
    options?: { isImpersonated?: boolean; expiresInMinutes?: number },
  ) {
    const isImpersonated = Boolean(options?.isImpersonated);
    const expiresAt = new Date();

    if (options?.expiresInMinutes) {
      expiresAt.setMinutes(expiresAt.getMinutes() + options.expiresInMinutes);
    } else if (isImpersonated) {
      expiresAt.setHours(expiresAt.getHours() + 1); // 1 hour TTL for impersonation
    } else {
      expiresAt.setDate(expiresAt.getDate() + 7); // 7 days expiration by default
    }

    const session = await this.prisma.userSession.create({
      data: {
        userId,
        expiresAt,
        lastUsedAt: new Date(),
        userAgent: metadata?.userAgent,
        ipAddress: metadata?.ipAddress,
        isImpersonated,
      },
    });

    return session.id;
  }

  async validateSession(sessionId: string) {
    if (!sessionId) {
      throw new UnauthorizedException('Missing session ID');
    }

    const session = await this.prisma.userSession.findUnique({
      where: { id: sessionId },
    });

    if (!session) {
      throw new UnauthorizedException('Session not found');
    }

    if (session.revokedAt) {
      throw new UnauthorizedException('Session has been revoked');
    }

    if (session.expiresAt < new Date()) {
      throw new UnauthorizedException('Session has expired');
    }

    return session;
  }

  async touchSession(sessionId: string) {
    // Avoid hitting DB on every request. Throttle to once per hour.
    const session = await this.prisma.userSession.findUnique({
      where: { id: sessionId },
    });

    if (!session || session.revokedAt || session.expiresAt < new Date()) {
      return;
    }

    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);

    if (!session.lastUsedAt || session.lastUsedAt < oneHourAgo) {
      await this.prisma.userSession.update({
        where: { id: sessionId },
        data: { lastUsedAt: now },
      });
    }
  }

  async revokeSession(sessionId: string) {
    await this.prisma.userSession.update({
      where: { id: sessionId },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllUserSessions(userId: string) {
    await this.prisma.userSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}
