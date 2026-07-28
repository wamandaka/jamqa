import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';

@Injectable()
export class SanitizerInterceptor implements NestInterceptor {
  private sensitiveKeys = ['authorization', 'cookie', 'set-cookie', 'password', 'token', 'access_token', 'secret', 'apikey', 'api_key'];

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    if (request.body && typeof request.body === 'object') {
      this.sanitizeObject(request.body);
    }
    return next.handle();
  }

  public sanitizeObject(obj: any): void {
    if (!obj || typeof obj !== 'object') return;

    for (const key of Object.keys(obj)) {
      if (this.sensitiveKeys.some((k) => key.toLowerCase().includes(k))) {
        obj[key] = '[REDACTED_SENSITIVE_DATA]';
      } else if (typeof obj[key] === 'object') {
        this.sanitizeObject(obj[key]);
      }
    }
  }
}
