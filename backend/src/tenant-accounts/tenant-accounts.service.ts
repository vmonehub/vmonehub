import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  NonGstBillingMode,
  Prisma,
  TaxMode,
  TenantEmailMode,
  TenantWhatsappMode,
  UserRole,
} from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { CreateBranchDto } from './dto/create-branch.dto';
import { UpdateBranchDto } from './dto/update-branch.dto';
import { CreateTenantUserDto } from './dto/create-tenant-user.dto';
import { UpdateTenantUserDto } from './dto/update-tenant-user.dto';
import { UpdateTenantMessagingConfigDto } from './dto/update-tenant-messaging-config.dto';
import {
  normalizeNonGstBillingMode,
  normalizeTaxMode,
} from '../common/config/tax-mode.config';

@Injectable()
export class TenantAccountsService {
  constructor(
    private prisma: PrismaService,
    private subscriptionsService: SubscriptionsService,
  ) {}

  private getDbClient(tx?: Prisma.TransactionClient) {
    return tx ?? this.prisma;
  }

  private normalizeEmail(email: string) {
    return (email || '').trim().toLowerCase();
  }

  private normalizePhone(phone?: string | null) {
    if (!phone) return '';
    const cleaned = phone.replace(/[^\d]/g, '');
    if (cleaned.length === 12 && cleaned.startsWith('91')) {
      return cleaned.slice(2);
    }
    return cleaned;
  }

  private normalizeBranchName(name: string) {
    return (name || '').trim().replace(/\s+/g, ' ');
  }

  private sanitizeBranchCode(code?: string | null) {
    return (code || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 12);
  }

  private branchCodeFromName(name: string) {
    const cleaned = this.sanitizeBranchCode(name);
    if (cleaned.length >= 3) return cleaned.slice(0, 6);
    return (cleaned || 'BRANCH').slice(0, 6);
  }

  private async ensureTenantExists(
    tenantId: string,
    tx?: Prisma.TransactionClient,
  ) {
    const db = this.getDbClient(tx);
    const tenant = await db.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true, name: true, street: true, city: true, state: true, address: true },
    });
    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }
    return tenant;
  }

  private async resolveUniqueBranchCode(
    tenantId: string,
    requestedCode: string | undefined,
    branchName: string,
    options?: {
      tx?: Prisma.TransactionClient;
      excludeBranchId?: string;
    },
  ) {
    const db = this.getDbClient(options?.tx);
    const codes = await db.branch.findMany({
      where: { tenantId },
      select: { id: true, code: true },
    });

    const existing = new Set(
      codes
        .filter((row) => row.id !== options?.excludeBranchId)
        .map((row) => row.code),
    );

    let baseCode = this.sanitizeBranchCode(requestedCode);
    if (!baseCode) {
      baseCode = this.branchCodeFromName(branchName);
    }
    if (!baseCode) {
      baseCode = 'BRANCH';
    }

    if (!existing.has(baseCode)) {
      return baseCode;
    }

    for (let i = 2; i <= 999; i += 1) {
      const suffix = String(i);
      const head = baseCode.slice(0, Math.max(1, 12 - suffix.length));
      const candidate = `${head}${suffix}`;
      if (!existing.has(candidate)) {
        return candidate;
      }
    }

    throw new BadRequestException(
      'Unable to generate a unique branch code. Provide a custom code.',
    );
  }

  private async resolveBranchFromInput(
    tenantId: string,
    data: {
      branchId?: string;
      branchCode?: string;
    },
    tx?: Prisma.TransactionClient,
  ) {
    const db = this.getDbClient(tx);
    if (data.branchId) {
      const branch = await db.branch.findFirst({
        where: { id: data.branchId, tenantId },
      });
      if (!branch) {
        throw new BadRequestException('Selected branch does not belong to tenant');
      }
      return branch;
    }

    if (data.branchCode) {
      const code = this.sanitizeBranchCode(data.branchCode);
      const branch = await db.branch.findFirst({
        where: { tenantId, code },
      });
      if (!branch) {
        throw new BadRequestException(`Branch with code '${code}' not found`);
      }
      return branch;
    }

    return null;
  }

  private sanitizeUser(user: any) {
    const { passwordHash, ...safe } = user;
    return safe;
  }

  private getMessagingSecretKey() {
    const raw =
      process.env.TENANT_MESSAGING_SECRET ||
      process.env.JWT_SECRET ||
      process.env.NOTIFICATIONS_SECRET_KEY ||
      '';
    const trimmed = String(raw).trim();
    if (!trimmed) return null;
    return createHash('sha256').update(trimmed).digest();
  }

  private encryptSecret(value: string | null | undefined) {
    const plain = String(value || '').trim();
    if (!plain) return null;

    const key = this.getMessagingSecretKey();
    if (!key) {
      // Fallback keeps functionality even if secret key is not configured.
      return `plain:${plain}`;
    }

    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    const encrypted = Buffer.concat([
      cipher.update(plain, 'utf8'),
      cipher.final(),
    ]);
    const authTag = cipher.getAuthTag();

    return `enc:v1:${iv.toString('base64')}:${authTag.toString('base64')}:${encrypted.toString('base64')}`;
  }

  private decryptSecret(value: string | null | undefined) {
    const raw = String(value || '').trim();
    if (!raw) return null;

    if (raw.startsWith('plain:')) {
      return raw.slice('plain:'.length) || null;
    }

    if (!raw.startsWith('enc:v1:')) {
      return raw;
    }

    const key = this.getMessagingSecretKey();
    if (!key) return null;

    try {
      const parts = raw.split(':');
      if (parts.length !== 5) return null;
      const iv = Buffer.from(parts[2], 'base64');
      const authTag = Buffer.from(parts[3], 'base64');
      const encrypted = Buffer.from(parts[4], 'base64');
      const decipher = createDecipheriv('aes-256-gcm', key, iv);
      decipher.setAuthTag(authTag);
      const decrypted = Buffer.concat([
        decipher.update(encrypted),
        decipher.final(),
      ]);
      return decrypted.toString('utf8');
    } catch {
      return null;
    }
  }

  private sanitizeMessagingConfig(
    config: Prisma.TenantMessagingConfigGetPayload<{
      select: {
        tenantId: true;
        emailEnabled: true;
        emailMode: true;
        emailFromName: true;
        emailFromAddress: true;
        emailReplyTo: true;
        emailSubjectPrefix: true;
        emailWebhookUrl: true;
        emailApiKeyEnc: true;
        whatsappEnabled: true;
        whatsappMode: true;
        whatsappBusinessPhone: true;
        whatsappPhoneNumberId: true;
        whatsappWebhookUrl: true;
        whatsappDefaultCountryCode: true;
        whatsappTokenEnc: true;
        updatedById: true;
        updatedAt: true;
      };
    }> | null,
  ) {
    if (!config) {
      return {
        tenantId: '',
        emailEnabled: false,
        emailMode: 'NONE',
        emailFromName: null,
        emailFromAddress: null,
        emailReplyTo: null,
        emailSubjectPrefix: null,
        emailWebhookUrl: null,
        hasEmailApiKey: false,
        whatsappEnabled: false,
        whatsappMode: 'NONE',
        whatsappBusinessPhone: null,
        whatsappPhoneNumberId: null,
        whatsappWebhookUrl: null,
        whatsappDefaultCountryCode: '91',
        hasWhatsappToken: false,
        updatedById: null,
        updatedAt: null,
      };
    }

    return {
      tenantId: config.tenantId,
      emailEnabled: config.emailEnabled,
      emailMode: config.emailMode,
      emailFromName: config.emailFromName,
      emailFromAddress: config.emailFromAddress,
      emailReplyTo: config.emailReplyTo,
      emailSubjectPrefix: config.emailSubjectPrefix,
      emailWebhookUrl: config.emailWebhookUrl,
      hasEmailApiKey: Boolean(config.emailApiKeyEnc),
      whatsappEnabled: config.whatsappEnabled,
      whatsappMode: config.whatsappMode,
      whatsappBusinessPhone: config.whatsappBusinessPhone,
      whatsappPhoneNumberId: config.whatsappPhoneNumberId,
      whatsappWebhookUrl: config.whatsappWebhookUrl,
      whatsappDefaultCountryCode: config.whatsappDefaultCountryCode || '91',
      hasWhatsappToken: Boolean(config.whatsappTokenEnc),
      updatedById: config.updatedById,
      updatedAt: config.updatedAt,
    };
  }

  async listBranches(tenantId: string) {
    await this.ensureTenantExists(tenantId);
    return this.prisma.branch.findMany({
      where: { tenantId },
      orderBy: [{ isMain: 'desc' }, { name: 'asc' }],
    });
  }

  async createBranch(
    tenantId: string,
    data: CreateBranchDto,
    options?: {
      tx?: Prisma.TransactionClient;
      skipLimitCheck?: boolean;
    },
  ) {
    const db = this.getDbClient(options?.tx);
    await this.ensureTenantExists(tenantId, options?.tx);

    if (!options?.skipLimitCheck) {
      await this.subscriptionsService.assertLimitAvailable(
        tenantId,
        'branch',
        1,
        options?.tx,
      );
    }

    const name = this.normalizeBranchName(data.name);
    if (!name) {
      throw new BadRequestException('Branch name is required');
    }

    const existingByName = await db.branch.findFirst({
      where: {
        tenantId,
        name: {
          equals: name,
          mode: 'insensitive',
        },
      },
    });
    if (existingByName) {
      throw new BadRequestException(`Branch '${name}' already exists`);
    }

    const code = await this.resolveUniqueBranchCode(
      tenantId,
      data.code,
      name,
      { tx: options?.tx },
    );

    const existingCount = await db.branch.count({ where: { tenantId } });
    const isMain = data.isMain === true || existingCount === 0;

    if (isMain) {
      await db.branch.updateMany({
        where: { tenantId, isMain: true },
        data: { isMain: false },
      });
    }

    return db.branch.create({
      data: {
        tenantId,
        name,
        code,
        isMain,
        address: data.address,
        phone: data.phone,
        email: data.email,
        gstin: data.gstin,
        taxMode:
          data.taxMode === undefined || data.taxMode === null
            ? null
            : normalizeTaxMode(data.taxMode, TaxMode.GST),
        nonGstBillingMode: normalizeNonGstBillingMode(
          data.nonGstBillingMode,
          NonGstBillingMode.CUSTOMER_OPTIONAL,
        ),
        upiId: data.upiId || null,
        upiPayeeName: data.upiPayeeName || null,
        upiQrEnabled:
          data.upiQrEnabled === undefined || data.upiQrEnabled === null
            ? null
            : Boolean(data.upiQrEnabled),
        bankAccountName: data.bankAccountName || null,
        bankAccountNumber: data.bankAccountNumber || null,
        bankIFSC: data.bankIFSC || null,
        bankName: data.bankName || null,
        bankBranch: data.bankBranch || null,
      },
    });
  }

  async updateBranch(
    tenantId: string,
    branchId: string,
    data: UpdateBranchDto,
    options?: { tx?: Prisma.TransactionClient },
  ) {
    const db = this.getDbClient(options?.tx);
    await this.ensureTenantExists(tenantId, options?.tx);

    const branch = await db.branch.findFirst({
      where: { id: branchId, tenantId },
    });
    if (!branch) {
      throw new NotFoundException('Branch not found');
    }

    const updateData: Prisma.BranchUpdateInput = {};

    if (data.name !== undefined) {
      const nextName = this.normalizeBranchName(data.name);
      if (!nextName) {
        throw new BadRequestException('Branch name cannot be empty');
      }
      const existingByName = await db.branch.findFirst({
        where: {
          tenantId,
          id: { not: branchId },
          name: {
            equals: nextName,
            mode: 'insensitive',
          },
        },
      });
      if (existingByName) {
        throw new BadRequestException(`Branch '${nextName}' already exists`);
      }
      updateData.name = nextName;
    }

    if (data.code !== undefined) {
      const nextCode = this.sanitizeBranchCode(data.code);
      if (!nextCode) {
        throw new BadRequestException('Branch code cannot be empty');
      }
      const existingCode = await db.branch.findFirst({
        where: {
          tenantId,
          id: { not: branchId },
          code: nextCode,
        },
      });
      if (existingCode) {
        throw new BadRequestException(`Branch code '${nextCode}' already exists`);
      }
      updateData.code = nextCode;
    }

    if (data.address !== undefined) updateData.address = data.address;
    if (data.phone !== undefined) updateData.phone = data.phone;
    if (data.email !== undefined) updateData.email = data.email;
    if (data.gstin !== undefined) updateData.gstin = data.gstin;
    if (data.taxMode !== undefined) {
      updateData.taxMode =
        data.taxMode === null
          ? null
          : normalizeTaxMode(data.taxMode, TaxMode.GST);
    }
    if (data.nonGstBillingMode !== undefined) {
      updateData.nonGstBillingMode = normalizeNonGstBillingMode(
        data.nonGstBillingMode,
        NonGstBillingMode.CUSTOMER_OPTIONAL,
      );
    }
    if (data.upiId !== undefined) updateData.upiId = data.upiId;
    if (data.upiPayeeName !== undefined) {
      updateData.upiPayeeName = data.upiPayeeName;
    }
    if (data.upiQrEnabled !== undefined) {
      updateData.upiQrEnabled =
        data.upiQrEnabled === null ? null : Boolean(data.upiQrEnabled);
    }
    if (data.bankAccountName !== undefined) {
      updateData.bankAccountName = data.bankAccountName;
    }
    if (data.bankAccountNumber !== undefined) {
      updateData.bankAccountNumber = data.bankAccountNumber;
    }
    if (data.bankIFSC !== undefined) updateData.bankIFSC = data.bankIFSC;
    if (data.bankName !== undefined) updateData.bankName = data.bankName;
    if (data.bankBranch !== undefined) updateData.bankBranch = data.bankBranch;

    if (data.isMain === true) {
      await db.branch.updateMany({
        where: { tenantId, isMain: true, id: { not: branchId } },
        data: { isMain: false },
      });
      updateData.isMain = true;
    }

    if (data.isMain === false && branch.isMain) {
      const hasOtherMain = await db.branch.findFirst({
        where: { tenantId, id: { not: branchId }, isMain: true },
        select: { id: true },
      });
      if (!hasOtherMain) {
        throw new BadRequestException(
          'At least one main branch is required for invoicing',
        );
      }
      updateData.isMain = false;
    }

    return db.branch.update({
      where: { id: branchId },
      data: updateData,
    });
  }

  async ensureMainBranch(
    tenantId: string,
    options?: {
      tx?: Prisma.TransactionClient;
      skipLimitCheck?: boolean;
      fallbackAddress?: string;
    },
  ) {
    const db = this.getDbClient(options?.tx);
    const tenant = await this.ensureTenantExists(tenantId, options?.tx);

    const existingMain = await db.branch.findFirst({
      where: { tenantId, isMain: true },
    });
    if (existingMain) {
      return existingMain;
    }

    const anyBranch = await db.branch.findFirst({
      where: { tenantId },
      orderBy: { createdAt: 'asc' },
    });
    if (anyBranch) {
      return db.branch.update({
        where: { id: anyBranch.id },
        data: { isMain: true },
      });
    }

    const fallbackAddressParts = [tenant.street, tenant.city, tenant.state]
      .map((part) => part?.trim())
      .filter((part): part is string => Boolean(part));
    const branchAddress =
      options?.fallbackAddress ||
      tenant.address?.trim() ||
      fallbackAddressParts.join(', ') ||
      undefined;

    return this.createBranch(
      tenantId,
      {
        name: 'Main Branch',
        code: 'MAIN',
        isMain: true,
        address: branchAddress,
      },
      { tx: options?.tx, skipLimitCheck: options?.skipLimitCheck },
    );
  }

  async listUsers(tenantId: string) {
    await this.ensureTenantExists(tenantId);
    const users = await this.prisma.user.findMany({
      where: {
        tenantId,
        role: {
          in: [UserRole.TENANT_ADMIN, UserRole.TENANT_USER],
        },
      },
      include: {
        branch: {
          select: {
            id: true,
            name: true,
            code: true,
            isMain: true,
          },
        },
      },
      orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
    });

    return users.map((user) => this.sanitizeUser(user));
  }

  async createTenantUser(
    tenantId: string,
    data: CreateTenantUserDto,
    options?: {
      tx?: Prisma.TransactionClient;
      skipLimitCheck?: boolean;
      actorRole?: UserRole | string;
      actorUserId?: string;
      allowAdminCreation?: boolean;
    },
  ) {
    const db = this.getDbClient(options?.tx);
    await this.ensureTenantExists(tenantId, options?.tx);

    const role = (data.role || UserRole.TENANT_USER) as UserRole;
    if (role !== UserRole.TENANT_ADMIN && role !== UserRole.TENANT_USER) {
      throw new BadRequestException('Only tenant admin/user roles are allowed');
    }

    if (role === UserRole.TENANT_ADMIN && !options?.allowAdminCreation) {
      if (options?.actorRole === UserRole.TENANT_ADMIN) {
        throw new ForbiddenException(
          'Tenant admin cannot create another tenant admin',
        );
      }
      if (
        options?.actorRole !== UserRole.SUPER_ADMIN &&
        options?.actorRole !== UserRole.SALES_EXECUTIVE
      ) {
        throw new ForbiddenException(
          'Only super admin or sales executive can create additional tenant admin accounts',
        );
      }
    }

    if (!options?.skipLimitCheck) {
      await this.subscriptionsService.assertLimitAvailable(
        tenantId,
        'user',
        1,
        options?.tx,
      );
    }

    const email = this.normalizeEmail(data.email);
    if (!email) {
      throw new BadRequestException('Email is required');
    }

    const existingEmail = await db.user.findUnique({ where: { email } });
    if (existingEmail) {
      throw new BadRequestException(`Email '${email}' is already registered`);
    }

    const normalizedPhone = this.normalizePhone(data.phone);
    if (normalizedPhone) {
      const existingPhone = await db.user.findUnique({
        where: { phone: normalizedPhone },
      });
      if (existingPhone) {
        throw new BadRequestException(
          `Phone number '${normalizedPhone}' is already registered`,
        );
      }
    }

    let branch = await this.resolveBranchFromInput(
      tenantId,
      { branchId: data.branchId, branchCode: data.branchCode },
      options?.tx,
    );
    if (!branch && role === UserRole.TENANT_USER) {
      branch = await this.ensureMainBranch(tenantId, {
        tx: options?.tx,
        skipLimitCheck: true,
      });
    }

    const password = String(data.password || '').trim();
    if (!password) {
      throw new BadRequestException('Password is required');
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const created = await db.user.create({
      data: {
        email,
        phone: normalizedPhone || null,
        passwordHash,
        role,
        tenantId,
        branchId: branch?.id || null,
        createdById: options?.actorUserId || null,
      },
      include: {
        branch: {
          select: {
            id: true,
            name: true,
            code: true,
            isMain: true,
          },
        },
      },
    });

    return this.sanitizeUser(created);
  }

  async updateTenantUser(
    tenantId: string,
    userId: string,
    data: UpdateTenantUserDto,
    options?: {
      tx?: Prisma.TransactionClient;
      actorRole?: UserRole | string;
      actorUserId?: string;
    },
  ) {
    const db = this.getDbClient(options?.tx);
    await this.ensureTenantExists(tenantId, options?.tx);

    const target = await db.user.findFirst({
      where: {
        id: userId,
        tenantId,
        role: {
          in: [UserRole.TENANT_ADMIN, UserRole.TENANT_USER],
        },
      },
    });
    if (!target) {
      throw new NotFoundException('Tenant user not found');
    }

    if (
      options?.actorRole === UserRole.TENANT_ADMIN &&
      target.role === UserRole.TENANT_ADMIN &&
      options?.actorUserId !== target.id
    ) {
      throw new ForbiddenException(
        'Tenant admin cannot modify another tenant admin account',
      );
    }

    const updateData: Prisma.UserUncheckedUpdateInput = {};

    if (data.email !== undefined) {
      const nextEmail = this.normalizeEmail(data.email);
      if (!nextEmail) {
        throw new BadRequestException('Email cannot be empty');
      }
      if (nextEmail !== target.email) {
        const existingEmail = await db.user.findUnique({
          where: { email: nextEmail },
        });
        if (existingEmail) {
          throw new BadRequestException(
            `Email '${nextEmail}' is already registered`,
          );
        }
      }
      updateData.email = nextEmail;
    }

    if (data.phone !== undefined) {
      const nextPhone = this.normalizePhone(data.phone);
      if (nextPhone && nextPhone !== target.phone) {
        const existingPhone = await db.user.findUnique({
          where: { phone: nextPhone },
        });
        if (existingPhone) {
          throw new BadRequestException(
            `Phone number '${nextPhone}' is already registered`,
          );
        }
      }
      updateData.phone = nextPhone || null;
    }

    let nextRole = target.role;
    if (data.role !== undefined) {
      const role = data.role as UserRole;
      if (role !== UserRole.TENANT_ADMIN && role !== UserRole.TENANT_USER) {
        throw new BadRequestException(
          'Only tenant admin/user roles are allowed',
        );
      }

      if (
        options?.actorRole === UserRole.TENANT_ADMIN &&
        role === UserRole.TENANT_ADMIN &&
        target.role !== UserRole.TENANT_ADMIN
      ) {
        throw new ForbiddenException(
          'Tenant admin cannot promote a user to tenant admin',
        );
      }

      if (target.role === UserRole.TENANT_ADMIN && role === UserRole.TENANT_USER) {
        const remainingAdmins = await db.user.count({
          where: {
            tenantId,
            role: UserRole.TENANT_ADMIN,
            id: { not: target.id },
          },
        });
        if (remainingAdmins === 0) {
          throw new BadRequestException(
            'At least one tenant admin account must remain',
          );
        }
      }

      updateData.role = role;
      nextRole = role;
    }

    if (data.password !== undefined) {
      const password = String(data.password || '').trim();
      if (!password) {
        throw new BadRequestException('Password cannot be empty');
      }
      updateData.passwordHash = await bcrypt.hash(password, 10);
    }

    if (data.isVerified !== undefined) {
      updateData.isVerified = Boolean(data.isVerified);
    }

    let resolvedBranchId = target.branchId || null;
    if (data.branchId !== undefined || data.branchCode !== undefined) {
      const branch = await this.resolveBranchFromInput(
        tenantId,
        { branchId: data.branchId, branchCode: data.branchCode },
        options?.tx,
      );
      resolvedBranchId = branch?.id || null;
      updateData.branchId = resolvedBranchId;
    }

    if (nextRole === UserRole.TENANT_USER && !resolvedBranchId) {
      const mainBranch = await this.ensureMainBranch(tenantId, {
        tx: options?.tx,
        skipLimitCheck: true,
      });
      updateData.branchId = mainBranch.id;
    }

    const updated = await db.user.update({
      where: { id: userId },
      data: updateData,
      include: {
        branch: {
          select: {
            id: true,
            name: true,
            code: true,
            isMain: true,
          },
        },
      },
    });

    return this.sanitizeUser(updated);
  }

  async resolveBranchForBilling(
    tenantId: string,
    actorUserId: string,
    requestedBranchId?: string,
    options?: {
      tx?: Prisma.TransactionClient;
      fallbackAddress?: string;
    },
  ) {
    const db = this.getDbClient(options?.tx);
    await this.ensureTenantExists(tenantId, options?.tx);

    const actor = await db.user.findUnique({
      where: { id: actorUserId },
      select: {
        id: true,
        role: true,
        tenantId: true,
        branchId: true,
      },
    });

    if (!actor || actor.tenantId !== tenantId) {
      throw new ForbiddenException(
        'You are not allowed to perform billing for this tenant',
      );
    }

    const mainBranch = await this.ensureMainBranch(tenantId, {
      tx: options?.tx,
      skipLimitCheck: true,
      fallbackAddress: options?.fallbackAddress,
    });

    let requestedBranch: { id: string } | null = null;
    if (requestedBranchId) {
      requestedBranch = await db.branch.findFirst({
        where: { id: requestedBranchId, tenantId },
        select: { id: true },
      });
      if (!requestedBranch) {
        throw new BadRequestException('Selected branch does not belong to tenant');
      }
    }

    // Tenant users are pinned to one branch.
    if (actor.role === UserRole.TENANT_USER) {
      const lockedBranchId = actor.branchId || mainBranch.id;
      if (requestedBranchId && requestedBranchId !== lockedBranchId) {
        throw new ForbiddenException(
          'Tenant users can bill only from their assigned branch',
        );
      }
      return lockedBranchId;
    }

    if (requestedBranch) {
      return requestedBranch.id;
    }

    if (actor.branchId) {
      const ownBranch = await db.branch.findFirst({
        where: { id: actor.branchId, tenantId },
      });
      if (ownBranch) {
        return ownBranch.id;
      }
    }

    return mainBranch.id;
  }

  async getMessagingConfig(tenantId: string) {
    await this.ensureTenantExists(tenantId);
    const config = await this.prisma.tenantMessagingConfig.findUnique({
      where: { tenantId },
      select: {
        tenantId: true,
        emailEnabled: true,
        emailMode: true,
        emailFromName: true,
        emailFromAddress: true,
        emailReplyTo: true,
        emailSubjectPrefix: true,
        emailWebhookUrl: true,
        emailApiKeyEnc: true,
        whatsappEnabled: true,
        whatsappMode: true,
        whatsappBusinessPhone: true,
        whatsappPhoneNumberId: true,
        whatsappWebhookUrl: true,
        whatsappDefaultCountryCode: true,
        whatsappTokenEnc: true,
        updatedById: true,
        updatedAt: true,
      },
    });

    const sanitized = this.sanitizeMessagingConfig(config);
    return {
      ...sanitized,
      tenantId,
    };
  }

  async updateMessagingConfig(
    tenantId: string,
    data: UpdateTenantMessagingConfigDto,
    updatedById?: string,
  ) {
    await this.ensureTenantExists(tenantId);

    const updateData: Prisma.TenantMessagingConfigUncheckedUpdateInput = {
      updatedById: updatedById || null,
    };

    if (data.emailEnabled !== undefined) {
      updateData.emailEnabled = Boolean(data.emailEnabled);
    }
    if (data.emailMode !== undefined) {
      updateData.emailMode = data.emailMode as TenantEmailMode;
    }
    if (data.emailFromName !== undefined) {
      updateData.emailFromName = data.emailFromName || null;
    }
    if (data.emailFromAddress !== undefined) {
      updateData.emailFromAddress = data.emailFromAddress || null;
    }
    if (data.emailReplyTo !== undefined) {
      updateData.emailReplyTo = data.emailReplyTo || null;
    }
    if (data.emailSubjectPrefix !== undefined) {
      updateData.emailSubjectPrefix = data.emailSubjectPrefix || null;
    }
    if (data.emailWebhookUrl !== undefined) {
      updateData.emailWebhookUrl = data.emailWebhookUrl || null;
    }
    if (data.emailApiKey !== undefined) {
      updateData.emailApiKeyEnc = this.encryptSecret(data.emailApiKey) || null;
    }
    if (data.clearEmailApiKey === true) {
      updateData.emailApiKeyEnc = null;
    }

    if (data.whatsappEnabled !== undefined) {
      updateData.whatsappEnabled = Boolean(data.whatsappEnabled);
    }
    if (data.whatsappMode !== undefined) {
      updateData.whatsappMode = data.whatsappMode as TenantWhatsappMode;
    }
    if (data.whatsappBusinessPhone !== undefined) {
      updateData.whatsappBusinessPhone = data.whatsappBusinessPhone || null;
    }
    if (data.whatsappPhoneNumberId !== undefined) {
      updateData.whatsappPhoneNumberId = data.whatsappPhoneNumberId || null;
    }
    if (data.whatsappWebhookUrl !== undefined) {
      updateData.whatsappWebhookUrl = data.whatsappWebhookUrl || null;
    }
    if (data.whatsappDefaultCountryCode !== undefined) {
      updateData.whatsappDefaultCountryCode =
        data.whatsappDefaultCountryCode || '91';
    }
    if (data.whatsappToken !== undefined) {
      updateData.whatsappTokenEnc = this.encryptSecret(data.whatsappToken) || null;
    }
    if (data.clearWhatsappToken === true) {
      updateData.whatsappTokenEnc = null;
    }

    const createData: Prisma.TenantMessagingConfigUncheckedCreateInput = {
      tenantId,
      updatedById: updatedById || null,
    };
    Object.assign(createData, updateData);

    await this.prisma.tenantMessagingConfig.upsert({
      where: { tenantId },
      create: createData,
      update: updateData,
    });

    return this.getMessagingConfig(tenantId);
  }

  async getMessagingDeliveryConfig(tenantId: string) {
    await this.ensureTenantExists(tenantId);
    const config = await this.prisma.tenantMessagingConfig.findUnique({
      where: { tenantId },
      select: {
        tenantId: true,
        emailEnabled: true,
        emailMode: true,
        emailFromName: true,
        emailFromAddress: true,
        emailReplyTo: true,
        emailSubjectPrefix: true,
        emailWebhookUrl: true,
        emailApiKeyEnc: true,
        whatsappEnabled: true,
        whatsappMode: true,
        whatsappBusinessPhone: true,
        whatsappPhoneNumberId: true,
        whatsappWebhookUrl: true,
        whatsappDefaultCountryCode: true,
        whatsappTokenEnc: true,
      },
    });

    if (!config) return null;

    return {
      tenantId: config.tenantId,
      emailEnabled: config.emailEnabled,
      emailMode: config.emailMode,
      emailFromName: config.emailFromName || null,
      emailFromAddress: config.emailFromAddress || null,
      emailReplyTo: config.emailReplyTo || null,
      emailSubjectPrefix: config.emailSubjectPrefix || null,
      emailWebhookUrl: config.emailWebhookUrl || null,
      emailApiKey: this.decryptSecret(config.emailApiKeyEnc),
      whatsappEnabled: config.whatsappEnabled,
      whatsappMode: config.whatsappMode,
      whatsappBusinessPhone: config.whatsappBusinessPhone || null,
      whatsappPhoneNumberId: config.whatsappPhoneNumberId || null,
      whatsappWebhookUrl: config.whatsappWebhookUrl || null,
      whatsappDefaultCountryCode: config.whatsappDefaultCountryCode || '91',
      whatsappToken: this.decryptSecret(config.whatsappTokenEnc),
    };
  }
}
