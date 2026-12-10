import { Controller, Get } from '@nestjs/common';
import type { HealthResponse } from '@easyfast-invoice/shared-types';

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
