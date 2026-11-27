import * as React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { ArrowLeft, Bell, WifiOff, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useStore } from '@/mock/store';
import { useMe } from '@/components/hooks';
import { t } from '@/strings';
import { PageSkeleton, useFakeLoading } from '@/components/ui/skeleton';

export interface TabDef { to: string; label: string; icon: LucideIcon; badge?: number }

export function MobileScreen({ title, back, children, actions, tabs, loadingKey, subtitle }: {
  title: string; back?: string | true; children: React.ReactNode; actions?: React.ReactNode; tabs?: TabDef[]; loadingKey?: string; subtitle?: string;
}) {
  const nav = useNavigate();
  const loading = useFakeLoading(loadingKey ?? title);
  const online = useStore((s) => s.online);
  const outbox = useStore((s) => s.outbox.length);
  const me = useMe();
  const unread = useStore((s) => s.notifications.filter((n) => n.userId === me.userId && !n.read).length);
  const notifPath = me.role === 'tenant' ? '/m/t/notifications' : me.role === 'caretaker' ? '/m/c/notifications' : '/m/l/notifications';
  return (
    <div className="flex h-full flex-col bg-page">
      <header className="sticky top-0 z-20 flex min-h-[56px] items-center gap-2 border-b border-slate-200 bg-white px-3">
        {back && (
          <button onClick={() => (back === true ? nav(-1) : nav(back))} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand" aria-label="Back">
            <ArrowLeft className="h-5 w-5" />
          </button>
        )}
        <div className="min-w-0 flex-1 py-2">
          <h1 className="truncate text-lg font-semibold text-slate-900">{title}</h1>
          {subtitle && <p className="truncate text-xs text-slate-600">{subtitle}</p>}
        </div>
        {actions}
        <button onClick={() => nav(notifPath)} className="relative flex h-11 w-11 items-center justify-center rounded-full hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand" aria-label={`Notifications, ${unread} unread`}>
          <Bell className="h-5 w-5" />
          {unread > 0 && <span className="absolute right-1.5 top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-bold text-white">{unread}</span>}
        </button>
      </header>
      {!online && (
        <div className="flex items-center gap-2 bg-amber-100 px-4 py-2 text-sm font-medium text-amber-900" role="status">
          <WifiOff className="h-4 w-4" aria-hidden />{me.role === 'caretaker' ? t.offline.banner(outbox) : "You're offline"}
        </div>
      )}
      <main className="flex-1 overflow-y-auto px-4 py-4 pb-24">{loading ? <PageSkeleton /> : <div className="flex flex-col gap-4">{children}</div>}</main>
      {tabs && <TabBar tabs={tabs} />}
    </div>
  );
}

function TabBar({ tabs }: { tabs: TabDef[] }) {
  return (
    <nav className="absolute inset-x-0 bottom-0 z-20 grid border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)]" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }} aria-label="Main">
      {tabs.map((tb) => (
        <NavLink key={tb.to} to={tb.to} className={({ isActive }) => cn('relative flex min-h-[60px] flex-col items-center justify-center gap-0.5 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand', isActive ? 'text-brand' : 'text-slate-600')}>
          <tb.icon className="h-6 w-6" aria-hidden />
          {tb.label}
          {!!tb.badge && <span className="absolute right-[22%] top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-bold text-white" aria-label={`${tb.badge} pending`}>{tb.badge}</span>}
        </NavLink>
      ))}
    </nav>
  );
}

export function ListButton({ icon: Icon, label, sub, onClick, right, danger }: { icon?: LucideIcon; label: React.ReactNode; sub?: React.ReactNode; onClick?: () => void; right?: React.ReactNode; danger?: boolean }) {
  return (
    <button onClick={onClick} className="flex min-h-[56px] w-full items-center gap-3 rounded-xl bg-white px-4 py-3 text-left shadow-sm ring-1 ring-slate-200 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
      {Icon && <Icon className={cn('h-5 w-5 shrink-0', danger ? 'text-red-600' : 'text-brand')} aria-hidden />}
      <span className="min-w-0 flex-1"><span className={cn('block font-medium', danger ? 'text-red-700' : 'text-slate-900')}>{label}</span>{sub && <span className="block text-sm text-slate-600">{sub}</span>}</span>
      {right}
    </button>
  );
}
