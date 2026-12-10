import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { THEME_BOOT_SCRIPT, THEME_COLOR_LIGHT } from '../features/theme';
import { AppProviders } from '../providers/AppProviders';
import './global.css';

export const metadata: Metadata = {
  title: { default: 'EasyFast Invoice', template: '%s · EasyFast Invoice' },
  description: 'Issue on-chain invoices, get paid in stablecoins, and let agents help under your approval.',
};

export const viewport: Viewport = {
  themeColor: THEME_COLOR_LIGHT,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Sets html.dark before first paint so there is no light flash. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
