import { formatAmount } from '@easyfast-invoice/invoice-core';
import type {
  InvoiceDetail,
  InvoiceStatus,
  InvoiceSummary,
  PaymentRequestDto,
  ReconciliationReport,
} from '@easyfast-invoice/shared-types';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import type { AuthenticatedAgent } from '../agent-keys/agent-keys.types';
import type { InvoicesService } from '../invoices/invoices.service';
import type { CreateInvoiceInput } from '../invoices/invoices.types';
import type { PaymentRequestsService } from '../payments/payment-requests.service';
import { runTool, textResult } from './tool-result';
import { ValidationError } from '../../common/errors/domain-errors';

export type McpServices = {
  invoices: Pick<InvoicesService, 'create' | 'get' | 'list' | 'reconcile' | 'cancel'>;
  payments: Pick<PaymentRequestsService, 'request' | 'get'>;
};

export type McpContext = {
  agent: AuthenticatedAgent;
  tokenSymbol: string;
  tokenDecimals: number;
  dashboardUrl: string;
};

/** Handlers are plain functions over services, so they can be unit-tested without a transport. */
export function createToolHandlers(services: McpServices, ctx: McpContext) {
  const actor = `agent:${ctx.agent.name}`;
  const money = (base: string | null) =>
    base === null ? null : `${formatAmount(BigInt(base), { decimals: ctx.tokenDecimals })} ${ctx.tokenSymbol}`;

  const presentSummary = (inv: InvoiceSummary) => ({
    id: inv.id,
    invoiceNumber: inv.invoiceNumber,
    chainInvoiceId: inv.chainInvoiceId,
    customerName: inv.customerName,
    status: inv.status,
    principal: money(inv.amounts.principal),
    paid: money(inv.amounts.paid),
    owedNow: money(inv.amounts.owedNow),
    remaining: money(inv.amounts.remaining),
    dueDate: inv.dueDate,
    payLink: inv.payLink,
  });

  const presentDetail = (inv: InvoiceDetail) => ({
    ...presentSummary(inv),
    payer: inv.payer ?? 'anyone',
    lateFeePercent: inv.lateFeeBps / 100,
    paidAt: inv.paidAt,
    items: inv.document.items,
    notes: inv.document.notes,
    documentHash: inv.documentHash,
    template: inv.templateId,
  });

  const presentReconciliation = (r: ReconciliationReport) => ({
    ...r,
    eventsTotal: money(r.eventsTotal),
    contractTotal: money(r.contractTotal),
    payments: r.payments.map((p) => ({ ...p, amount: money(p.amount) })),
  });

  const presentRequest = (r: PaymentRequestDto) => ({
    id: r.id,
    chainInvoiceId: r.chainInvoiceId,
    status: r.status,
    amount: r.amount === null ? 'full balance' : money(r.amount),
    maxAmount: money(r.maxAmount),
    reason: r.reason,
    txHash: r.txHash,
    error: r.error,
    expiresAt: r.expiresAt,
    approveAt: `${ctx.dashboardUrl}/dashboard/approvals`,
  });

  return {
    createInvoice(input: CreateInvoiceInput): Promise<CallToolResult> {
      return runTool(async () => textResult(presentDetail(await services.invoices.create(input, actor))));
    },

    getInvoice(input: { invoice: string }): Promise<CallToolResult> {
      return runTool(async () => textResult(presentDetail(await services.invoices.get(input.invoice))));
    },

    listInvoices(input: { status?: InvoiceStatus; limit?: number; cursor?: string }): Promise<CallToolResult> {
      return runTool(async () => {
        const page = await services.invoices.list(input);
        return textResult({ invoices: page.items.map(presentSummary), nextCursor: page.nextCursor });
      });
    },

    reconcileInvoice(input: { invoice: string }): Promise<CallToolResult> {
      return runTool(async () =>
        textResult(presentReconciliation(await services.invoices.reconcile(input.invoice))),
      );
    },

    cancelInvoice(input: { invoice: string; confirm: boolean }): Promise<CallToolResult> {
      return runTool(async () => {
        if (input.confirm !== true) {
          throw new ValidationError('Cancelling cannot be undone. Ask the user, then call again with confirm=true.');
        }
        return textResult(presentDetail(await services.invoices.cancel(input.invoice, actor)));
      });
    },

    requestPayment(input: { chainInvoiceId: string; amount?: string; reason?: string }): Promise<CallToolResult> {
      return runTool(async () => {
        const request = await services.payments.request(input, actor);
        return textResult({
          ...presentRequest(request),
          note: 'No money has moved. A person must approve this request in the dashboard before it is paid.',
        });
      });
    },

    getPaymentRequest(input: { id: string }): Promise<CallToolResult> {
      return runTool(async () => textResult(presentRequest(await services.payments.get(input.id))));
    },
  };
}

export type ToolHandlers = ReturnType<typeof createToolHandlers>;
