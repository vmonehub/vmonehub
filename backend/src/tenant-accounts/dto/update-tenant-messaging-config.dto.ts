import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

const normalizeString = ({ value }: { value: unknown }) => {
  if (value === undefined || value === null) return undefined;
  const str = String(value).trim();
  return str === '' ? undefined : str;
};

const normalizeEmail = ({ value }: { value: unknown }) => {
  if (value === undefined || value === null) return undefined;
  const str = String(value).trim().toLowerCase();
  return str === '' ? undefined : str;
};

const normalizeUpper = ({ value }: { value: unknown }) => {
  if (value === undefined || value === null) return undefined;
  const str = String(value).trim().toUpperCase();
  return str === '' ? undefined : str;
};

const normalizeDigits = ({ value }: { value: unknown }) => {
  if (value === undefined || value === null) return undefined;
  const digits = String(value).replace(/\D/g, '');
  return digits === '' ? undefined : digits;
};

export class UpdateTenantMessagingConfigDto {
  @IsOptional()
  @IsBoolean()
  emailEnabled?: boolean;

  @IsOptional()
  @Transform(normalizeUpper)
  @IsIn(['NONE', 'RESEND', 'WEBHOOK'])
  emailMode?: 'NONE' | 'RESEND' | 'WEBHOOK';

  @IsOptional()
  @Transform(normalizeString)
  @IsString()
  @MaxLength(100)
  emailFromName?: string;

  @IsOptional()
  @Transform(normalizeEmail)
  @IsEmail()
  emailFromAddress?: string;

  @IsOptional()
  @Transform(normalizeEmail)
  @IsEmail()
  emailReplyTo?: string;

  @IsOptional()
  @Transform(normalizeString)
  @IsString()
  @MaxLength(100)
  emailSubjectPrefix?: string;

  @IsOptional()
  @Transform(normalizeString)
  @IsString()
  @MaxLength(500)
  emailWebhookUrl?: string;

  @IsOptional()
  @Transform(normalizeString)
  @IsString()
  @MinLength(10)
  @MaxLength(500)
  emailApiKey?: string;

  @IsOptional()
  @IsBoolean()
  clearEmailApiKey?: boolean;

  @IsOptional()
  @IsBoolean()
  whatsappEnabled?: boolean;

  @IsOptional()
  @Transform(normalizeUpper)
  @IsIn(['NONE', 'META', 'WEBHOOK'])
  whatsappMode?: 'NONE' | 'META' | 'WEBHOOK';

  @IsOptional()
  @Transform(normalizeDigits)
  @IsString()
  @MaxLength(20)
  whatsappBusinessPhone?: string;

  @IsOptional()
  @Transform(normalizeString)
  @IsString()
  @MaxLength(120)
  whatsappPhoneNumberId?: string;

  @IsOptional()
  @Transform(normalizeString)
  @IsString()
  @MaxLength(500)
  whatsappWebhookUrl?: string;

  @IsOptional()
  @Transform(normalizeDigits)
  @IsString()
  @MaxLength(6)
  whatsappDefaultCountryCode?: string;

  @IsOptional()
  @Transform(normalizeString)
  @IsString()
  @MinLength(10)
  @MaxLength(500)
  whatsappToken?: string;

  @IsOptional()
  @IsBoolean()
  clearWhatsappToken?: boolean;
}
