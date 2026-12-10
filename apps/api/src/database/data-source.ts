// DataSource for the TypeORM CLI (migration:generate / run / revert).
import { config as loadEnv } from 'dotenv';
import { join } from 'node:path';
import { DataSource } from 'typeorm';
import { typeormOptions } from '../config/typeorm';

loadEnv({ path: join(__dirname, '../../.env') });

export default new DataSource({ ...typeormOptions(), migrationsRun: false });
