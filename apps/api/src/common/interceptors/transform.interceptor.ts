import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { map, Observable } from 'rxjs';

import type { ApiSuccessResponse } from '@common/interfaces/api-response.interface';

type EnvelopePayload<T> = {
  statusCode?: number;
  message?: string;
  data: T;
  meta?: unknown;
};

@Injectable()
export class TransformInterceptor<T>
  implements NestInterceptor<T, ApiSuccessResponse<T>>
{
  intercept(
    context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<ApiSuccessResponse<T>> {
    const response = context.switchToHttp().getResponse<{ statusCode?: number }>();

    return next.handle().pipe(
      map((value) => {
        const envelope = value as EnvelopePayload<T>;
        const hasEnvelope =
          value !== null &&
          typeof value === 'object' &&
          Object.prototype.hasOwnProperty.call(envelope, 'data');

        if (hasEnvelope) {
          return {
            statusCode: envelope.statusCode ?? response.statusCode ?? 200,
            message: envelope.message ?? 'Success',
            data: envelope.data,
            ...(envelope.meta ? { meta: envelope.meta } : {}),
          };
        }

        return {
          statusCode: response.statusCode ?? 200,
          message: 'Success',
          data: value,
        };
      }),
    );
  }
}
