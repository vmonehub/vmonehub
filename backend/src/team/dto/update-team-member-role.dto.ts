import { IsEnum } from 'class-validator';
import { TaskAccessRole } from '@prisma/client';

export class UpdateTeamMemberRoleDto {
  @IsEnum(TaskAccessRole)
  role: TaskAccessRole;
}
