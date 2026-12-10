import { Module } from '@nestjs/common';
import { AgentKeysModule } from '../agent-keys/agent-keys.module';
import { InvoicesModule } from '../invoices/invoices.module';
import { PaymentsModule } from '../payments/payments.module';
import { McpController } from './mcp.controller';

@Module({
  imports: [AgentKeysModule, InvoicesModule, PaymentsModule],
  controllers: [McpController],
})
export class McpModule {}
