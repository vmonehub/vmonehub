import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
} from 'class-validator';

const normalizeText = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const normalizeCode = ({ value }: { value: unknown }) =>
  typeof value === 'string'
    ? value
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 12)
    : value;

const normalizePhone = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  return value.replace(/[^\d+]/g, '');
};

const normalizeEmail = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class CreateBranchDto {
  @IsString()
  @IsNotEmpty()
  @Transform(normalizeText)
  name: string;

  @IsOptional()
  @IsString()
  @Transform(normalizeCode)
  @Matches(/^[A-Z0-9]+$/, {
    message: 'Branch code can contain only uppercase letters and digits',
  })
  code?: string;

  @IsOptional()
  @IsBoolean()
  isMain?: boolean;

  @IsOptional()
  @IsString()
  @Transform(normalizeText)
  address?: string;

  @IsOptional()
  @IsString()
  @Transform(normalizePhone)
  phone?: string;

  @IsOptional()
  @IsEmail()
  @Transform(normalizeEmail)
  email?: string;

  @IsOptional()
  @IsString()
  @Transform(normalizeText)
  gstin?: string;
}
