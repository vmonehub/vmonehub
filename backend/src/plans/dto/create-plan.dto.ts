import {
  IsString,
  IsNumber,
  IsOptional,
  IsBoolean,
  IsArray,
  ValidateNested,
  IsObject,
} from 'class-validator';
import { Type } from 'class-transformer';

export class PlanPricingDto {
  @IsString()
  region: string; // RURAL, SEMI_URBAN, URBAN

  @IsNumber()
  price: number;

  @IsString()
  @IsOptional()
  interval?: string; // MONTHLY, YEARLY
}

export class CreatePlanDto {
  @IsString()
  name: string;

  @IsString()
  description: string;

  @IsNumber()
  @IsOptional()
  monthlyPrice?: number;

  @IsNumber()
  @IsOptional()
  yearlyPrice?: number;

  @IsNumber()
  @IsOptional()
  userLimit?: number;

  @IsNumber()
  @IsOptional()
  branchLimit?: number;

  @IsNumber()
  @IsOptional()
  invoiceLimit?: number;

  @IsNumber()
  @IsOptional()
  trialDays?: number;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;

  @IsObject()
  @IsOptional()
  config?: Record<string, any>;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  features?: string[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PlanPricingDto)
  @IsOptional()
  pricing?: PlanPricingDto[];
}
