import { PAYMENT_REQUEST_STATUSES, type PaymentRequestStatus } from '@easyfast-invoice/shared-types';
import { IsIn, IsOptional } from 'class-validator';

export class ListPaymentRequestsQueryDto {
  @IsOptional()
  @IsIn(PAYMENT_REQUEST_STATUSES)
  status?: PaymentRequestStatus;
}
