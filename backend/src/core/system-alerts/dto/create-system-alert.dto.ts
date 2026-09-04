import {
  IsString,
  IsNotEmpty,
  IsEnum,
  IsBoolean,
  IsOptional,
  IsInt,
  Min,
  IsISO8601,
  IsArray,
} from 'class-validator';
import { Type } from 'class-transformer';

export enum AlertSeverityEnum {
  info = 'info',
  warning = 'warning',
  critical = 'critical',
}

export enum AlertDisplayTypeEnum {
  banner = 'banner',
  popup = 'popup',
  both = 'both',
}

export class CreateSystemAlertDto {
  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @IsNotEmpty()
  message: string;

  @IsEnum(AlertSeverityEnum)
  severity: AlertSeverityEnum;

  @IsEnum(AlertDisplayTypeEnum)
  displayType: AlertDisplayTypeEnum;

  @IsOptional()
  @IsBoolean()
  forceLogout?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  countdownMinutes?: number;

  @IsOptional()
  @IsISO8601()
  startTime?: string;

  @IsOptional()
  @IsISO8601()
  endTime?: string;

  @IsOptional()
  @IsString()
  targetProduct?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  targetTenants?: string[];
}
