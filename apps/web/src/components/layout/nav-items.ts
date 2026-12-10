import { FilePlus2, FileText, Inbox, Settings, type LucideIcon } from 'lucide-react';
import { ROUTES } from '../../lib/routes';

export type NavItem = { to: string; label: string; Icon: LucideIcon; end?: boolean };

export const NAV_ITEMS = {
  invoices: { to: ROUTES.invoices, label: 'Invoices', Icon: FileText },
  create: { to: ROUTES.newInvoice, label: 'New', Icon: FilePlus2, end: true },
  approvals: { to: ROUTES.approvals, label: 'Approvals', Icon: Inbox },
  settings: { to: ROUTES.settings, label: 'Settings', Icon: Settings },
} satisfies Record<string, NavItem>;

export function isNavActive(pathname: string, item: NavItem): boolean {
  if (item.end) return pathname === item.to;
  if (item.to === ROUTES.invoices && pathname === ROUTES.newInvoice) return false;
  return pathname === item.to || pathname.startsWith(`${item.to}/`);
}
