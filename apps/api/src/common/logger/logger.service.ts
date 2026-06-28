import { Inject, Injectable, LoggerService } from '@nestjs/common';
import { WINSTON_MODULE_PROVIDER } from 'nest-winston';
import { Logger } from 'winston';

@Injectable()
export class AppLoggerService implements LoggerService {
  constructor(@Inject(WINSTON_MODULE_PROVIDER) private readonly logger: Logger) {}

  private formatMessage(message: unknown): string {
    if (typeof message === 'string') {
      return message;
    }

    if (message instanceof Error) {
      return message.message;
    }

    return JSON.stringify(message);
  }

  log(message: unknown, context?: string): void {
    this.logger.info(this.formatMessage(message), { context, payload: message });
  }

  error(message: unknown, trace?: string, context?: string): void {
    this.logger.error(this.formatMessage(message), { trace, context, payload: message });
  }

  warn(message: unknown, context?: string): void {
    this.logger.warn(this.formatMessage(message), { context, payload: message });
  }

  debug(message: unknown, context?: string): void {
    this.logger.debug(this.formatMessage(message), { context, payload: message });
  }

  verbose(message: unknown, context?: string): void {
    this.logger.verbose(this.formatMessage(message), { context, payload: message });
  }
}
