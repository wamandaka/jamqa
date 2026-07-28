import { Controller, Post, Get, Patch, Delete, Body, Param, Query, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ReportsService } from './reports.service';
import { CreateReportDto } from './dto/create-report.dto';
import { QueryReportDto } from './dto/query-report.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@ApiTags('Reports')
@Controller('reports')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class ReportsController {
  constructor(private reportsService: ReportsService) {}

  @Post()
  @ApiOperation({ summary: 'Bundle and create a new QA bug report' })
  async create(@Request() req: any, @Body() dto: CreateReportDto) {
    return this.reportsService.create(req.user.id, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List reports with search, filter, and pagination' })
  async findAll(@Query() query: QueryReportDto) {
    return this.reportsService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Fetch report details with video, screenshot, logs & environment' })
  async findOne(@Param('id') id: string) {
    return this.reportsService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update report status, priority, or assignee' })
  async update(@Param('id') id: string, @Body() body: { status?: any; priority?: any; assigneeId?: string }) {
    return this.reportsService.update(id, body);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete report by ID' })
  async remove(@Param('id') id: string) {
    return this.reportsService.remove(id);
  }

  @Post('presigned-url')
  @ApiOperation({ summary: 'Generate presigned S3 upload URL for video recording or screenshot' })
  async getPresignedUrl(@Body() body: { key: string; contentType: string }) {
    return this.reportsService.getPresignedUploadUrl(body.key, body.contentType);
  }
}
