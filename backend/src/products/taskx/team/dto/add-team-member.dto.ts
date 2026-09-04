import { IsEnum, IsUUID } from 'class-validator';
import { TaskAccessRole } from '@prisma/client';

export class AddTeamMemberDto {
  @IsUUID()
  userId: string;

  @IsEnum(TaskAccessRole)
  role: TaskAccessRole;
}
