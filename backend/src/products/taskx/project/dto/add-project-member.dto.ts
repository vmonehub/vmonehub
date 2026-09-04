import { IsEnum, IsUUID } from 'class-validator';
import { TaskAccessRole } from '@prisma/client';

export class AddProjectMemberDto {
  @IsUUID()
  userId: string;

  @IsEnum(TaskAccessRole)
  role: TaskAccessRole;
}
