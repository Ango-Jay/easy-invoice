'use client';

import { LogOut, Receipt } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useSession, useSignOut } from '../../features/auth/use-session';
import { cn } from '../../lib/cn';
import { shortAddress } from '../../lib/format';
import { ROUTES } from '../../lib/routes';
import { isNavActive, NAV_ITEMS } from './nav-items';
import { usePendingApprovals } from './use-pending-approvals';

const DESKTOP_NAV = [NAV_ITEMS.invoices, NAV_ITEMS.approvals, NAV_ITEMS.settings];

export function Header() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const signOut = useSignOut();
  const pending = usePendingApprovals();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 border-b border-border-subtle bg-surface-secondary/90 px-4 backdrop-blur-sm md:px-6">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4">
        <Link href={ROUTES.invoices} className="flex items-center gap-2 font-semibold">
          <span className="flex size-8 items-center justify-center rounded-xl bg-accent-action text-white">
            <Receipt className="size-4" aria-hidden />
          </span>
          EasyFast Invoice
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {DESKTOP_NAV.map((item) => {
            const active = isNavActive(pathname, item);
            return (
              <Link
                key={item.to}
                href={item.to}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative rounded-xl px-3 py-2 text-sm font-medium transition-colors',
                  active ? 'bg-surface-muted text-accent-action' : 'text-text-muted hover:bg-surface-muted hover:text-text-primary',
                )}
              >
                {item.label}
                {item.to === ROUTES.approvals && pending > 0 ? (
                  <span className="ml-1.5 rounded-full bg-status-danger px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    {pending}
                  </span>
                ) : null}
              </Link>
            );
          })}
          <Link
            href={ROUTES.newInvoice}
            className="ml-2 rounded-xl bg-accent-action px-3 py-2 text-sm font-medium text-white transition hover:bg-accent-action-hover"
          >
            New invoice
          </Link>
        </nav>

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
            className="flex items-center gap-2 rounded-full border border-border-subtle px-3 py-1.5 font-mono text-xs transition-colors hover:bg-surface-muted"
          >
            <span className="size-2 rounded-full bg-status-success" aria-hidden />
            {session ? shortAddress(session.address) : '…'}
          </button>
          {menuOpen ? (
            <div
              role="menu"
              className="absolute right-0 mt-2 w-64 overflow-hidden rounded-2xl border border-border-subtle bg-surface-card shadow-lg"
            >
              {session ? (
                <div className="space-y-1 border-b border-border-subtle px-4 py-3 text-xs">
                  <p className="text-text-muted">Signed in as</p>
                  <p className="break-all font-mono">{session.address}</p>
                </div>
              ) : null}
              <button
                type="button"
                role="menuitem"
                onClick={() => signOut.mutate()}
                className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm text-status-danger transition-colors hover:bg-surface-muted"
              >
                <LogOut className="size-4" aria-hidden />
                Sign out
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
