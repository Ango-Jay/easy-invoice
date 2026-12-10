import type { ChainConfig, PublicInvoiceResponse } from '@easyfast-invoice/shared-types';
import { Controller, Get, Header, Param } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { buildChainConfig } from '../../common/blockchain/chain-config';
import { InvoicesService } from '../invoices/invoices.service';

/** Unauthenticated endpoints used by the customer-facing pay page. */
@Controller('public')
export class PublicController {
  constructor(
    private readonly invoicesService: InvoicesService,
    private readonly configService: ConfigService,
  ) {}

  @Get('chain')
  chain(): ChainConfig {
    return buildChainConfig(this.configService);
  }

  @Get('invoices/:token')
  @Header('Cache-Control', 'no-store')
  invoice(@Param('token') token: string): Promise<PublicInvoiceResponse> {
    return this.invoicesService.getPublic(token);
  }
}
