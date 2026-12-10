import { registerAs } from '@nestjs/config';
import type { DataSourceOptions } from 'typeorm';
import { entities } from '../database/entities';
import { migrations } from '../database/migrations';

export function typeormOptions(): DataSourceOptions {
  return {
    type: 'postgres',
    host: process.env.DATABASE_HOST,
    port: parseInt(process.env.DATABASE_PORT ?? '5432', 10),
    username: process.env.DATABASE_USER,
    password: process.env.DATABASE_PASSWORD,
    database: process.env.DATABASE_NAME,
    synchronize: false,
    migrationsRun: (process.env.DATABASE_RUN_MIGRATIONS ?? 'true') === 'true',
    logging: process.env.NODE_ENV === 'development' ? ['error', 'warn', 'migration'] : ['error'],
    entities,
    migrations,
  };
}

export default registerAs('typeorm', typeormOptions);
