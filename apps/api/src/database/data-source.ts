import 'dotenv/config';
import 'reflect-metadata';

import { join } from 'node:path';
import { DataSource } from 'typeorm';
import { SnakeNamingStrategy } from 'typeorm-naming-strategies';

const port = Number(process.env.DB_PORT ?? '5432');
const poolMin = Number(process.env.DB_POOL_MIN ?? '2');
const poolMax = Number(process.env.DB_POOL_MAX ?? '10');

export default new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST ?? 'localhost',
  port: Number.isFinite(port) ? port : 5432,
  username: process.env.DB_USERNAME ?? 'postgres',
  password: process.env.DB_PASSWORD ?? 'postgres',
  database: process.env.DB_DATABASE ?? 'project_management',
  synchronize: false,
  namingStrategy: new SnakeNamingStrategy(),
  entities: [join(process.cwd(), 'src/**/*.entity{.ts,.js}')],
  migrations: [join(process.cwd(), 'src/database/migrations/*{.ts,.js}')],
  extra: {
    min: Number.isFinite(poolMin) ? poolMin : 2,
    max: Number.isFinite(poolMax) ? poolMax : 10,
  },
});
