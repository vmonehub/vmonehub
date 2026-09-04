import {
  Body,
  Controller,
  Headers,
  Post,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { CreateProductWaitlistLeadDto } from './dto/create-product-waitlist-lead.dto';
import { WaitlistService } from './waitlist.service';

@Controller('public/waitlist')
export class WaitlistController {
  constructor(
    private readonly waitlistService: WaitlistService,
    private readonly configService: ConfigService,
  ) {}

  @Post()
  async capture(
    @Body() dto: CreateProductWaitlistLeadDto,
    @Req() req: Request,
    @Headers('x-waitlist-key') waitlistKey?: string,
  ) {
    const configuredKey = (
      this.configService.get<string>('WAITLIST_API_KEY') || ''
    ).trim();
    if (configuredKey.length > 0 && waitlistKey !== configuredKey) {
      throw new UnauthorizedException('Invalid waitlist key.');
    }

    const lead = await this.waitlistService.captureLead(dto, {
      ipAddress: this.resolveIpAddress(req),
      userAgent: this.resolveHeaderValue(req.headers['user-agent']),
    });

    return {
      ok: true,
      leadId: lead.id,
      created: lead.created,
      message: `Thanks. You are registered for ${dto.productName.trim()}.`,
    };
  }

  private resolveIpAddress(req: Request): string | null {
    const headerValue = req.headers['x-forwarded-for'];
    if (typeof headerValue === 'string' && headerValue.trim().length > 0) {
      return headerValue.split(',')[0].trim();
    }

    if (Array.isArray(headerValue) && headerValue.length > 0) {
      return headerValue[0].trim();
    }

    return req.ip || null;
  }

  private resolveHeaderValue(
    value: string | string[] | undefined,
  ): string | null {
    if (typeof value === 'string' && value.trim().length > 0) {
      return value.trim();
    }

    if (Array.isArray(value) && value.length > 0) {
      const first = value[0]?.trim();
      return first ? first : null;
    }

    return null;
  }
}
