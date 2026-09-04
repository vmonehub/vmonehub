import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../../core/auth/jwt-auth.guard';
import { AddProjectMemberDto } from './dto/add-project-member.dto';
import { CreateProjectDto } from './dto/create-project.dto';
import { ListProjectMembersDto } from './dto/list-project-members.dto';
import { ListProjectsDto } from './dto/list-projects.dto';
import { UpdateProjectMemberRoleDto } from './dto/update-project-member-role.dto';
import { UpdateProjectSettingsDto } from './dto/update-project-settings.dto';
import { ProjectService } from './project.service';

@Controller('projects')
@UseGuards(JwtAuthGuard)
export class ProjectController {
  constructor(private readonly projectService: ProjectService) {}

  @Post()
  create(@Req() req: any, @Body() dto: CreateProjectDto) {
    return this.projectService.createProject(req.user, dto);
  }

  @Get()
  list(@Req() req: any, @Query() query: ListProjectsDto) {
    return this.projectService.listProjects(req.user, query);
  }

  @Get(':projectId/members')
  listMembers(
    @Req() req: any,
    @Param('projectId') projectId: string,
    @Query() query: ListProjectMembersDto,
  ) {
    return this.projectService.listMembers(req.user, projectId, query);
  }

  @Post(':projectId/members')
  addMember(
    @Req() req: any,
    @Param('projectId') projectId: string,
    @Body() dto: AddProjectMemberDto,
  ) {
    return this.projectService.addMember(req.user, projectId, dto);
  }

  @Patch(':projectId/members/:userId')
  updateMemberRole(
    @Req() req: any,
    @Param('projectId') projectId: string,
    @Param('userId') userId: string,
    @Body() dto: UpdateProjectMemberRoleDto,
  ) {
    return this.projectService.updateMemberRole(
      req.user,
      projectId,
      userId,
      dto,
    );
  }

  @Delete(':projectId/members/:userId')
  removeMember(
    @Req() req: any,
    @Param('projectId') projectId: string,
    @Param('userId') userId: string,
  ) {
    return this.projectService.removeMember(req.user, projectId, userId);
  }

  @Patch(':projectId/settings')
  updateSettings(
    @Req() req: any,
    @Param('projectId') projectId: string,
    @Body() dto: UpdateProjectSettingsDto,
  ) {
    return this.projectService.updateSettings(req.user, projectId, dto);
  }
}
