import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcrypt';
import { UserRole, SalesStatus, TenantStatus } from '@prisma/client';
import { MailService } from '../mail/mail.service';
import * as crypto from 'crypto';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private mailService: MailService,
  ) { }

  async validateUser(email: string, pass: string): Promise<any> {
    // --- DEV MODE MAGIC LOGIN ---
    if (email === '1') {
      const user = await this.prisma.user.findFirst({
        where: { role: 'SALES_EXECUTIVE' },
        include: { salesProfile: true },
      });

      if (user) {
        // Check sales executive status even for magic login
        if (user.salesProfile) {
          if (user.salesProfile.status === 'INACTIVE') {
            throw new UnauthorizedException(
              'Your account has been inactive. Please contact helpdesk.',
            );
          }
          if (user.salesProfile.status === 'REMOVED') {
            throw new UnauthorizedException(
              'Your account has been removed. Please contact helpdesk.',
            );
          }
        }
        const { passwordHash, ...result } = user;
        return result;
      }
    }
    if (email === '2') {
      const user = await this.prisma.user.findFirst({
        where: { role: 'TENANT_ADMIN' },
      });
      if (user) {
        const { passwordHash, ...result } = user;
        return result;
      }
    }
    if (email === '3') {
      // Super Admin
      const user = await this.prisma.user.findFirst({
        where: { role: 'SUPER_ADMIN' },
      });
      if (user) {
        const { passwordHash, ...result } = user;
        return result;
      }
    }
    // ----------------------------

    const user = await this.prisma.user.findUnique({
      where: { email },
      include: { salesProfile: true },
    });

    if (
      user &&
      user.passwordHash &&
      (await bcrypt.compare(pass, user.passwordHash))
    ) {
      // Check if user is a sales executive and validate status
      if (user.role === 'SALES_EXECUTIVE' && user.salesProfile) {
        if (user.salesProfile.status === 'INACTIVE') {
          throw new UnauthorizedException(
            'Your account has been inactive. Please contact helpdesk.',
          );
        }
        if (user.salesProfile.status === 'REMOVED') {
          throw new UnauthorizedException(
            'Your account has been removed. Please contact helpdesk.',
          );
        }
      }

      // Check Tenant Status for Tenant Users/Admins
      if (
        (user.role === 'TENANT_ADMIN' || user.role === 'TENANT_USER') &&
        user.tenantId
      ) {
        const tenant = await this.prisma.tenant.findUnique({
          where: { id: user.tenantId },
        });
        if (tenant) {
          if (tenant.status === 'SUSPENDED') {
            throw new UnauthorizedException(
              'Your business account is suspended. Please contact support.',
            );
          }
          if (tenant.status === 'REMOVED') {
            throw new UnauthorizedException(
              'Your business account has been removed.',
            );
          }
        }
      }

      const { passwordHash, ...result } = user;
      return result;
    }
    return null;
  }

  async login(user: any) {
    const payload = {
      username: user.email,
      sub: user.id,
      id: user.id,
      role: user.role,
      tenantId: user.tenantId,
      branchId: user.branchId ?? null,
    };
    return {
      access_token: this.jwtService.sign(payload),
      user: payload,
    };
  }

  async register(data: {
    email: string;
    password: string;
    role: UserRole;
    phone?: string;
  }) {
    const existing = await this.prisma.user.findUnique({
      where: { email: data.email },
    });
    if (existing) {
      throw new UnauthorizedException('User already exists');
    }
    const hash = await bcrypt.hash(data.password, 10);
    const user = await this.prisma.user.create({
      data: {
        email: data.email,
        passwordHash: hash,
        role: data.role,
        phone: data.phone,
      },
    });
    const { passwordHash, ...result } = user;
    return result;
  }

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ) {
    if (!newPassword) {
      throw new BadRequestException('New password is required');
    }
    if (newPassword.length < 8) {
      throw new BadRequestException(
        'New password must be at least 8 characters',
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, passwordHash: true },
    });

    if (!user || !user.passwordHash) {
      if (!user) {
        throw new UnauthorizedException('Invalid user credentials');
      }
      const newHash = await bcrypt.hash(newPassword, 10);
      await this.prisma.user.update({
        where: { id: userId },
        data: { passwordHash: newHash },
      });
      return { success: true };
    }

    if (!currentPassword) {
      throw new BadRequestException('Current password is required');
    }

    const isCurrentValid = await bcrypt.compare(
      currentPassword,
      user.passwordHash,
    );
    if (!isCurrentValid) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    const isSamePassword = await bcrypt.compare(newPassword, user.passwordHash);
    if (isSamePassword) {
      throw new BadRequestException(
        'New password cannot be the same as current password',
      );
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash: newHash },
    });

    return { success: true };
  }

  async forgotPassword(email: string) {
    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      throw new BadRequestException('No account found with that email address.');
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetTokenExpiry = new Date(Date.now() + 3600000); // 1 hour from now

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        resetPasswordToken: resetToken,
        resetPasswordExpires: resetTokenExpiry,
      },
    });

    await this.mailService.sendPasswordResetEmail(user.email, resetToken);

    return { success: true, message: 'If an account with that email exists, a password reset link has been sent.' };
  }

  async resetPassword(token: string, newPassword: string) {
    if (!newPassword || newPassword.length < 8) {
      throw new BadRequestException('New password must be at least 8 characters');
    }

    const user = await this.prisma.user.findFirst({
      where: {
        resetPasswordToken: token,
        resetPasswordExpires: {
          gt: new Date(),
        },
      },
    });

    if (!user) {
      throw new BadRequestException('Password reset token is invalid or has expired.');
    }

    const newHash = await bcrypt.hash(newPassword, 10);

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: newHash,
        resetPasswordToken: null,
        resetPasswordExpires: null,
      },
    });

    return { success: true, message: 'Password has been successfully reset.' };
  }
}
