import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsInt,
  IsIn,
  IsNotEmpty,
  Min,
  IsOptional,
  IsString,
  Matches,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { UserRole } from '@prisma/client';

const INDIAN_PHONE_REGEX = /^(?:\+91)?[6-9]\d{9}$/;

const normalizeText = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const normalizeEmail = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

const normalizePhone = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const cleaned = value.replace(/[^\d+]/g, '');
  if (cleaned.startsWith('+91'))
    return `+91${cleaned.slice(3).replace(/\D/g, '')}`;
  return cleaned.replace(/\D/g, '');
};

const normalizeBranchCode = ({ value }: { value: unknown }) =>
  typeof value === 'string'
    ? value
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 12)
    : value;

export class RegisterTenantBranchDto {
  @IsString()
  @IsNotEmpty()
  @Transform(normalizeText)
  name: string;

  @IsOptional()
  @IsString()
  @Transform(normalizeBranchCode)
  code?: string;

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

export class RegisterTenantUserDto {
  @IsEmail()
  @IsNotEmpty()
  @Transform(normalizeEmail)
  email: string;

  @IsString()
  @MinLength(6)
  password: string;

  @IsOptional()
  @IsString()
  @Transform(normalizePhone)
  phone?: string;

  @IsOptional()
  @IsIn([UserRole.TENANT_ADMIN, UserRole.TENANT_USER])
  role?: 'TENANT_ADMIN' | 'TENANT_USER';

  @IsOptional()
  @IsString()
  @Transform(normalizeText)
  branchId?: string;

  @IsOptional()
  @IsString()
  @Transform(normalizeBranchCode)
  branchCode?: string;
}

export class RegisterTenantDto {
  @IsOptional()
  @IsString()
  salesId?: string | null;

  @IsOptional()
  @IsString()
  createdById?: string | null;

  @IsString()
  @IsNotEmpty()
  @Transform(normalizeText)
  name: string;

  @IsString()
  @IsNotEmpty()
  @Transform(normalizeText)
  @Matches(/^(?!.*@)[A-Za-z][A-Za-z .'-]{1,99}$/, {
    message:
      'Contact person must be a valid name and cannot be an email address',
  })
  contactPerson: string;

  @IsString()
  @IsNotEmpty()
  @Transform(normalizeText)
  businessType: string;

  @IsString()
  @IsNotEmpty()
  @Transform(normalizePhone)
  @Matches(INDIAN_PHONE_REGEX, {
    message:
      'Phone number must be a valid Indian mobile number (10 digits, optionally prefixed with +91)',
  })
  phone: string;

  @IsEmail()
  @IsNotEmpty()
  @Transform(normalizeEmail)
  email: string;

  @IsOptional()
  @IsString()
  password?: string;

  @IsOptional()
  @IsString()
  planId?: string | null;

  @IsOptional()
  @IsString()
  @Transform(normalizeText)
  productCode?: string;

  @IsOptional()
  @IsString()
  paymentRequestId?: string;

  @IsOptional()
  @IsString()
  quotationNumber?: string;

  @IsOptional()
  @IsBoolean()
  isTrial?: boolean;

  @IsOptional()
  @IsIn(['RURAL', 'SEMI_URBAN', 'URBAN'])
  region?: 'RURAL' | 'SEMI_URBAN' | 'URBAN';

  @IsOptional()
  @IsArray()
  addOnIds?: string[];

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  termYears?: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RegisterTenantBranchDto)
  initialBranches?: RegisterTenantBranchDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RegisterTenantUserDto)
  initialUsers?: RegisterTenantUserDto[];

  @IsOptional()
  @IsString()
  @Transform(normalizeText)
  street?: string;

  @IsOptional()
  @IsString()
  @Transform(normalizeText)
  city?: string;

  @IsString()
  @IsNotEmpty()
  @Transform(normalizeText)
  locality: string;

  @IsOptional()
  @IsString()
  @Transform(normalizeText)
  state?: string;

  @IsOptional()
  @IsString()
  @Transform(normalizeText)
  stateCode?: string;

  @IsOptional()
  @IsString()
  @Transform(normalizeText)
  pincode?: string;

  @IsOptional()
  @IsString()
  @Transform(normalizeText)
  gstin?: string;
}
