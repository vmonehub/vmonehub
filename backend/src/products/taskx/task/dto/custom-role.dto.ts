import { IsString, IsArray, IsOptional, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateCustomRoleDto {
  @ApiProperty({ example: 'QA Engineer' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'Quality Assurance team member' })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({ example: ['task.read', 'task.update'] })
  @IsArray()
  @IsString({ each: true })
  permissions: string[];
}

export class UpdateCustomRoleDto {
  @ApiProperty({ example: 'Senior QA Engineer' })
  @IsString()
  @IsOptional()
  name?: string;

  @ApiProperty({ example: 'Senior Quality Assurance team member' })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({ example: ['task.read', 'task.update', 'task.delete'] })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  permissions?: string[];
}
