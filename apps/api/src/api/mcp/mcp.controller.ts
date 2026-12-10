import { All, Controller, ForbiddenException, HttpStatus, Req, Res, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import type { Response } from 'express';
import { AgentKeyGuard } from '../agent-keys/guards/agent-key.guard';
import type { AgentRequest } from '../agent-keys/agent-keys.types';
import { InvoicesService } from '../invoices/invoices.service';
import { PaymentRequestsService } from '../payments/payment-requests.service';
import { createInvoiceMcpServer } from './create-server';
import { isAllowedMcpOrigin } from './origin';

/**
 * Remote MCP endpoint (Streamable HTTP, stateless, JSON responses).
 * Authenticated with an agent key: `Authorization: Bearer efk_…`.
 */
@Controller('mcp')
@UseGuards(AgentKeyGuard)
export class McpController {
  private readonly allowedOrigins: string[];
  private readonly isProduction: boolean;

  constructor(
    private readonly invoices: InvoicesService,
    private readonly payments: PaymentRequestsService,
    private readonly configService: ConfigService,
  ) {
    this.allowedOrigins = configService.getOrThrow<string[]>('corsAllowedOrigins');
    this.isProduction = configService.get<string>('nodeEnv') === 'production';
  }

  @All()
  async handle(@Req() req: AgentRequest, @Res() res: Response): Promise<void> {
    if (!isAllowedMcpOrigin(req.headers.origin, this.allowedOrigins, this.isProduction)) {
      throw new ForbiddenException('Forbidden origin');
    }
    if (req.method !== 'POST') {
      // Stateless server: no SSE stream (GET) or session teardown (DELETE).
      res.status(HttpStatus.METHOD_NOT_ALLOWED).setHeader('Allow', 'POST').json({
        jsonrpc: '2.0',
        error: { code: -32000, message: 'Method not allowed.' },
        id: null,
      });
      return;
    }

    const server = createInvoiceMcpServer(
      { invoices: this.invoices, payments: this.payments },
      {
        agent: req.agent,
        tokenSymbol: this.configService.getOrThrow<string>('chain.tokenSymbol'),
        tokenDecimals: this.configService.getOrThrow<number>('chain.tokenDecimals'),
        dashboardUrl: this.configService.getOrThrow<string>('clientBaseUrl'),
      },
    );
    // Stateless + JSON: each request gets a fresh transport and server.
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    res.on('close', () => {
      void Promise.allSettled([transport.close(), server.close()]);
    });
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  }
}
