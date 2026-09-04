import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProductWaitlistLeadDto } from './dto/create-product-waitlist-lead.dto';

type WaitlistContext = {
  ipAddress: string | null;
  userAgent: string | null;
};

@Injectable()
export class WaitlistService {
  constructor(private readonly prisma: PrismaService) {}

  async captureLead(
    dto: CreateProductWaitlistLeadDto,
    context: WaitlistContext,
  ) {
    const email = dto.email.trim().toLowerCase();
    const productKey = dto.productKey.trim();
    const now = new Date();

    const existing = await this.prisma.productWaitlistLead.findUnique({
      where: {
        email_productKey: {
          email,
          productKey,
        },
      },
      select: {
        id: true,
      },
    });

    const createPayload: Prisma.ProductWaitlistLeadCreateInput = {
      id: randomUUID(),
      email,
      productKey,
      productName: dto.productName.trim(),
      name: dto.name.trim(),
      company: this.optionalText(dto.company),
      sourceApp: this.optionalText(dto.sourceApp) ?? 'vmonehub-root',
      sourcePath: this.optionalText(dto.sourcePath),
      referrer: this.optionalText(dto.referrer),
      latestUserAgent: context.userAgent,
      latestIpAddress: context.ipAddress,
      metadata: this.optionalMetadata(dto.metadata),
      requestCount: 1,
      firstSubmittedAt: now,
      lastSubmittedAt: now,
    };

    if (!existing) {
      const lead = await this.prisma.productWaitlistLead.create({
        data: createPayload,
      });

      return {
        id: lead.id,
        created: true,
      };
    }

    const lead = await this.prisma.productWaitlistLead.update({
      where: { id: existing.id },
      data: {
        productName: dto.productName.trim(),
        name: dto.name.trim(),
        company: this.optionalText(dto.company),
        sourceApp: this.optionalText(dto.sourceApp) ?? 'vmonehub-root',
        sourcePath: this.optionalText(dto.sourcePath),
        referrer: this.optionalText(dto.referrer),
        latestUserAgent: context.userAgent,
        latestIpAddress: context.ipAddress,
        metadata: this.optionalMetadata(dto.metadata),
        lastSubmittedAt: now,
        requestCount: {
          increment: 1,
        },
      },
    });

    return {
      id: lead.id,
      created: false,
    };
  }

  private optionalText(value?: string | null): string | null {
    const trimmed = (value || '').trim();
    return trimmed.length > 0 ? trimmed : null;
  }

  private optionalMetadata(
    value?: Record<string, unknown>,
  ): Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput | undefined {
    if (!value || Object.keys(value).length === 0) {
      return undefined;
    }

    return value as Prisma.InputJsonValue;
  }
}
