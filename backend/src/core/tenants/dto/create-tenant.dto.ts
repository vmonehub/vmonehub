import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
} from 'class-validator';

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

export class CreateTenantDto {
  @IsString()
  @IsNotEmpty()
  @Transform(normalizeText)
  name: string;

  @IsString()
  @IsNotEmpty()
  @Transform(normalizeText)
  businessType: string;

  @IsOptional()
  @IsString()
  @Transform(normalizeText)
  address?: string;

  @IsOptional()
  @IsString()
  @Transform(normalizePhone)
  @Matches(INDIAN_PHONE_REGEX, {
    message:
      'Phone number must be a valid Indian mobile number (10 digits, optionally prefixed with +91)',
  })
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
  @IsString()
  @Transform(normalizeText)
  pincode?: string;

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
  city?: string;

  @IsOptional()
  @IsIn(['TRIAL', 'SUBSCRIPTION'])
  onboardingChoice?: 'TRIAL' | 'SUBSCRIPTION';

  @IsOptional()
  @IsString()
  planId?: string;

  @IsOptional()
  @IsIn(['TENANT', 'ADMIN', 'SALES'])
  onboardedBy?: 'TENANT' | 'ADMIN' | 'SALES';

  @IsOptional()
  @IsString()
  onboardedById?: string;
}
