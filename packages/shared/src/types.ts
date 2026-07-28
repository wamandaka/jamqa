import { ReportStatus, ReportPriority, ConsoleLogLevel, UserRole } from './enums';

export interface User {
  id: string;
  email: string;
  fullName: string;
  avatarUrl?: string;
  role: UserRole;
  createdAt: string;
}

export interface Team {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
}

export interface Workspace {
  id: string;
  teamId: string;
  name: string;
  slug: string;
}

export interface EnvironmentInfo {
  pageUrl: string;
  browserName: string;
  browserVersion: string;
  osName: string;
  osVersion: string;
  viewport: string;
  screenResolution: string;
  timezone: string;
  userLanguage: string;
  timestamp: string;
  extensionVersion: string;
}

export interface ConsoleLogEntry {
  id?: string;
  level: ConsoleLogLevel;
  message: Record<string, any> | string;
  stackTrace?: string;
  timestamp: string;
}

export interface NetworkLogEntry {
  id?: string;
  method: string;
  url: string;
  statusCode?: number;
  durationMs: number;
  requestHeaders?: Record<string, string>;
  responseHeaders?: Record<string, string>;
  requestBody?: any;
  responseBody?: any;
  error?: string;
  timestamp: string;
}

export interface DomSnapshotInfo {
  pageTitle: string;
  htmlTree: string;
  selectedElementSelector?: string;
}

export interface VideoInfo {
  id: string;
  s3Key: string;
  url: string;
  durationMs: number;
  fileSizeBytes: number;
  mimeType: string;
}

export interface ScreenshotInfo {
  id: string;
  s3Key: string;
  url: string;
  width: number;
  height: number;
}

export interface Report {
  id: string;
  workspaceId: string;
  authorId: string;
  assigneeId?: string;
  title: string;
  description?: string;
  status: ReportStatus;
  priority: ReportPriority;
  environment?: EnvironmentInfo;
  domSnapshot?: DomSnapshotInfo;
  video?: VideoInfo;
  screenshot?: ScreenshotInfo;
  consoleLogs?: ConsoleLogEntry[];
  networkLogs?: NetworkLogEntry[];
  author?: Partial<User>;
  assignee?: Partial<User>;
  createdAt: string;
  updatedAt: string;
}

/**
 * Extensible interface for AI-generated summaries and root cause analysis
 */
export interface AISummary {
  reportId: string;
  summary: string;
  suspectedRootCause?: string;
  reproductionSteps: string[];
  suggestedFixTags?: string[];
}
