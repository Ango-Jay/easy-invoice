import type { InvoiceDocument } from '@easyfast-invoice/invoice-core';
import type { InvoiceTemplateId } from '@easyfast-invoice/shared-types';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { AnchorStatus, InvoiceRecord } from '../invoices.types';

@Entity('invoices')
@Index('idx_invoices_issuer_created', ['issuerAddress', 'createdAt', 'id'])
export class InvoiceEntity implements InvoiceRecord {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index('uq_invoices_chain_id', { unique: true })
  @Column({ type: 'numeric', precision: 78, scale: 0, nullable: true })
  chainInvoiceId!: string | null;

  @Column({ type: 'varchar', length: 16, default: 'pending' })
  anchorStatus!: AnchorStatus;

  @Column({ type: 'varchar', length: 42 })
  issuerAddress!: string;

  @Column({ type: 'varchar', length: 42, nullable: true })
  payerAddress!: string | null;

  @Index('uq_invoices_number', { unique: true })
  @Column({ type: 'varchar', length: 64 })
  invoiceNumber!: string;

  @Column({ type: 'varchar', length: 200 })
  customerName!: string;

  @Column({ type: 'jsonb' })
  document!: InvoiceDocument;

  @Column({ type: 'varchar', length: 66 })
  documentHash!: string;

  @Column({ type: 'numeric', precision: 78, scale: 0 })
  amount!: string;

  @Column({ type: 'timestamptz' })
  dueDate!: Date;

  @Column({ type: 'smallint' })
  lateFeeBps!: number;

  @Column({ type: 'numeric', precision: 78, scale: 0, nullable: true })
  createdBlock!: string | null;

  @Column({ type: 'varchar', length: 66, nullable: true })
  createTxHash!: string | null;

  @Index('uq_invoices_public_token', { unique: true })
  @Column({ type: 'varchar', length: 64 })
  publicToken!: string;

  @Column({ type: 'varchar', length: 32, default: 'minimal' })
  templateId!: InvoiceTemplateId;

  @Column({ type: 'varchar', length: 120 })
  createdBy!: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date;
}
