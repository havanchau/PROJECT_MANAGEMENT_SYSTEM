import {
  CallHandler,
  ExecutionContext,
  Injectable,
  LoggerService,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, tap } from 'rxjs';

type RequestWithSafeBody = {
  method: string;
  originalUrl?: string;
  url: string;
  headers: Record<string, unknown>;
  body?: Record<string, unknown>;
};

const SENSITIVE_KEYS = new Set([
  'password',
  'confirmPassword',
  'currentPassword',
  'newPassword',
  'accessToken',
  'refreshToken',
  'token',
  'authorization',
]);

const sanitizeObject = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeObject(item));
  }

  if (!value || typeof value !== 'object') {
    return value;
  }

  return Object.entries(value as Record<string, unknown>).reduce<Record<string, unknown>>(
    (accumulator, [key, entry]) => {
      accumulator[key] = SENSITIVE_KEYS.has(key) ? '[REDACTED]' : sanitizeObject(entry);
      return accumulator;
    },
    {},
  );
};

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  constructor(private readonly logger: LoggerService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<RequestWithSafeBody>();
    const response = context.switchToHttp().getResponse<{ statusCode: number }>();
    const startedAt = Date.now();
    const correlationId = String(request.headers['x-correlation-id'] ?? '');

    this.logger.log({
      correlationId,
      method: request.method,
      path: request.originalUrl ?? request.url,
      requestBody: sanitizeObject(request.body),
    });

    return next.handle().pipe(
      tap({
        next: () => {
          this.logger.log({
            correlationId,
            method: request.method,
            path: request.originalUrl ?? request.url,
            statusCode: response.statusCode,
            durationMs: Date.now() - startedAt,
          });
        },
        error: (error: unknown) => {
          this.logger.error({
            correlationId,
            method: request.method,
            path: request.originalUrl ?? request.url,
            statusCode: response.statusCode,
            durationMs: Date.now() - startedAt,
            error: error instanceof Error ? error.message : String(error),
          });
        },
      }),
    );
  }
}
