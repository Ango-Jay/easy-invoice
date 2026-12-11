import { INVOICE_TEMPLATE_IDS, type InvoiceTemplateId, type UpdateInvoiceTemplateRequest } from '@easyfast-invoice/shared-types';
import { IsIn, IsOptional } from 'class-validator';

export class UpdateInvoiceTemplateDto implements UpdateInvoiceTemplateRequest {
  @IsIn(INVOICE_TEMPLATE_IDS)
  templateId!: InvoiceTemplateId;
}

export class RenderDocumentQueryDto {
  /** Render with this template instead of the saved one, without saving it. */
  @IsOptional()
  @IsIn(INVOICE_TEMPLATE_IDS)
  template?: InvoiceTemplateId;
}
