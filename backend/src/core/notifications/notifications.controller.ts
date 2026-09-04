import {
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { NotificationsService } from './notifications.service';

@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get('unread-count')
  async unreadCount(@Req() req: any) {
    return this.notificationsService.getUnreadCountForUser(
      req.user?.id,
      req.user?.role,
    );
  }

  @Get()
  async list(
    @Req() req: any,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
    @Query('includeRead') includeRead?: string,
  ) {
    return this.notificationsService.listForUser(req.user?.id, req.user?.role, {
      limit: limit ? Number(limit) : undefined,
      offset: offset ? Number(offset) : undefined,
      includeRead: includeRead === 'true' || includeRead === '1',
    });
  }

  @Post('read-all')
  async markAllRead(@Req() req: any) {
    return this.notificationsService.markAllAsReadForUser(
      req.user?.id,
      req.user?.role,
    );
  }

  @Post(':id/read')
  async markRead(@Param('id') id: string, @Req() req: any) {
    return this.notificationsService.markAsReadForUser(
      id,
      req.user?.id,
      req.user?.role,
    );
  }
}
