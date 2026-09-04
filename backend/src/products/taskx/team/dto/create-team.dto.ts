import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

const normalizeText = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const normalizeOptionalText = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const normalized = value.trim();
  return normalized.length ? normalized : undefined;
};

export class CreateTeamDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  @Transform(normalizeText)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  @Transform(normalizeOptionalText)
  description?: string;
}
