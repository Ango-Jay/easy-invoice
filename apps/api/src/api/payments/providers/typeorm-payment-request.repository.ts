import type { PaymentRequestStatus } from '@easyfast-invoice/shared-types';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThanOrEqual, Repository } from 'typeorm';
import type { PaymentRequestRepository } from '../contracts/payment-request.repository';
import { PaymentRequestEntity } from '../entities/payment-request.entity';
import type { NewPaymentRequest, PaymentRequestPatch } from '../payments.types';

@Injectable()
export class TypeOrmPaymentRequestRepository implements PaymentRequestRepository {
  constructor(
    @InjectRepository(PaymentRequestEntity)
    private readonly requests: Repository<PaymentRequestEntity>,
  ) {}

  create(input: NewPaymentRequest) {
    return this.requests.save(
      this.requests.create({
        ...input,
        status: 'pending',
        paidAmount: null,
        txHash: null,
        error: null,
        decidedBy: null,
        decidedAt: null,
      }),
    );
  }

  findById(id: string) {
    return this.requests.findOne({ where: { id } });
  }

  findPendingForInvoice(chainInvoiceId: string) {
    return this.requests.findOne({ where: { chainInvoiceId, status: 'pending' } });
  }

  list(params: { status?: PaymentRequestStatus; limit: number }) {
    return this.requests.find({
      where: params.status ? { status: params.status } : {},
      order: { createdAt: 'DESC' },
      take: params.limit,
    });
  }

  async transition(id: string, from: PaymentRequestStatus, patch: PaymentRequestPatch) {
    const result = await this.requests.update({ id, status: from }, patch);
    if ((result.affected ?? 0) !== 1) return null;
    return this.findById(id);
  }

  async sumCommittedSince(since: Date): Promise<bigint> {
    const row = await this.requests
      .createQueryBuilder('pr')
      .select(
        `COALESCE(SUM(CASE WHEN pr.status = 'executed' THEN pr."paidAmount" ELSE pr."maxAmount" END), 0)`,
        'total',
      )
      .where('pr.status IN (:...statuses)', { statuses: ['executed', 'executing'] })
      .andWhere('pr."decidedAt" >= :since', { since })
      .getRawOne<{ total: string }>();
    return BigInt(row?.total ?? '0');
  }

  async expireStale(now: Date) {
    await this.requests.update({ status: 'pending', expiresAt: LessThanOrEqual(now) }, { status: 'expired' });
  }
}
