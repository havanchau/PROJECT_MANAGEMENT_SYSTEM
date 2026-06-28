import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

import { RedisService } from '@common/redis/redis.service';

@Injectable()
export class HealthService {
  constructor(
    private readonly configService: ConfigService,
    private readonly redisService: RedisService,
    @InjectDataSource() private readonly dataSource: DataSource,
  ) {}

  getLiveness() {
    return this.basePayload('ok');
  }

  async getOverview() {
    const [database, redis] = await Promise.all([this.isDatabaseUp(), this.redisService.ping()]);

    return {
      ...this.basePayload(database && redis ? 'ok' : 'degraded'),
      dependencies: {
        database: database ? 'up' : 'down',
        redis: redis ? 'up' : 'down',
      },
    };
  }

  async getReadiness() {
    const [database, redis] = await Promise.all([this.isDatabaseUp(), this.redisService.ping()]);

    if (!database || !redis) {
      throw new ServiceUnavailableException({
        status: 'error',
        dependencies: {
          database: database ? 'up' : 'down',
          redis: redis ? 'up' : 'down',
        },
      });
    }

    return {
      ...this.basePayload('ok'),
      dependencies: {
        database: 'up',
        redis: 'up',
      },
    };
  }

  async getDetails() {
    const [database, redis] = await Promise.all([this.isDatabaseUp(), this.redisService.ping()]);

    return {
      ...this.basePayload(database && redis ? 'ok' : 'degraded'),
      dependencies: {
        database: {
          status: database ? 'up' : 'down',
        },
        redis: {
          status: redis ? 'up' : 'down',
        },
      },
    };
  }

  private basePayload(status: 'ok' | 'degraded' | 'error') {
    return {
      status,
      timestamp: new Date().toISOString(),
      uptime: Math.round(process.uptime()),
      version: this.configService.get<string>('app.version', '0.1.0'),
      environment: this.configService.get<string>('app.environment', 'development'),
    };
  }

  private async isDatabaseUp(): Promise<boolean> {
    try {
      if (!this.dataSource.isInitialized) {
        return false;
      }

      await this.dataSource.query('SELECT 1');
      return true;
    } catch {
      return false;
    }
  }
}
