import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import { TaskPriority, TaskStatus } from '@prisma/client';

const toInt = ({ value }: { value: unknown }) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.trunc(parsed) : value;
};

const normalizeOptionalText = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const normalized = value.trim();
  return normalized.length ? normalized : undefined;
};

const resolveProjectId = ({
  value,
  obj,
}: {
  value: unknown;
  obj: Record<string, unknown>;
}) => {
  const resolved =
    typeof value === 'string' && value.trim().length ? value : obj.project_id;
  return typeof resolved === 'string' ? resolved.trim() : resolved;
};

const resolveAssigneeId = ({
  value,
  obj,
}: {
  value: unknown;
  obj: Record<string, unknown>;
}) => {
  const resolved =
    typeof value === 'string' && value.trim().length ? value : obj.assignee_id;
  return typeof resolved === 'string' ? resolved.trim() : resolved;
};

export class ListTasksDto {
  @IsOptional()
  @Transform(toInt)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Transform(toInt)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @IsOptional()
  @IsUUID()
  @Transform(resolveProjectId)
  projectId?: string;

  @IsOptional()
  @IsUUID()
  @Transform(resolveProjectId)
  project_id?: string;

  @IsOptional()
  @IsUUID()
  @Transform(resolveAssigneeId)
  assigneeId?: string;

  @IsOptional()
  @IsUUID()
  @Transform(resolveAssigneeId)
  assignee_id?: string;

  @IsOptional()
  @IsEnum(TaskStatus)
  status?: TaskStatus;

  @IsOptional()
  @IsEnum(TaskPriority)
  priority?: TaskPriority;

  @IsOptional()
  @Transform(normalizeOptionalText)
  @IsString()
  search?: string;
}
