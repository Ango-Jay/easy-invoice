import type { Metadata } from 'next';
import './global.css';

export const metadata: Metadata = {
  title: 'EasyFast Invoice',
  description: 'Create, send and track invoices.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
