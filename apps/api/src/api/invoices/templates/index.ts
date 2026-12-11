import type { InvoiceTemplateId } from '@easyfast-invoice/shared-types';
import { bannerTemplate } from './banner.template';
import { centeredTemplate } from './centered.template';
import { minimalTemplate } from './minimal.template';
import { noirTemplate } from './noir.template';
import { pastelTemplate } from './pastel.template';
import { sidebarTemplate } from './sidebar.template';
import type { InvoiceView } from './view-model';

export type InvoiceTemplate = (view: InvoiceView) => string;

/** One renderer per id in shared-types' INVOICE_TEMPLATES; the Record type makes a missing one a compile error. */
export const INVOICE_TEMPLATE_RENDERERS: Record<InvoiceTemplateId, InvoiceTemplate> = {
  minimal: minimalTemplate,
  sidebar: sidebarTemplate,
  centered: centeredTemplate,
  banner: bannerTemplate,
  noir: noirTemplate,
  pastel: pastelTemplate,
};

export { buildInvoiceView, escapeHtml, type InvoiceView } from './view-model';
