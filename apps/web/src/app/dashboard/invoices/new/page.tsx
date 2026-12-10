import type { Metadata } from 'next';
import { PageHeader } from '../../../../components/layout/DashboardShell';
import { InvoiceForm } from '../../../../features/invoices/InvoiceForm';

export const metadata: Metadata = { title: 'New invoice' };

export default function NewInvoicePage() {
  return (
    <>
      <PageHeader
        title="New invoice"
        description="The amount and a hash of these details are recorded on-chain when you issue it."
      />
      <InvoiceForm />
    </>
  );
}
