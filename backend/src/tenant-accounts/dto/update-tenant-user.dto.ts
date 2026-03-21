import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';
import { UserRole } from '@prisma/client';

const normalizeEmail = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

const normalizePhone = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const cleaned = value.replace(/[^\d]/g, '');
  if (cleaned.length === 12 && cleaned.startsWith('91')) {
    return cleaned.slice(2);
  }
  return cleaned;
};

const normalizeText = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const normalizeBranchCode = ({ value }: { value: unknown }) =>
  typeof value === 'string'
    ? value
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 12)
    : value;

export class UpdateTenantUserDto {
  @IsOptional()
  @IsEmail()
  @Transform(normalizeEmail)
  email?: string;

  @IsOptional()
  @IsString()
  @Transform(normalizePhone)
  phone?: string;

  @IsOptional()
  @IsIn([UserRole.TENANT_ADMIN, UserRole.TENANT_USER, UserRole.TENANT_CA])
  role?: 'TENANT_ADMIN' | 'TENANT_USER' | 'TENANT_CA';

  @IsOptional()
  @IsString()
  @Transform(normalizeText)
  branchId?: string;

  @IsOptional()
  @IsString()
  @Transform(normalizeBranchCode)
  branchCode?: string;

  @IsOptional()
  @IsString()
  @MinLength(6)
  password?: string;

  @IsOptional()
  @IsBoolean()
  isVerified?: boolean;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
