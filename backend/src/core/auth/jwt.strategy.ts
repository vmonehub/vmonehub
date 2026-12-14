// @ts-nocheck
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { SessionService } from './session.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private prisma: PrismaService,
    private sessionService: SessionService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET || 'dev-jwt-secret-change-me',
      passReqToCallback: true,
    });
  }

  private normalizeTenantId(tenantId: unknown) {
    return String(tenantId || '').trim();
  }

  async validate(req: Request, payload: any) {
    if (process.env.DEBUG_AUTH_LOGS === 'true') {
      console.log('JWT Strategy payload:', payload);
    }

    if (!payload.sessionId || !payload.userId) {
      throw new UnauthorizedException('Invalid token payload');
    }

    // 1-6. Validate session using SessionService (handles exists, not revoked, not expired)
    const session = await this.sessionService.validateSession(
      payload.sessionId,
    );

    // 7-8. Validate user exists and is active
    const user = await this.prisma.user.findUnique({
      where: { id: payload.userId },
      include: { salesProfile: true },
    });

    if (!user) {
      throw new UnauthorizedException('User account no longer exists.');
    }

    if (user.isActive === false) {
      throw new UnauthorizedException('Your account has been paused.');
    }

    // Check Sales Executive Status
    if (user.role === 'SALES_EXECUTIVE') {
      if (!user.salesProfile) {
        throw new UnauthorizedException(
          'Sales executive profile not found. Contact your administrator.',
        );
      }
      if (user.salesProfile.status === 'INACTIVE') {
        throw new UnauthorizedException('Your account is currently inactive.');
      }
      if (user.salesProfile.status === 'REMOVED') {
        throw new UnauthorizedException('Your account has been removed.');
      }
    }

    // Touch the session to update lastUsedAt
    await this.sessionService.touchSession(payload.sessionId).catch((err) => {
      console.error('Failed to touch session:', err);
    });

    // Provide the canonical user context for downstream guards
    return {
      id: payload.userId, // Alias for legacy support if needed
      userId: payload.userId,
      tenantIds: payload.tenantIds || [],
      sessionId: payload.sessionId,
      globalRole: payload.globalRole,
      isImpersonated: Boolean(session.isImpersonated),
    };
  }
}
