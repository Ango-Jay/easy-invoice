import type { PaymentRequestDto, SpendSummary } from '@easyfast-invoice/shared-types';
import { Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { AuthenticatedRequest } from '../auth/auth.types';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ListPaymentRequestsQueryDto } from './dto/list-payment-requests.query.dto';
import { PaymentRequestsService } from './payment-requests.service';

@Controller('payment-requests')
@UseGuards(JwtAuthGuard)
export class PaymentRequestsController {
  constructor(private readonly payments: PaymentRequestsService) {}

  @Get()
  list(@Query() query: ListPaymentRequestsQueryDto): Promise<PaymentRequestDto[]> {
    return this.payments.list(query.status);
  }

  @Get('spend-summary')
  spendSummary(): Promise<SpendSummary> {
    return this.payments.spendSummary();
  }

  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  approve(@Param('id', ParseUUIDPipe) id: string, @Req() req: AuthenticatedRequest): Promise<PaymentRequestDto> {
    return this.payments.approve(id, `operator:${req.user.address}`);
  }

  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  reject(@Param('id', ParseUUIDPipe) id: string, @Req() req: AuthenticatedRequest): Promise<PaymentRequestDto> {
    return this.payments.reject(id, `operator:${req.user.address}`);
  }
}
