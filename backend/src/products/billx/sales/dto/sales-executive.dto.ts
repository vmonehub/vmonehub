import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MinLength,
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

export class CreateSalesExecutiveDto {
  @IsString()
  @IsNotEmpty()
  @Transform(normalizeText)
  name: string;

  @IsEmail()
  @IsNotEmpty()
  @Transform(normalizeEmail)
  email: string;

  @IsString()
  @IsNotEmpty()
  @Transform(normalizePhone)
  @Matches(INDIAN_PHONE_REGEX, {
    message:
      'Phone number must be a valid Indian mobile number (10 digits, optionally prefixed with +91)',
  })
  phone: string;

  @IsString()
  @MinLength(6)
  password: string;

  @IsOptional()
  @IsString()
  @Transform(normalizeText)
  street?: string;

  @IsOptional()
  @IsString()
  @Transform(normalizeText)
  location?: string;

  @IsOptional()
  @IsString()
  @Transform(normalizeText)
  locality?: string;

  @IsOptional()
  @IsString()
  @Transform(normalizeText)
  state?: string;

  @IsOptional()
  @IsString()
  @Transform(normalizeText)
  pincode?: string;

  @IsOptional()
  @IsString()
  profileImage?: string;

  @IsOptional()
  @IsString()
  profileImageAssetId?: string;
}

export class UpdateSalesExecutiveProfileDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @Transform(normalizeText)
  name?: string;

  @IsOptional()
  @IsEmail()
  @Transform(normalizeEmail)
  email?: string;

  @IsOptional()
  @IsString()
  @Transform(normalizePhone)
  @Matches(INDIAN_PHONE_REGEX, {
    message:
      'Phone number must be a valid Indian mobile number (10 digits, optionally prefixed with +91)',
  })
  phone?: string;
}
