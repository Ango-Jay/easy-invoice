import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { PAYMENT_REQUEST_REPOSITORY } from './contracts/payment-request.repository';
import { SPEND_POLICY } from './contracts/spend-policy';
import { PaymentRequestEntity } from './entities/payment-request.entity';
import { PaymentRequestsController } from './payment-requests.controller';
import { PaymentRequestsService } from './payment-requests.service';
import { CapsSpendPolicyProvider } from './providers/caps-spend-policy.provider';
import { TypeOrmPaymentRequestRepository } from './providers/typeorm-payment-request.repository';

@Module({
  imports: [TypeOrmModule.forFeature([PaymentRequestEntity]), AuthModule],
  controllers: [PaymentRequestsController],
  providers: [
    TypeOrmPaymentRequestRepository,
    CapsSpendPolicyProvider,
    { provide: PAYMENT_REQUEST_REPOSITORY, useExisting: TypeOrmPaymentRequestRepository },
    { provide: SPEND_POLICY, useExisting: CapsSpendPolicyProvider },
    PaymentRequestsService,
  ],
  exports: [PaymentRequestsService],
})
export class PaymentsModule {}
