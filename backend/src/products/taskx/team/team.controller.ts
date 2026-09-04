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
import { AddTeamMemberDto } from './dto/add-team-member.dto';
import { CreateTeamDto } from './dto/create-team.dto';
import { ListTeamMembersDto } from './dto/list-team-members.dto';
import { ListTeamsDto } from './dto/list-teams.dto';
import { UpdateTeamMemberRoleDto } from './dto/update-team-member-role.dto';
import { TeamService } from './team.service';

@Controller('teams')
@UseGuards(JwtAuthGuard)
export class TeamController {
  constructor(private readonly teamService: TeamService) {}

  @Post()
  create(@Req() req: any, @Body() dto: CreateTeamDto) {
    return this.teamService.createTeam(req.user, dto);
  }

  @Get()
  list(@Req() req: any, @Query() query: ListTeamsDto) {
    return this.teamService.listTeams(req.user, query);
  }

  @Get(':teamId/members')
  listMembers(
    @Req() req: any,
    @Param('teamId') teamId: string,
    @Query() query: ListTeamMembersDto,
  ) {
    return this.teamService.listMembers(req.user, teamId, query);
  }

  @Post(':teamId/members')
  addMember(
    @Req() req: any,
    @Param('teamId') teamId: string,
    @Body() dto: AddTeamMemberDto,
  ) {
    return this.teamService.addMember(req.user, teamId, dto);
  }

  @Patch(':teamId/members/:userId')
  updateMemberRole(
    @Req() req: any,
    @Param('teamId') teamId: string,
    @Param('userId') userId: string,
    @Body() dto: UpdateTeamMemberRoleDto,
  ) {
    return this.teamService.updateMemberRole(req.user, teamId, userId, dto);
  }

  @Delete(':teamId/members/:userId')
  removeMember(
    @Req() req: any,
    @Param('teamId') teamId: string,
    @Param('userId') userId: string,
  ) {
    return this.teamService.removeMember(req.user, teamId, userId);
  }
}
