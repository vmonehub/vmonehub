import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';

const toInt = ({ value }: { value: unknown }) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.trunc(parsed) : value;
};

const normalizeOptionalText = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const normalized = value.trim();
  return normalized.length ? normalized : undefined;
};

const resolveTeamId = ({
  value,
  obj,
}: {
  value: unknown;
  obj: Record<string, unknown>;
}) => {
  const resolved =
    typeof value === 'string' && value.trim().length ? value : obj.team_id;
  return typeof resolved === 'string' ? resolved.trim() : resolved;
};

export class ListProjectsDto {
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
  @Transform(normalizeOptionalText)
  @IsString()
  search?: string;

  @IsOptional()
  @Transform(resolveTeamId)
  @IsUUID()
  teamId?: string;
}
