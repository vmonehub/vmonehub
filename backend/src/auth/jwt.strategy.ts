import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private prisma: PrismaService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey:
        process.env.JWT_SECRET || 'super-secret-key-change-in-production',
    });
  }

  async validate(payload: any) {
    if (process.env.DEBUG_AUTH_LOGS === 'true') {
      console.log('JWT Strategy payload:', {
        sub: payload?.sub,
        role: payload?.role,
        tenantId: payload?.tenantId ?? null,
        branchId: payload?.branchId ?? null,
      });
    }

    // Dynamic Database Validation to enforce immediate logout on deletion
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: { salesProfile: true },
    });

    if (!user) {
      throw new UnauthorizedException('User account no longer exists.');
    }

    // Check Sales Executive Status
    if (user.role === 'SALES_EXECUTIVE' && user.salesProfile) {
      if (user.salesProfile.status === 'INACTIVE') {
        throw new UnauthorizedException('Your account is currently inactive.');
      }
      if (user.salesProfile.status === 'REMOVED') {
        throw new UnauthorizedException('Your account has been removed.');
      }
    }

    // Check Tenant Status
    if (user.tenantId) {
      const tenant = await this.prisma.tenant.findUnique({
        where: { id: user.tenantId },
      });
      if (!tenant || tenant.status === 'REMOVED') {
        throw new UnauthorizedException('Your business account has been removed.');
      }
      if (tenant.status === 'SUSPENDED') {
        throw new UnauthorizedException('Your business account is suspended.');
      }
    }

    return {
      id: payload.sub, // Ensuring req.user.id exists for Controllers
      userId: payload.sub,
      email: payload.username,
      role: payload.role,
      tenantId: payload.tenantId,
      branchId: payload.branchId ?? null,
    };
  }
}
