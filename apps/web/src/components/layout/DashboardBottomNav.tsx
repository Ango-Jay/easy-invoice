'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '../../lib/cn';
import { isNavActive, NAV_ITEMS, type NavItem } from './nav-items';
import { usePendingApprovals } from './use-pending-approvals';

/** Zap's floating pill nav for small screens, with "New invoice" as the centre action. */
export function DashboardBottomNav() {
  const pathname = usePathname();
  const pending = usePendingApprovals();
  const create = NAV_ITEMS.create;
  const CreateIcon = create.Icon;

  return (
    <nav
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center p-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:hidden"
      aria-label="Primary"
    >
      <div className="pointer-events-auto flex h-16 w-full max-w-sm items-center justify-between gap-1 rounded-full border border-border-subtle bg-surface-secondary/80 px-3 py-1.5 shadow-[0px_4px_16px_0px_#00000024] backdrop-blur-sm">
        <SideNavLink item={NAV_ITEMS.invoices} pathname={pathname} />
        <Link
          href={create.to}
          aria-current={isNavActive(pathname, create) ? 'page' : undefined}
          className="flex h-12 min-w-[4.75rem] shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl bg-accent-action px-3 text-white shadow-lg transition-opacity hover:opacity-90"
        >
          <CreateIcon className="size-5" strokeWidth={1.75} aria-hidden />
          <span className="text-[11px] font-medium leading-none">{create.label}</span>
        </Link>
        <SideNavLink item={NAV_ITEMS.approvals} pathname={pathname} badge={pending} />
        <SideNavLink item={NAV_ITEMS.settings} pathname={pathname} />
      </div>
    </nav>
  );
}

function SideNavLink({ item, pathname, badge = 0 }: { item: NavItem; pathname: string; badge?: number }) {
  const active = isNavActive(pathname, item);
  const Icon = item.Icon;
  return (
    <Link
      href={item.to}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'relative flex min-w-[3.75rem] shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1.5 transition-colors',
        active ? 'bg-surface-muted text-accent-action' : 'text-text-muted hover:bg-surface-muted hover:text-text-primary',
      )}
    >
      <Icon className="size-5" strokeWidth={1.75} aria-hidden />
      <span className="text-[11px] font-medium leading-none">{item.label}</span>
      {badge > 0 ? (
        <span className="absolute right-1 top-0.5 rounded-full bg-status-danger px-1 text-[10px] font-semibold text-white">
          {badge}
        </span>
      ) : null}
    </Link>
  );
}
