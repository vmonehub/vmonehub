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
import { AuthService } from './auth.service';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from './jwt-auth.guard';
import { SettingsService } from '../settings/settings.service';

@Controller('auth')
export class AuthController {
  constructor(
    private authService: AuthService,
    private settingsService: SettingsService,
  ) {}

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
    return this.authService.getSession(req.user?.id);
  }

  @Post('register')
  async register(@Body() body: any) {
    const role = body.role || UserRole.TENANT_USER;
    const isTenantRole =
      role === UserRole.TENANT_ADMIN ||
      role === UserRole.TENANT_USER ||
      role === UserRole.TENANT_CA;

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
    if (req.user?.role !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException('Only super admin can change this password');
    }

    return this.authService.changePassword(
      req.user.id,
      body?.currentPassword,
      body?.newPassword,
    );
  }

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

  @Post('reset-password')
  async resetPassword(@Body() body: { token: string; newPassword: string }) {
    if (!body.token || !body.newPassword) {
      throw new BadRequestException('Token and new password are required');
    }
    return this.authService.resetPassword(body.token, body.newPassword);
  }
}
