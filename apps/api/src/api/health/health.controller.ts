import type { HealthResponse } from '@easyfast-invoice/shared-types';
import { Controller, Get } from '@nestjs/common';

@Controller('health')
export class HealthController {
  @Get()
  check(): HealthResponse {
    return {
      status: 'ok',
      service: 'easyfast-invoice-api',
      timestamp: new Date().toISOString(),
    };
  }
}
