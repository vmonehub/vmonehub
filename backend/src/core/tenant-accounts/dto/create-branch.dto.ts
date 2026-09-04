import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsNotEmpty,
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
  return normalized ? normalized : undefined;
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

const normalizeUpi = ({ value }: { value: unknown }) =>
  typeof value === 'string'
    ? value.trim().replace(/\s+/g, '').toLowerCase()
    : value;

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

  @IsOptional()
  @IsIn(['GST', 'NON_GST'])
  taxMode?: 'GST' | 'NON_GST';

  @IsOptional()
  @IsIn(['CUSTOMER_OPTIONAL', 'CUSTOMER_DISABLED'])
  nonGstBillingMode?: 'CUSTOMER_OPTIONAL' | 'CUSTOMER_DISABLED';

  @IsOptional()
  @IsString()
  @Transform(normalizeUpi)
  @Matches(/^[^\s@]+@[^\s@]+$/, {
    message: 'UPI ID must be in valid format (example@upi)',
  })
  upiId?: string;

  @IsOptional()
  @IsString()
  @Transform(normalizeOptionalText)
  upiPayeeName?: string;

  @IsOptional()
  @Transform(normalizeNullableBoolean)
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsBoolean()
  upiQrEnabled?: boolean | null;

  @IsOptional()
  @IsString()
  @Transform(normalizeOptionalText)
  bankAccountName?: string;

  @IsOptional()
  @IsString()
  @Transform(normalizeOptionalText)
  bankAccountNumber?: string;

  @IsOptional()
  @IsString()
  @Transform(normalizeIfsc)
  bankIFSC?: string;

  @IsOptional()
  @IsString()
  @Transform(normalizeOptionalText)
  bankName?: string;

  @IsOptional()
  @IsString()
  @Transform(normalizeOptionalText)
  bankBranch?: string;
}
