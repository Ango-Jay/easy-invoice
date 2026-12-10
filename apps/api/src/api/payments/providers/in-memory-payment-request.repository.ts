import { randomUUID } from 'node:crypto';
import type { PaymentRequestStatus } from '@easyfast-invoice/shared-types';
import { Injectable } from '@nestjs/common';
import type { PaymentRequestRepository } from '../contracts/payment-request.repository';
import type { NewPaymentRequest, PaymentRequestPatch, PaymentRequestRecord } from '../payments.types';

@Injectable()
export class InMemoryPaymentRequestRepository implements PaymentRequestRepository {
  private readonly rows = new Map<string, PaymentRequestRecord>();

  async create(input: NewPaymentRequest) {
    const row: PaymentRequestRecord = {
      ...input,
      id: randomUUID(),
      paidAmount: null,
      status: 'pending',
      txHash: null,
      error: null,
      decidedBy: null,
      createdAt: new Date(),
      decidedAt: null,
    };
    this.rows.set(row.id, row);
    return { ...row };
  }

  async findById(id: string) {
    const row = this.rows.get(id);
    return row ? { ...row } : null;
  }

  async findPendingForInvoice(chainInvoiceId: string) {
    return [...this.rows.values()].find((r) => r.chainInvoiceId === chainInvoiceId && r.status === 'pending') ?? null;
  }

  async list(params: { status?: PaymentRequestStatus; limit: number }) {
    return [...this.rows.values()]
      .filter((r) => !params.status || r.status === params.status)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, params.limit)
      .map((r) => ({ ...r }));
  }

  async transition(id: string, from: PaymentRequestStatus, patch: PaymentRequestPatch) {
    const row = this.rows.get(id);
    if (!row || row.status !== from) return null;
    Object.assign(row, patch);
    return { ...row };
  }

  async sumCommittedSince(since: Date) {
    let total = 0n;
    for (const r of this.rows.values()) {
      if (!r.decidedAt || r.decidedAt < since) continue;
      if (r.status === 'executed') total += BigInt(r.paidAmount ?? '0');
      if (r.status === 'executing') total += BigInt(r.maxAmount);
    }
    return total;
  }

  async expireStale(now: Date) {
    for (const r of this.rows.values()) if (r.status === 'pending' && r.expiresAt <= now) r.status = 'expired';
  }
}
