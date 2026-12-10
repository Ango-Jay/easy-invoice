import type { PaymentRequestStatus } from '@easyfast-invoice/shared-types';
import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import type { PaymentRequestRecord } from '../payments.types';

@Entity('payment_requests')
@Index('idx_payment_requests_status_created', ['status', 'createdAt'])
export class PaymentRequestEntity implements PaymentRequestRecord {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index('idx_payment_requests_invoice')
  @Column({ type: 'numeric', precision: 78, scale: 0 })
  chainInvoiceId!: string;

  @Column({ type: 'numeric', precision: 78, scale: 0, nullable: true })
  amount!: string | null;

  @Column({ type: 'numeric', precision: 78, scale: 0 })
  maxAmount!: string;

  @Column({ type: 'numeric', precision: 78, scale: 0, nullable: true })
  paidAmount!: string | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  reason!: string | null;

  @Column({ type: 'varchar', length: 120 })
  requestedBy!: string;

  @Column({ type: 'varchar', length: 16, default: 'pending' })
  status!: PaymentRequestStatus;

  @Column({ type: 'varchar', length: 66, nullable: true })
  txHash!: string | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  error!: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  decidedBy!: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;

  @Index('idx_payment_requests_decided')
  @Column({ type: 'timestamptz', nullable: true })
  decidedAt!: Date | null;

  @Column({ type: 'timestamptz' })
  expiresAt!: Date;
}
