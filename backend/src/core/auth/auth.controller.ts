import {
  Body,
  BadRequestException,
  Controller,
  ForbiddenException,
  Get,
  Patch,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { Throttle, SkipThrottle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { GlobalRole, TenantRole } from '@prisma/client';
import { JwtAuthGuard } from './jwt-auth.guard';
import { SettingsService } from '../settings/settings.service';
import { SessionService } from './session.service';

@Controller('auth')
export class AuthController {
  constructor(
    private authService: AuthService,
    private settingsService: SettingsService,
    private sessionService: SessionService,
  ) {}

  @SkipThrottle()
  @Get('onboarding-flags')
  async onboardingFlags() {
    const [allowTenantSignup, allowSalesOnboarding] = await Promise.all([
      this.settingsService.isAdminFlagEnabled('allowTenantSignup'),
      this.settingsService.isAdminFlagEnabled('allowSalesOnboarding'),
    ]);

    return {
      allowTenantSignup,
      allowSalesOnboarding,
    };
  }

  // Login: 10 attempts per minute per IP — protects against credential stuffing.
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('login')
  async login(@Body() req: any) {
    const user = await this.authService.validateUser(req.email, req.password, {
      tenantId: req.tenantId,
    });
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }
    return this.authService.login(user, {
      tenantId: req.tenantId,
      portal: req.portal,
    });
  }

  @Post('switch-tenant')
  @UseGuards(JwtAuthGuard)
  async switchTenant(
    @Body() body: { tenantId: string; portal?: string },
    @Req() req: any,
  ) {
    const tenantId = String(body?.tenantId || '').trim();
    if (!tenantId) {
      throw new BadRequestException('tenantId is required');
    }

    return this.authService.loginByUserId(req.user?.id, {
      tenantId,
      portal: body?.portal,
    });
  }

  @Get('session')
  @UseGuards(JwtAuthGuard)
  async session(@Req() req: any) {
    return this.authService.getSession(req.user?.userId || req.user?.id);
  }

  @Post('logout')
  @UseGuards(JwtAuthGuard)
  async logout(@Req() req: any) {
    if (req.user?.sessionId) {
      await this.sessionService.revokeSession(req.user.sessionId);
    }
    return { success: true };
  }

  // Register: 5 per minute per IP — prevents automated tenant account creation.
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('register')
  async register(@Body() body: any) {
    const role = body.role || TenantRole.USER;
    const isTenantRole =
      role === TenantRole.ADMIN ||
      role === TenantRole.USER ||
      role === TenantRole.CA;

    if (isTenantRole) {
      const allowSignup =
        await this.settingsService.isAdminFlagEnabled('allowTenantSignup');
      if (!allowSignup) {
        throw new ForbiddenException('Tenant signup is disabled by admin');
      }
    }

    const requireStrongPassword = await this.settingsService.isAdminFlagEnabled(
      'requireStrongPassword',
    );
    if (requireStrongPassword && String(body.password || '').length < 8) {
      throw new BadRequestException('Password must be at least 8 characters');
    }

    // In production, restrict who can register what role
    return this.authService.register({
      email: body.email,
      password: body.password,
      role,
      phone: body.phone,
    });
  }

  @Patch('change-password')
  @UseGuards(JwtAuthGuard)
  async changePassword(
    @Body()
    body: {
      currentPassword: string;
      newPassword: string;
    },
    @Req() req: any,
  ) {
    if (req.user?.globalRole !== GlobalRole.SUPER_ADMIN) {
      throw new ForbiddenException('Only super admin can change this password');
    }

    return this.authService.changePassword(
      req.user.id,
      body?.currentPassword,
      body?.newPassword,
    );
  }

  // Forgot-password: 5 per minute — prevents email bombing.
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('forgot-password')
  async forgotPassword(
    @Body()
    body: {
      email: string;
      scope?: 'sales' | 'tenant' | 'all';
      portal?: string;
    },
  ) {
    if (!body.email) {
      throw new BadRequestException('Email is required');
    }
    return this.authService.forgotPassword(body.email, {
      scope: body.scope,
      portal: body.portal,
    });
  }

  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('reset-password')
  async resetPassword(@Body() body: { token: string; newPassword: string }) {
    if (!body.token || !body.newPassword) {
      throw new BadRequestException('Token and new password are required');
    }
    return this.authService.resetPassword(body.token, body.newPassword);
  }

  @Post('impersonate/:tenantId')
  @UseGuards(JwtAuthGuard)
  async impersonate(@Req() req: any, @Body() body: { portal?: string }) {
    if (req.user?.globalRole !== GlobalRole.SUPER_ADMIN) {
      throw new ForbiddenException(
        'Only super admins can impersonate tenants.',
      );
    }
    const tenantId = req.params.tenantId;
    if (!tenantId) {
      throw new BadRequestException('Tenant ID is required.');
    }

    return this.authService.impersonateTenant(req.user, tenantId, body.portal);
  }
}
