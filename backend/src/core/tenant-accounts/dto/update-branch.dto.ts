import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  ValidateIf,
} from 'class-validator';

const normalizeText = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const normalizeOptionalText = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const normalized = value.trim();
  return normalized ? normalized : null;
};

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

const normalizeIfsc = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

const normalizeUpi = ({ value }: { value: unknown }) => {
  if (value === null || value === undefined) return value;
  if (typeof value !== 'string') return value;
  const normalized = value.trim().replace(/\s+/g, '').toLowerCase();
  return normalized || null;
};

const normalizeTaxMode = ({ value }: { value: unknown }) => {
  if (value === null || value === undefined) return value;
  const normalized = String(value).trim().toUpperCase();
  if (!normalized || normalized === 'INHERIT' || normalized === 'DEFAULT') {
    return null;
  }
  return normalized;
};

const normalizeNullableBoolean = ({ value }: { value: unknown }) => {
  if (value === null || value === undefined) return value;
  if (typeof value === 'boolean') return value;
  const normalized = String(value).trim().toLowerCase();
  if (!normalized || normalized === 'null' || normalized === 'inherit') {
    return null;
  }
  if (['true', '1', 'yes', 'enabled'].includes(normalized)) return true;
  if (['false', '0', 'no', 'disabled'].includes(normalized)) return false;
  return value;
};

export class UpdateBranchDto {
  @IsOptional()
  @IsString()
  @Transform(normalizeText)
  name?: string;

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

  @IsOptional()
  @Transform(normalizeTaxMode)
  @IsIn(['GST', 'NON_GST', null])
  taxMode?: 'GST' | 'NON_GST' | null;

  @IsOptional()
  @IsIn(['CUSTOMER_OPTIONAL', 'CUSTOMER_DISABLED'])
  nonGstBillingMode?: 'CUSTOMER_OPTIONAL' | 'CUSTOMER_DISABLED';

  @IsOptional()
  @Transform(normalizeUpi)
  @ValidateIf(
    (_, value) => value !== null && value !== undefined && value !== '',
  )
  @Matches(/^[^\s@]+@[^\s@]+$/, {
    message: 'UPI ID must be in valid format (example@upi)',
  })
  upiId?: string | null;

  @IsOptional()
  @Transform(normalizeOptionalText)
  @IsString()
  upiPayeeName?: string | null;

  @IsOptional()
  @Transform(normalizeNullableBoolean)
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsBoolean()
  upiQrEnabled?: boolean | null;

  @IsOptional()
  @Transform(normalizeOptionalText)
  @IsString()
  bankAccountName?: string | null;

  @IsOptional()
  @Transform(normalizeOptionalText)
  @IsString()
  bankAccountNumber?: string | null;

  @IsOptional()
  @Transform(normalizeIfsc)
  @IsString()
  bankIFSC?: string | null;

  @IsOptional()
  @Transform(normalizeOptionalText)
  @IsString()
  bankName?: string | null;

  @IsOptional()
  @Transform(normalizeOptionalText)
  @IsString()
  bankBranch?: string | null;
}
