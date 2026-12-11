import { randomUUID } from 'node:crypto';
import type { InvoiceTemplateId } from '@easyfast-invoice/shared-types';
import { Injectable } from '@nestjs/common';
import { ConflictError, NotFoundError } from '../../../common/errors/domain-errors';
import type { InvoiceRepository } from '../contracts/invoice.repository';
import type { InvoiceCursor, InvoiceRecord, NewInvoiceRecord } from '../invoices.types';

/** Used by tests and for running the API without Postgres. */
@Injectable()
export class InMemoryInvoiceRepository implements InvoiceRepository {
  private readonly rows = new Map<string, InvoiceRecord>();
  private tick = 0;

  async create(record: NewInvoiceRecord): Promise<InvoiceRecord> {
    for (const row of this.rows.values()) {
      if (row.invoiceNumber === record.invoiceNumber) throw new ConflictError('Duplicate invoice number');
    }
    // Strictly increasing timestamps keep ordering deterministic in fast tests.
    const now = new Date(Date.now() + this.tick++);
    const row: InvoiceRecord = {
      ...record,
      id: randomUUID(),
      chainInvoiceId: null,
      anchorStatus: 'pending',
      createdBlock: null,
      createTxHash: null,
      createdAt: now,
      updatedAt: now,
    };
    this.rows.set(row.id, row);
    return { ...row };
  }

  async markAnchored(id: string, anchor: { chainInvoiceId: string; createdBlock: string; createTxHash: string }) {
    const row = this.rows.get(id);
    if (!row) throw new NotFoundError('invoice');
    Object.assign(row, anchor, { anchorStatus: 'anchored', updatedAt: new Date() });
    return { ...row };
  }

  async updateTemplate(id: string, templateId: InvoiceTemplateId) {
    const row = this.rows.get(id);
    if (!row) throw new NotFoundError('invoice');
    Object.assign(row, { templateId, updatedAt: new Date() });
    return { ...row };
  }

  async markFailed(id: string) {
    const row = this.rows.get(id);
    if (row) row.anchorStatus = 'failed';
  }

  async findById(id: string) {
    const row = this.rows.get(id);
    return row ? { ...row } : null;
  }

  async findByInvoiceNumber(invoiceNumber: string) {
    return [...this.rows.values()].find((r) => r.invoiceNumber === invoiceNumber) ?? null;
  }

  async findByPublicToken(token: string) {
    return [...this.rows.values()].find((r) => r.publicToken === token && r.anchorStatus === 'anchored') ?? null;
  }

  async listAnchored(params: { issuerAddress: string; limit: number; cursor?: InvoiceCursor }) {
    const { cursor } = params;
    return [...this.rows.values()]
      .filter((r) => r.issuerAddress === params.issuerAddress && r.anchorStatus === 'anchored')
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id.localeCompare(a.id))
      .filter(
        (r) =>
          !cursor ||
          r.createdAt < cursor.createdAt ||
          (r.createdAt.getTime() === cursor.createdAt.getTime() && r.id < cursor.id),
      )
      .slice(0, params.limit)
      .map((r) => ({ ...r }));
  }
}
