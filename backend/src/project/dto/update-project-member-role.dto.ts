import { IsEnum } from 'class-validator';
import { TaskAccessRole } from '@prisma/client';

export class UpdateProjectMemberRoleDto {
  @IsEnum(TaskAccessRole)
  role: TaskAccessRole;
}
