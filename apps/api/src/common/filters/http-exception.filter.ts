import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { Request, Response } from 'express';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request>();

    const statusCode =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const exceptionResponse =
      exception instanceof HttpException ? exception.getResponse() : 'Internal server error';

    const payload =
      typeof exceptionResponse === 'string'
        ? {
            statusCode,
            message: exceptionResponse,
            error: HttpStatus[statusCode] ?? 'Error',
            timestamp: new Date().toISOString(),
            path: request.url,
          }
        : {
            statusCode,
            timestamp: new Date().toISOString(),
            path: request.url,
            ...(exceptionResponse as Record<string, unknown>),
          };

    response.status(statusCode).json(payload);
  }
}
