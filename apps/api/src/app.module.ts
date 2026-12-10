import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AgentKeysModule } from './api/agent-keys/agent-keys.module';
import { AuthModule } from './api/auth/auth.module';
import { HealthModule } from './api/health/health.module';
import { InvoicesModule } from './api/invoices/invoices.module';
import { McpModule } from './api/mcp/mcp.module';
import { PaymentsModule } from './api/payments/payments.module';
import { PublicModule } from './api/public/public.module';
import { BlockchainModule } from './common/blockchain/blockchain.module';
import { LoggerMiddleware } from './common/middleware/logger.middleware';
import configuration from './config/configuration';
import { envValidationSchema } from './config/env.validation';
import typeormConfig from './config/typeorm';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // Nx runs the API from the workspace root; fall back to a local .env.
      envFilePath: ['apps/api/.env', '.env'],
      load: [configuration, typeormConfig],
      validationSchema: envValidationSchema,
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => configService.getOrThrow('typeorm'),
    }),
    BlockchainModule,
    HealthModule,
    AuthModule,
    InvoicesModule,
    PublicModule,
    AgentKeysModule,
    PaymentsModule,
    McpModule,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(LoggerMiddleware).forRoutes('{*path}');
  }
}
