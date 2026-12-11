import { INVOICE_STATUSES, INVOICE_TEMPLATE_IDS, INVOICE_TEMPLATES, type InvoiceTemplateId } from '@easyfast-invoice/shared-types';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { createToolHandlers, type McpContext, type McpServices } from './tools';

const decimal = (places: number) =>
  z
    .union([z.string(), z.number()])
    .transform((v) => String(v).trim())
    .pipe(z.string().regex(new RegExp(`^\\d+(\\.\\d{1,${places}})?$`), `Use a plain decimal with at most ${places} decimal places`));

const invoiceRef = z
  .string()
  .trim()
  .min(1)
  .describe('Invoice id (uuid) or invoice number, e.g. INV-20261210-1A2B3C');

/** MCP server exposing invoice tools. A new instance is created per request (stateless). */
export function createInvoiceMcpServer(services: McpServices, ctx: McpContext): McpServer {
  const server = new McpServer({ name: 'easyfast-invoice', version: '1.0.0' });
  const tools = createToolHandlers(services, ctx);

  server.registerTool(
    'create_invoice',
    {
      description: `Create an invoice payable in ${ctx.tokenSymbol}: builds the document from line items, anchors its hash on-chain, and returns the pay link to send to the customer. Quantities may be fractional (e.g. 1.5 hours).`,
      inputSchema: {
        customerName: z.string().trim().min(1).max(200),
        customerEmail: z.string().email().optional(),
        issuerName: z.string().trim().min(1).max(200).describe('Business name shown as the sender'),
        items: z
          .array(
            z.object({
              description: z.string().trim().min(1).max(500),
              quantity: decimal(4).describe('e.g. "10" or "1.5"'),
              unitPrice: decimal(6).describe(`Price per unit in ${ctx.tokenSymbol}, e.g. "50" or "19.99"`),
            }),
          )
          .min(1)
          .max(100),
        dueInDays: z.number().int().min(1).max(365).default(14),
        lateFeePercent: z.number().min(0).max(20).default(0).describe('One-time fee once overdue, % of principal (max 20)'),
        payerAddress: z.string().optional().describe('Only this wallet may pay. Omit to allow any wallet.'),
        notes: z.string().max(2000).optional(),
        templateId: z
          .enum(INVOICE_TEMPLATE_IDS as [InvoiceTemplateId, ...InvoiceTemplateId[]])
          .optional()
          .describe(`Document layout: ${INVOICE_TEMPLATES.map((t) => `${t.id} (${t.description})`).join('; ')}. Defaults to minimal.`),
      },
    },
    async (args) => tools.createInvoice(args),
  );

  server.registerTool(
    'get_invoice',
    {
      description: 'Get an invoice with its live on-chain status, amounts (including any late fee) and line items.',
      inputSchema: { invoice: invoiceRef },
      annotations: { readOnlyHint: true },
    },
    async (args) => tools.getInvoice(args),
  );

  server.registerTool(
    'list_invoices',
    {
      description: 'List invoices issued by this account, newest first, optionally filtered by status. Use nextCursor to page.',
      inputSchema: {
        status: z.enum(INVOICE_STATUSES).optional(),
        limit: z.number().int().min(1).max(50).optional(),
        cursor: z.string().optional(),
      },
      annotations: { readOnlyHint: true },
    },
    async (args) => tools.listInvoices(args),
  );

  server.registerTool(
    'reconcile_invoice',
    {
      description:
        'Reconcile an invoice: lists on-chain payments, checks they add up to the contract total, and verifies the stored document still matches the hash anchored on-chain.',
      inputSchema: { invoice: invoiceRef },
      annotations: { readOnlyHint: true },
    },
    async (args) => tools.reconcileInvoice(args),
  );

  server.registerTool(
    'cancel_invoice',
    {
      description:
        'Cancel an unpaid invoice. This cannot be undone and payments already made are not refunded. Only call with confirm=true after the user explicitly agreed.',
      inputSchema: { invoice: invoiceRef, confirm: z.boolean() },
      annotations: { destructiveHint: true },
    },
    async (args) => tools.cancelInvoice(args),
  );

  server.registerTool(
    'request_payment',
    {
      description:
        "Ask to pay someone else's invoice from this account's wallet. This only creates a request: a person must approve it in the dashboard, within per-payment and daily limits, before any money moves. Omit amount to settle the full balance.",
      inputSchema: {
        chainInvoiceId: z.string().trim().describe('On-chain invoice id to pay'),
        amount: decimal(6).optional().describe('Amount to pay; omit for the full balance'),
        reason: z.string().max(500).optional().describe('Why this should be paid, shown to the approver'),
      },
    },
    async (args) => tools.requestPayment(args),
  );

  server.registerTool(
    'get_payment_request',
    {
      description: 'Check whether a payment request has been approved, rejected, executed or has expired.',
      inputSchema: { id: z.string().uuid() },
      annotations: { readOnlyHint: true },
    },
    async (args) => tools.getPaymentRequest(args),
  );

  return server;
}
