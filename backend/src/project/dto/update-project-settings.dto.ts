import { Transform } from 'class-transformer';
import { IsObject, IsOptional, IsString, MaxLength } from 'class-validator';

const normalizeOptionalText = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const normalized = value.trim();
  return normalized.length ? normalized : undefined;
};

export class UpdateProjectSettingsDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  @Transform(normalizeOptionalText)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  @Transform(normalizeOptionalText)
  description?: string;

  @IsOptional()
  @IsObject()
  settings?: Record<string, unknown>;
}
