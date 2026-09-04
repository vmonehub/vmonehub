import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { TaskPriority, TaskStatus } from '@prisma/client';

const normalizeOptionalText = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const normalized = value.trim();
  return normalized.length ? normalized : undefined;
};

const resolveAssigneeId = ({
  value,
  obj,
}: {
  value: unknown;
  obj: Record<string, unknown>;
}) => {
  if (value === null) return null;
  const resolved =
    typeof value === 'string' && value.trim().length ? value : obj.assignee_id;
  if (resolved === null) return null;
  return typeof resolved === 'string' ? resolved.trim() : resolved;
};

const resolveDueDate = ({
  value,
  obj,
}: {
  value: unknown;
  obj: Record<string, unknown>;
}) => {
  if (value === null) return null;
  const resolved =
    typeof value === 'string' && value.trim().length ? value : obj.due_date;
  if (resolved === null) return null;
  return typeof resolved === 'string' ? resolved.trim() : resolved;
};

export class UpdateTaskDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  @Transform(normalizeOptionalText)
  title?: string;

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
  @Transform(resolveAssigneeId)
  @IsUUID()
  assigneeId?: string | null;

  @IsOptional()
  @Transform(resolveDueDate)
  @IsISO8601()
  dueDate?: string | null;
}
