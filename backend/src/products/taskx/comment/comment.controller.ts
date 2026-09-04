import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../../core/auth/jwt-auth.guard';
import { CommentService } from './comment.service';
import { CreateTaskCommentDto } from './dto/create-task-comment.dto';
import { ListTaskCommentsDto } from './dto/list-task-comments.dto';

@Controller('tasks/:taskId/comments')
@UseGuards(JwtAuthGuard)
export class CommentController {
  constructor(private readonly commentService: CommentService) {}

  @Post()
  create(
    @Req() req: any,
    @Param('taskId') taskId: string,
    @Body() dto: CreateTaskCommentDto,
  ) {
    return this.commentService.createComment(req.user, taskId, dto);
  }

  @Get()
  list(
    @Req() req: any,
    @Param('taskId') taskId: string,
    @Query() query: ListTaskCommentsDto,
  ) {
    return this.commentService.listComments(req.user, taskId, query);
  }
}
