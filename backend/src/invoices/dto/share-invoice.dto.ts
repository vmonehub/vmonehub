import { Transform } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

const normalizeEmail = ({ value }: { value: unknown }) => {
  if (value === undefined || value === null) return undefined;
  const str = String(value).trim().toLowerCase();
  return str || undefined;
};

const normalizePhone = ({ value }: { value: unknown }) => {
  if (value === undefined || value === null) return undefined;
  const digits = String(value).replace(/\D/g, '');
  return digits || undefined;
};

const normalizeMessage = ({ value }: { value: unknown }) => {
  if (value === undefined || value === null) return undefined;
  const str = String(value).trim();
  return str || undefined;
};

const normalizeChannels = ({ value }: { value: unknown }) => {
  if (!Array.isArray(value)) return undefined;
  const channels = value
    .map((entry) =>
      String(entry || '')
        .trim()
        .toUpperCase(),
    )
    .filter(Boolean);
  return Array.from(new Set(channels));
};

export class ShareInvoiceDto {
  @IsOptional()
  @Transform(normalizeChannels)
  @IsArray()
  @ArrayNotEmpty()
  @IsIn(['EMAIL', 'WHATSAPP'], { each: true })
  channels?: Array<'EMAIL' | 'WHATSAPP'>;

  @IsOptional()
  @Transform(normalizeEmail)
  @IsEmail()
  customerEmail?: string;

  @IsOptional()
  @Transform(normalizePhone)
  @IsString()
  @MaxLength(20)
  customerPhone?: string;

  @IsOptional()
  @Transform(normalizeMessage)
  @IsString()
  @MaxLength(500)
  message?: string;
}
