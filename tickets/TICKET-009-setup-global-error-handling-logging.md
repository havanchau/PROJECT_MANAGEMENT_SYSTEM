# TICKET-009: Setup Global Error Handling & Logging

| Field | Value |
|---|---|
| **Ticket ID** | TICKET-009 |
| **Phase** | Phase 0 - Infrastructure Setup |
| **Module** | Backend / Common |
| **Priority** | High |
| **Estimated Effort** | 3 story points |
| **Dependencies** | TICKET-002 |

---

## Description

Set up a global error handling and logging system for the NestJS backend. Objective:

1. **Consistent error responses**: All errors return the same format, regardless of validation error, business logic error, or unhandled exception
2. **Request/Response logging**: Log all incoming requests and outgoing responses for debugging
3. **Structured logging**: Use Winston or Pino for structured JSON logs, easy to query in production
4. **Correlation ID**: Each request is assigned a unique ID to trace across services

> **Note**: TICKET-002 has created a basic exception filter. This ticket expands and completes it with the logging system.

---

## Acceptance Criteria

- [x] Global `HttpExceptionFilter` handles all exception types (HttpException, TypeORM errors, generic errors)
- [x] Unified Error response format: `{ statusCode, message, error, timestamp, path, correlationId }`
- [x] Validation errors returns details: `{ statusCode: 400, message: [...field errors], error: 'Validation Error' }`
- [x] Logging interceptor log: method, url, status code, response time (ms) for all requests
- [x] Logger uses Winston or Pino with JSON format
- [x] Log levels: error, warn, info, debug (configurable qua env)
- [x] Correlation ID is generated for each request and included in response headers (`X-Correlation-Id`)
- [x] Sensitive data is NOT logged (passwords, tokens, etc.)
- [x] Unhandled exceptions returns 500 with generic message (no leak stack trace in production)

---

## Technical Notes

### Key Libraries
```bash
npm install winston nest-winston
# OR
npm install pino pino-pretty nestjs-pino
```

### Exception Filter (Enhanced)
```typescript
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Internal Server Error';
    let error = 'Internal Server Error';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exResponse = exception.getResponse();
      // Handle validation errors (array of messages)
      if (typeof exResponse === 'object') {
        message = (exResponse as any).message || exception.message;
        error = (exResponse as any).error || 'Error';
      }
    } else if (exception instanceof QueryFailedError) {
      // Handle TypeORM errors
      status = HttpStatus.CONFLICT;
      message = 'Database operation failed';
      error = 'Conflict';
    }

    response.status(status).json({
      statusCode: status,
      message,
      error,
      timestamp: new Date().toISOString(),
      path: request.url,
      correlationId: request.headers['x-correlation-id'],
    });
  }
}
```

### Logging Interceptor
```typescript
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const { method, url } = request;
    const now = Date.now();

    return next.handle().pipe(
      tap(() => {
        const response = context.switchToHttp().getResponse();
        const delay = Date.now() - now;
        this.logger.log(`${method} ${url} ${response.statusCode} - ${delay}ms`);
      }),
    );
  }
}
```

### Correlation ID Middleware
```typescript
@Injectable()
export class CorrelationIdMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const correlationId = req.headers['x-correlation-id'] || uuidv4();
    req.headers['x-correlation-id'] = correlationId;
    res.setHeader('X-Correlation-Id', correlationId);
    next();
  }
}
```

---

## Files to Create/Modify

| Action | File Path |
|--------|-----------|
| Create/Modify | `backend/src/common/filters/all-exceptions.filter.ts` |
| Create | `backend/src/common/interceptors/logging.interceptor.ts` |
| Create | `backend/src/common/middleware/correlation-id.middleware.ts` |
| Create | `backend/src/common/logger/logger.module.ts` |
| Create | `backend/src/common/logger/logger.service.ts` |
| Modify | `backend/src/app.module.ts` (register middleware, import logger) |
| Modify | `backend/src/main.ts` (apply global filter, interceptor) |

---

## Testing Requirements

- [ ] Unit test for AllExceptionsFilter: verify response format for different exception types
- [ ] Unit test for LoggingInterceptor: verify log output format
- [ ] Verify validation error returns array of field-specific messages
- [ ] Verify unhandled exception returns 500 with generic message
- [ ] Verify correlation ID is generated and included in response
- [ ] Verify sensitive data does not appear in logs
