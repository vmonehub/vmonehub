import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { TaskPriority, TaskStatus } from '@prisma/client';

const normalizeText = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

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

const resolveDueDate = ({
  value,
  obj,
}: {
  value: unknown;
  obj: Record<string, unknown>;
}) => {
  const resolved =
    typeof value === 'string' && value.trim().length ? value : obj.due_date;
  return typeof resolved === 'string' ? resolved.trim() : resolved;
};

export class CreateTaskDto {
  @IsUUID()
  @Transform(resolveProjectId)
  projectId: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  @Transform(normalizeText)
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  @Transform(normalizeOptionalText)
  description?: string;

  @IsOptional()
  @IsEnum(TaskStatus)
  status?: TaskStatus;

  @IsOptional()
  @IsEnum(TaskPriority)
  priority?: TaskPriority;

  @IsOptional()
  @IsUUID()
  @Transform(resolveAssigneeId)
  assigneeId?: string;

  @IsOptional()
  @IsISO8601()
  @Transform(resolveDueDate)
  dueDate?: string;
}
