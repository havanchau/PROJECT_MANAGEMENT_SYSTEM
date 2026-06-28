import { APP_CONFIG } from '@pms/config';
import { toNumber } from '@pms/utils';

export const configuration = () => ({
  app: {
    name: APP_CONFIG.appName,
    version: process.env.npm_package_version ?? '0.1.0',
    environment: process.env.NODE_ENV ?? 'development',
    port: toNumber(process.env.API_PORT, APP_CONFIG.apiDefaultPort),
    apiPrefix: process.env.API_PREFIX ?? APP_CONFIG.apiPrefix,
  },
  cors: {
    origins: (process.env.CORS_ORIGINS ?? 'http://localhost:5173')
      .split(',')
      .map((origin) => origin.trim()),
  },
  database: {
    host: process.env.DB_HOST ?? 'localhost',
    port: toNumber(process.env.DB_PORT, 5432),
    username: process.env.DB_USERNAME ?? 'postgres',
    password: process.env.DB_PASSWORD ?? 'postgres',
    name: process.env.DB_DATABASE ?? 'project_management',
    poolMin: toNumber(process.env.DB_POOL_MIN, 2),
    poolMax: toNumber(process.env.DB_POOL_MAX, 10),
  },
  redis: {
    host: process.env.REDIS_HOST ?? 'localhost',
    port: toNumber(process.env.REDIS_PORT, 6379),
    url: process.env.REDIS_URL ?? 'redis://localhost:6379',
  },
  logging: {
    level: process.env.LOG_LEVEL ?? 'info',
  },
  auth: {
    accessSecret: process.env.JWT_ACCESS_SECRET ?? 'change-me-access-secret',
    accessExpiry: process.env.JWT_ACCESS_EXPIRY ?? '15m',
    refreshSecret: process.env.JWT_REFRESH_SECRET ?? 'change-me-refresh-secret',
    refreshExpiry: process.env.JWT_REFRESH_EXPIRY ?? '7d',
  },
  swagger: {
    enabled: process.env.NODE_ENV !== 'production',
  },
  s3: {
    bucketName: process.env.S3_BUCKET_NAME ?? '',
    region: process.env.AWS_REGION ?? 'ap-southeast-1',
    accessKeyId: process.env.AWS_ACCESS_KEY_ID ?? '',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY ?? '',
  },
});
