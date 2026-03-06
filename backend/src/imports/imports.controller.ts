import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Request,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ImportEntityType } from '@prisma/client';
import { diskStorage } from 'multer';
import * as fs from 'fs';
import * as path from 'path';
import { randomUUID } from 'crypto';
import { ImportsService } from './imports.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { PrismaService } from '../prisma/prisma.service';

const IMPORT_UPLOAD_DIR = path.join(process.cwd(), 'uploads', 'imports');
const ALLOWED_IMPORT_EXTENSIONS = new Set(['.csv', '.xlsx', '.xls', '.xml']);

const importUploadConfig = {
  storage: diskStorage({
    destination: (_req, _file, callback) => {
      fs.mkdirSync(IMPORT_UPLOAD_DIR, { recursive: true });
      callback(null, IMPORT_UPLOAD_DIR);
    },
    filename: (_req, file, callback) => {
      const extension = path.extname(file.originalname || '').toLowerCase();
      callback(null, `${Date.now()}-${randomUUID()}${extension}`);
    },
  }),
  fileFilter: (_req, file, callback) => {
    const extension = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_IMPORT_EXTENSIONS.has(extension)) {
      return callback(
        new BadRequestException(
          'Only CSV, XLSX, XLS, or XML files are supported for imports.',
        ) as unknown as Error,
        false,
      );
    }
    callback(null, true);
  },
  limits: {
    fileSize: 50 * 1024 * 1024,
  },
};

@Controller('imports')
@UseGuards(JwtAuthGuard)
export class ImportsController {
  constructor(
    private readonly importsService: ImportsService,
    private readonly subscriptionsService: SubscriptionsService,
    private readonly prisma: PrismaService,
  ) {}

  private extractTenantId(req: any) {
    const tenantId = String(req?.user?.tenantId || '').trim();
    if (!tenantId) {
      throw new ForbiddenException('Tenant context is required for imports.');
    }
    return tenantId;
  }

  private extractUserId(req: any) {
    const userId = String(req?.user?.id || req?.user?.userId || '').trim();
    return userId || undefined;
  }

  private parseEntityType(entityTypeRaw: string): ImportEntityType {
    const normalized = String(entityTypeRaw || '')
      .trim()
      .toUpperCase();

    if (['INVENTORY', 'ITEM', 'ITEMS', 'PRODUCT', 'PRODUCTS'].includes(normalized)) {
      return ImportEntityType.INVENTORY;
    }
    if (['CUSTOMERS', 'CUSTOMER', 'CONTACTS', 'CLIENTS'].includes(normalized)) {
      return ImportEntityType.CUSTOMERS;
    }
    if (['SUPPLIERS', 'SUPPLIER', 'VENDORS', 'VENDOR'].includes(normalized)) {
      return ImportEntityType.SUPPLIERS;
    }

    throw new BadRequestException(
      "Unsupported import entity. Use 'inventory', 'customers', or 'suppliers'.",
    );
  }

  private featureKeyForEntity(entityType: ImportEntityType) {
    return entityType === ImportEntityType.INVENTORY
      ? 'inventory_bulk_import'
      : 'contacts_bulk_import';
  }

  private async ensureFeatureAccess(tenantId: string, entityType: ImportEntityType) {
    const featureKey = this.featureKeyForEntity(entityType);
    const allowed = await this.subscriptionsService.checkFeatureAccess(
      tenantId,
      featureKey,
    );

    if (!allowed) {
      throw new ForbiddenException({
        message: `Feature '${featureKey}' is not enabled for this tenant.`,
        featureKey,
      });
    }
  }

  private async findImportLogOrThrow(importId: string, tenantId: string) {
    const log = await this.prisma.importLog.findFirst({
      where: {
        id: importId,
        tenantId,
      },
      select: {
        id: true,
        entityType: true,
      },
    });

    if (!log) {
      throw new NotFoundException('Import log not found');
    }

    return log;
  }

  @Get('template/:entityType')
  async downloadTemplate(
    @Param('entityType') entityTypeRaw: string,
    @Request() req: any,
  ) {
    const tenantId = this.extractTenantId(req);
    const entityType = this.parseEntityType(entityTypeRaw);
    await this.ensureFeatureAccess(tenantId, entityType);

    const template = this.importsService.getTemplate(entityType);
    return template;
  }

  @Get()
  async listImportLogs(
    @Query('entityType') entityTypeRaw: string,
    @Query('status') status?: string,
    @Query('page', new ParseIntPipe({ optional: true })) page?: number,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
    @Request() req?: any,
  ) {
    if (!entityTypeRaw) {
      throw new BadRequestException(
        "Query param 'entityType' is required (inventory/customers/suppliers).",
      );
    }

    const tenantId = this.extractTenantId(req);
    const entityType = this.parseEntityType(entityTypeRaw);
    await this.ensureFeatureAccess(tenantId, entityType);

    return this.importsService.listImportLogs(tenantId, {
      entityType,
      status,
      page,
      limit,
    });
  }

  @Post(':entityType/analyze')
  @UseInterceptors(FileInterceptor('file', importUploadConfig))
  async analyzeImport(
    @Param('entityType') entityTypeRaw: string,
    @UploadedFile() file: Express.Multer.File,
    @Body('sheetName') sheetName: string,
    @Request() req: any,
  ) {
    const tenantId = this.extractTenantId(req);
    const userId = this.extractUserId(req);
    const entityType = this.parseEntityType(entityTypeRaw);
    await this.ensureFeatureAccess(tenantId, entityType);

    return this.importsService.analyzeImport({
      entityTypeRaw: entityType,
      file,
      tenantId,
      userId,
      requestedSheetName: sheetName,
    });
  }

  @Post(':importId/start')
  async startImport(
    @Param('importId') importId: string,
    @Body()
    body: {
      mappingOverrides?: Record<string, any>;
      options?: Record<string, any>;
    },
    @Request() req: any,
  ) {
    const tenantId = this.extractTenantId(req);
    const userId = this.extractUserId(req);
    const log = await this.findImportLogOrThrow(importId, tenantId);
    await this.ensureFeatureAccess(tenantId, log.entityType);

    return this.importsService.startImport({
      importId,
      tenantId,
      userId,
      mappingOverrides: body?.mappingOverrides,
      options: body?.options,
    });
  }

  @Get(':importId')
  async getImportLog(@Param('importId') importId: string, @Request() req: any) {
    const tenantId = this.extractTenantId(req);
    const log = await this.findImportLogOrThrow(importId, tenantId);
    await this.ensureFeatureAccess(tenantId, log.entityType);

    return this.importsService.getImportLog(importId, tenantId);
  }

  @Get(':importId/errors')
  async getImportErrors(
    @Param('importId') importId: string,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
    @Request() req?: any,
  ) {
    const tenantId = this.extractTenantId(req);
    const log = await this.findImportLogOrThrow(importId, tenantId);
    await this.ensureFeatureAccess(tenantId, log.entityType);

    return this.importsService.listImportErrors(importId, tenantId, limit);
  }

  @Post(':importId/rollback')
  async rollbackImport(@Param('importId') importId: string, @Request() req: any) {
    const tenantId = this.extractTenantId(req);
    const userId = this.extractUserId(req);
    const log = await this.findImportLogOrThrow(importId, tenantId);
    await this.ensureFeatureAccess(tenantId, log.entityType);

    return this.importsService.rollbackImport({
      importId,
      tenantId,
      rollbackById: userId,
    });
  }
}
