import { Transform } from 'class-transformer';
import {
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

const normalizeText = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const normalizeOptionalText = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const normalized = value.trim();
  return normalized.length ? normalized : undefined;
};

export class CreateProjectDto {
  @IsUUID()
  teamId: string;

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

  @IsOptional()
  @IsObject()
  settings?: Record<string, unknown>;
}
