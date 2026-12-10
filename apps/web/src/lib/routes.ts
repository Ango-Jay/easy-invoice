export const ROUTES = {
  signIn: '/sign-in',
  invoices: '/dashboard/invoices',
  newInvoice: '/dashboard/invoices/new',
  invoice: (id: string) => `/dashboard/invoices/${id}`,
  approvals: '/dashboard/approvals',
  settings: '/dashboard/settings',
} as const;
