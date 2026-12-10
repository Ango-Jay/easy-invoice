import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHeader } from '../../../components/layout/DashboardShell';
import { buttonClasses } from '../../../components/ui/button-styles';
import { InvoiceList } from '../../../features/invoices/InvoiceList';
import { ROUTES } from '../../../lib/routes';

export const metadata: Metadata = { title: 'Invoices' };

export default function InvoicesPage() {
  return (
    <>
      <PageHeader
        title="Invoices"
        description="Amounts and status are read live from the chain."
        action={
          <Link href={ROUTES.newInvoice} className={buttonClasses({ className: 'hidden md:inline-flex' })}>
            New invoice
          </Link>
        }
      />
      <InvoiceList />
    </>
  );
}
