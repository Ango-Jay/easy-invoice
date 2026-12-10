import { Controller, Get } from '@nestjs/common';
import type { Invoice } from '@easyfast-invoice/shared-types';
import { InvoicesService } from './invoices.service';

@Controller('invoices')
export class InvoicesController {
  constructor(private readonly invoicesService: InvoicesService) {}

  @Get()
  findAll(): Invoice[] {
    return this.invoicesService.findAll();
  }
}
