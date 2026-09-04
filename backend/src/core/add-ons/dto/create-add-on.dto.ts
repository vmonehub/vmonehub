import {
  IsString,
  IsNumber,
  IsOptional,
  IsBoolean,
  IsArray,
  IsEnum,
} from 'class-validator';

export enum AddOnCategory {
  FEATURE = 'FEATURE',
  COUNT = 'COUNT',
}

export class CreateAddOnDto {
  @IsString()
  name: string;

  @IsString()
  type: string; // AddOnType enum values

  @IsString()
  description: string;

  @IsNumber()
  @IsOptional()
  monthlyPrice?: number;

  @IsNumber()
  @IsOptional()
  yearlyPrice?: number;

  @IsEnum(AddOnCategory)
  @IsOptional()
  category?: AddOnCategory;

  @IsString()
  @IsOptional()
  featureKey?: string;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  availablePlans?: string[];

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;

  @IsNumber()
  @IsOptional()
  price?: number; // Legacy support
}
