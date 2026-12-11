import type { InvoiceTemplateId } from '@easyfast-invoice/shared-types';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';
import { NotFoundError } from '../../../common/errors/domain-errors';
import type { InvoiceRepository } from '../contracts/invoice.repository';
import { InvoiceEntity } from '../entities/invoice.entity';
import type { InvoiceCursor, InvoiceRecord, NewInvoiceRecord } from '../invoices.types';

@Injectable()
export class TypeOrmInvoiceRepository implements InvoiceRepository {
  constructor(
    @InjectRepository(InvoiceEntity)
    private readonly invoices: Repository<InvoiceEntity>,
  ) {}

  create(record: NewInvoiceRecord): Promise<InvoiceRecord> {
    return this.invoices.save(this.invoices.create({ ...record, anchorStatus: 'pending' }));
  }

  async markAnchored(
    id: string,
    anchor: { chainInvoiceId: string; createdBlock: string; createTxHash: string },
  ): Promise<InvoiceRecord> {
    await this.invoices.update({ id }, { ...anchor, anchorStatus: 'anchored' });
    const updated = await this.findById(id);
    if (!updated) throw new NotFoundError('invoice');
    return updated;
  }

  async markFailed(id: string): Promise<void> {
    await this.invoices.update({ id }, { anchorStatus: 'failed' });
  }

  async updateTemplate(id: string, templateId: InvoiceTemplateId): Promise<InvoiceRecord> {
    await this.invoices.update({ id }, { templateId });
    const updated = await this.findById(id);
    if (!updated) throw new NotFoundError('invoice');
    return updated;
  }

  findById(id: string): Promise<InvoiceRecord | null> {
    return this.invoices.findOne({ where: { id } });
  }

  findByInvoiceNumber(invoiceNumber: string): Promise<InvoiceRecord | null> {
    return this.invoices.findOne({ where: { invoiceNumber } });
  }

  findByPublicToken(publicToken: string): Promise<InvoiceRecord | null> {
    return this.invoices.findOne({ where: { publicToken, anchorStatus: 'anchored' } });
  }

  listAnchored(params: {
    issuerAddress: string;
    limit: number;
    cursor?: InvoiceCursor;
  }): Promise<InvoiceRecord[]> {
    const query = this.invoices
      .createQueryBuilder('invoice')
      .where('invoice.issuerAddress = :issuer', { issuer: params.issuerAddress })
      .andWhere('invoice.anchorStatus = :anchored', { anchored: 'anchored' })
      .orderBy('invoice.createdAt', 'DESC')
      .addOrderBy('invoice.id', 'DESC')
      .take(params.limit);

    const { cursor } = params;
    if (cursor) {
      query.andWhere(
        new Brackets((qb) => {
          qb.where('invoice.createdAt < :createdAt', { createdAt: cursor.createdAt }).orWhere(
            'invoice.createdAt = :createdAt AND invoice.id < :id',
            { createdAt: cursor.createdAt, id: cursor.id },
          );
        }),
      );
    }
    return query.getMany();
  }
}
