import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateReportDto } from './dto/create-report.dto';
import { QueryReportDto } from './dto/query-report.dto';
import { StorageService } from '../storage/storage.service';
import { SanitizerInterceptor } from '../common/sanitizer.interceptor';

@Injectable()
export class ReportsService {
  private sanitizer = new SanitizerInterceptor();

  constructor(
    private prisma: PrismaService,
    private storageService: StorageService,
  ) {}

  async create(userId: string, dto: CreateReportDto) {
    // Sanitize network logs and console logs before persisting
    if (dto.networkLogs && Array.isArray(dto.networkLogs)) {
      dto.networkLogs.forEach((log) => this.sanitizer.sanitizeObject(log));
    }

    const report = await this.prisma.report.create({
      data: {
        workspaceId: dto.workspaceId,
        authorId: userId,
        title: dto.title,
        description: dto.description,
        priority: dto.priority || 'MEDIUM',
        environment: dto.environment
          ? {
              create: {
                pageUrl: dto.environment.pageUrl || '',
                browserName: dto.environment.browserName || '',
                browserVersion: dto.environment.browserVersion || '',
                osName: dto.environment.osName || '',
                osVersion: dto.environment.osVersion || '',
                viewport: dto.environment.viewport || '',
                screenResolution: dto.environment.screenResolution || '',
                timezone: dto.environment.timezone || '',
                userLanguage: dto.environment.userLanguage || '',
                extensionVersion: dto.environment.extensionVersion || '1.0.0',
              },
            }
          : undefined,
        domSnapshot: dto.domSnapshot
          ? {
              create: {
                pageTitle: dto.domSnapshot.pageTitle || '',
                htmlTree: dto.domSnapshot.htmlTree || '',
                selectedElementSelector: dto.domSnapshot.selectedElementSelector,
              },
            }
          : undefined,
        video: dto.video
          ? {
              create: {
                s3Key: dto.video.s3Key,
                url: dto.video.url,
                durationMs: dto.video.durationMs || 0,
                fileSizeBytes: BigInt(dto.video.fileSizeBytes || 0),
                mimeType: dto.video.mimeType || 'video/webm',
              },
            }
          : undefined,
        screenshot: dto.screenshot
          ? {
              create: {
                s3Key: dto.screenshot.s3Key,
                url: dto.screenshot.url,
                width: dto.screenshot.width || 1920,
                height: dto.screenshot.height || 1080,
              },
            }
          : undefined,
        consoleLogs: dto.consoleLogs
          ? {
              create: dto.consoleLogs.map((log) => ({
                level: log.level || 'LOG',
                message: typeof log.message === 'object' ? log.message : { text: String(log.message) },
                stackTrace: log.stackTrace || null,
                timestamp: new Date(log.timestamp || Date.now()),
              })),
            }
          : undefined,
        networkLogs: dto.networkLogs
          ? {
              create: dto.networkLogs.map((net) => ({
                method: net.method || 'GET',
                url: net.url || '',
                statusCode: net.statusCode || 200,
                durationMs: net.durationMs || 0,
                requestHeaders: net.requestHeaders || {},
                responseHeaders: net.responseHeaders || {},
                requestBody: net.requestBody || null,
                responseBody: net.responseBody || null,
                error: net.error || null,
                timestamp: new Date(net.timestamp || Date.now()),
              })),
            }
          : undefined,
      },
      include: {
        author: { select: { id: true, email: true, fullName: true, avatarUrl: true } },
        video: true,
        screenshot: true,
        environment: true,
      },
    });

    return report;
  }

  async findAll(query: QueryReportDto) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 20;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (query.status) where.status = query.status;
    if (query.priority) where.priority = query.priority;
    if (query.assigneeId) where.assigneeId = query.assigneeId;

    if (query.search) {
      where.OR = [
        { title: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.report.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          author: { select: { id: true, email: true, fullName: true } },
          assignee: { select: { id: true, email: true, fullName: true } },
          video: true,
          screenshot: true,
          environment: true,
        },
      }),
      this.prisma.report.count({ where }),
    ]);

    return {
      items,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string) {
    const report = await this.prisma.report.findUnique({
      where: { id },
      include: {
        author: { select: { id: true, email: true, fullName: true, avatarUrl: true } },
        assignee: { select: { id: true, email: true, fullName: true, avatarUrl: true } },
        video: true,
        screenshot: true,
        environment: true,
        domSnapshot: true,
        consoleLogs: { orderBy: { timestamp: 'asc' } },
        networkLogs: { orderBy: { timestamp: 'asc' } },
        comments: {
          include: { author: { select: { id: true, email: true, fullName: true } } },
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!report) {
      throw new NotFoundException(`Report with ID ${id} not found`);
    }

    return report;
  }

  async update(id: string, updateData: { status?: any; priority?: any; assigneeId?: string }) {
    return this.prisma.report.update({
      where: { id },
      data: updateData,
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    return this.prisma.report.delete({
      where: { id },
    });
  }

  async getPresignedUploadUrl(key: string, contentType: string) {
    return this.storageService.getPresignedUploadUrl(key, contentType);
  }
}
