import type {
  InvoiceDetail,
  InvoiceSummary,
  Paginated,
  ReconciliationReport,
} from '@easyfast-invoice/shared-types';
import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import type { AuthenticatedRequest } from '../auth/auth.types';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { RenderedInvoice } from './contracts/invoice-renderer';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { RenderDocumentQueryDto, UpdateInvoiceTemplateDto } from './dto/invoice-template.dto';
import { ListInvoicesQueryDto } from './dto/list-invoices.query.dto';
import { InvoicesService } from './invoices.service';

@Controller('invoices')
@UseGuards(JwtAuthGuard)
export class InvoicesController {
  constructor(private readonly invoicesService: InvoicesService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Body() dto: CreateInvoiceDto, @Req() req: AuthenticatedRequest): Promise<InvoiceDetail> {
    return this.invoicesService.create(dto, `operator:${req.user.address}`);
  }

  @Get()
  list(@Query() query: ListInvoicesQueryDto): Promise<Paginated<InvoiceSummary>> {
    return this.invoicesService.list(query);
  }

  @Get(':ref')
  get(@Param('ref') ref: string): Promise<InvoiceDetail> {
    return this.invoicesService.get(ref);
  }

  @Get(':ref/reconciliation')
  reconcile(@Param('ref') ref: string): Promise<ReconciliationReport> {
    return this.invoicesService.reconcile(ref);
  }

  @Post(':ref/cancel')
  @HttpCode(HttpStatus.OK)
  cancel(@Param('ref') ref: string, @Req() req: AuthenticatedRequest): Promise<InvoiceDetail> {
    return this.invoicesService.cancel(ref, `operator:${req.user.address}`);
  }

  /** Render an unsaved invoice with the chosen template. Nothing is issued or stored. */
  @Post('preview')
  @HttpCode(HttpStatus.OK)
  async preview(@Body() dto: CreateInvoiceDto, @Res() res: Response): Promise<void> {
    sendDocument(res, await this.invoicesService.previewDocument(dto));
  }

  @Patch(':ref/template')
  setTemplate(
    @Param('ref') ref: string,
    @Body() dto: UpdateInvoiceTemplateDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<InvoiceDetail> {
    return this.invoicesService.setTemplate(ref, dto.templateId, `operator:${req.user.address}`);
  }

  @Get(':ref/document')
  async document(@Param('ref') ref: string, @Query() query: RenderDocumentQueryDto, @Res() res: Response): Promise<void> {
    sendDocument(res, await this.invoicesService.renderDocument(ref, query.template));
  }
}

function sendDocument(res: Response, rendered: RenderedInvoice): void {
  res
    .status(HttpStatus.OK)
    .setHeader('Content-Type', rendered.contentType)
    // The document is self-contained: forbid scripts and external loads.
    .setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'self'")
    .send(rendered.body);
}
