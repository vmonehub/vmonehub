import {
  IsString,
  IsEnum,
  IsBoolean,
  IsOptional,
  IsInt,
  Min,
  IsISO8601,
  IsArray,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  AlertSeverityEnum,
  AlertDisplayTypeEnum,
} from './create-system-alert.dto';

export class UpdateSystemAlertDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  message?: string;

  @IsOptional()
  @IsEnum(AlertSeverityEnum)
  severity?: AlertSeverityEnum;

  @IsOptional()
  @IsEnum(AlertDisplayTypeEnum)
  displayType?: AlertDisplayTypeEnum;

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
