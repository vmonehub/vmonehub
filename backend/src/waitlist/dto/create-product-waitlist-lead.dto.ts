import {
  IsEmail,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateProductWaitlistLeadDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name: string;

  @IsEmail()
  @MaxLength(255)
  email: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  company?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  productKey: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  productName: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  sourceApp?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  sourcePath?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  referrer?: string;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
