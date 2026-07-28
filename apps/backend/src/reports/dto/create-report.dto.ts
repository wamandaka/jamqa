import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, IsEnum, IsArray, IsObject } from 'class-validator';
import { ReportPriority, ReportStatus } from '@jamdev/shared';

export class CreateReportDto {
  @ApiProperty({ example: 'workspace-uuid-123' })
  @IsString()
  @IsNotEmpty()
  workspaceId: string;

  @ApiProperty({ example: 'Button crash on checkout modal' })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiPropertyOptional({ example: 'Steps to reproduce: click checkout button' })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional({ enum: ReportPriority, default: ReportPriority.MEDIUM })
  @IsEnum(ReportPriority)
  @IsOptional()
  priority?: ReportPriority;

  @ApiPropertyOptional()
  @IsObject()
  @IsOptional()
  environment?: any;

  @ApiPropertyOptional()
  @IsObject()
  @IsOptional()
  domSnapshot?: any;

  @ApiPropertyOptional()
  @IsObject()
  @IsOptional()
  video?: any;

  @ApiPropertyOptional()
  @IsObject()
  @IsOptional()
  screenshot?: any;

  @ApiPropertyOptional()
  @IsArray()
  @IsOptional()
  consoleLogs?: any[];

  @ApiPropertyOptional()
  @IsArray()
  @IsOptional()
  networkLogs?: any[];
}
