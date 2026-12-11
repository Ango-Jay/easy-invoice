import { maxOwed } from '@easyfast-invoice/invoice-core';
import type { InvoiceDetail, InvoiceSummary } from '@easyfast-invoice/shared-types';
import type { LedgerInvoice } from '../../common/blockchain/blockchain.types';
import type { InvoiceCursor, InvoiceRecord } from './invoices.types';

export function toSummary(record: InvoiceRecord, chain: LedgerInvoice, payLink: string): InvoiceSummary {
  return {
    id: record.id,
    chainInvoiceId: chain.chainInvoiceId.toString(),
    invoiceNumber: record.invoiceNumber,
    customerName: record.customerName,
    status: chain.status,
    amounts: {
      principal: chain.amount.toString(),
      paid: chain.amountPaid.toString(),
      owedNow: chain.owedNow.toString(),
      remaining: chain.remaining.toString(),
      maxOwed: maxOwed(chain.amount, chain.lateFeeBps).toString(),
    },
    dueDate: chain.dueDate.toISOString(),
    createdAt: record.createdAt.toISOString(),
    payLink,
  };
}

export function toDetail(record: InvoiceRecord, chain: LedgerInvoice, payLink: string): InvoiceDetail {
  return {
    ...toSummary(record, chain, payLink),
    issuer: chain.issuer,
    payer: chain.payer,
    lateFeeBps: chain.lateFeeBps,
    paidAt: chain.paidAt?.toISOString() ?? null,
    documentHash: record.documentHash,
    createTxHash: record.createTxHash ?? '',
    document: record.document,
    templateId: record.templateId,
  };
}

export function encodeCursor(cursor: InvoiceCursor): string {
  return Buffer.from(`${cursor.createdAt.toISOString()}|${cursor.id}`).toString('base64url');
}

export function decodeCursor(value: string): InvoiceCursor | null {
  const [iso, id] = Buffer.from(value, 'base64url').toString('utf8').split('|');
  const createdAt = new Date(iso ?? '');
  if (!id || Number.isNaN(createdAt.getTime())) return null;
  return { createdAt, id };
}
