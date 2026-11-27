import * as React from 'react';
import { AlertCircle, CheckCircle2, CircleDashed, Clock, DoorOpen, Hourglass, Lock, ShieldAlert, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { fmtKES, fmtDateTime } from '@/domain/format';
import type { UnitStatus } from '@/mock/selectors';
import { t } from '@/strings';
import { Card } from './ui/card';
import { Button } from './ui/button';
import { Tooltip } from './ui/tooltip';
import type { Cents } from '@/domain/types';

/** Half-circle icon for "Partial". */
const HalfCircle: LucideIcon = React.forwardRef<SVGSVGElement, any>(({ className, ...p }, ref) => (
  <svg ref={ref} viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} {...p}><circle cx="12" cy="12" r="9" /><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" /></svg>
)) as any;

export const STATUS_META: Record<UnitStatus, { label: string; color: string; bg: string; border: string; icon: LucideIcon; text: string }> = {
  paid: { label: t.status.paid, color: '#16A34A', bg: 'bg-green-50', border: 'border-green-600', text: 'text-green-800', icon: CheckCircle2 },
  partial: { label: t.status.partial, color: '#D97706', bg: 'bg-amber-50', border: 'border-amber-600', text: 'text-amber-800', icon: HalfCircle },
  unpaid: { label: t.status.unpaid, color: '#DC2626', bg: 'bg-red-50', border: 'border-red-600', text: 'text-red-800', icon: AlertCircle },
  overdue: { label: t.status.overdue, color: '#DC2626', bg: 'bg-red-50', border: 'border-red-600', text: 'text-red-800', icon: AlertCircle },
  awaiting: { label: t.status.awaiting, color: '#2563EB', bg: 'bg-white', border: 'border-blue-600 border-dashed', text: 'text-blue-700', icon: Clock },
  vacant: { label: t.status.vacant, color: '#94A3B8', bg: 'bg-slate-100', border: 'border-slate-400', text: 'text-slate-600', icon: DoorOpen },
  reserved: { label: t.status.reserved, color: '#94A3B8', bg: 'bg-slate-100', border: 'border-slate-400', text: 'text-slate-600', icon: DoorOpen },
  pending: { label: t.status.pending, color: '#94A3B8', bg: 'bg-slate-100', border: 'border-slate-400 border-dashed', text: 'text-slate-600', icon: Hourglass },
};

export function StatusChip({ status, className, label }: { status: UnitStatus; className?: string; label?: string }) {
  const m = STATUS_META[status]; const Icon = m.icon;
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold whitespace-nowrap', m.bg, m.border, m.text, className)}>
      <Icon className="h-3.5 w-3.5" aria-hidden />{label ?? m.label}
    </span>
  );
}
export function MoneyText({ cents, className, sign }: { cents: Cents; className?: string; sign?: boolean }) {
  return <span className={cn('tabular-nums whitespace-nowrap', className)}>{fmtKES(cents, { sign })}</span>;
}

export function KpiCard({ label, value, sub, tone, icon: Icon }: { label: string; value: React.ReactNode; sub?: React.ReactNode; tone?: 'green' | 'red' | 'amber' | 'brand'; icon?: LucideIcon }) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between text-sm text-slate-600"><span>{label}</span>{Icon && <Icon className={cn('h-4 w-4', tone === 'green' ? 'text-green-600' : tone === 'red' ? 'text-red-600' : tone === 'amber' ? 'text-amber-600' : 'text-brand')} aria-hidden />}</div>
      <div className="mt-1 whitespace-nowrap text-lg font-bold tabular-nums text-slate-900 md:text-2xl">{value}</div>
      {sub && <div className="mt-1 text-xs text-slate-600">{sub}</div>}
    </Card>
  );
}

export function UnitGrid({ units, onSelect, compact, showLegend = true }: { units: { id: string; code: string; status: UnitStatus; sub?: string }[]; onSelect?: (id: string) => void; compact?: boolean; showLegend?: boolean }) {
  return (
    <div className="flex flex-col gap-3">
      <div className={cn('grid gap-2', compact ? 'grid-cols-5 sm:grid-cols-6' : 'grid-cols-4 sm:grid-cols-6 lg:grid-cols-8 xl:grid-cols-11')} role="list" aria-label="Units">
        {units.map((u) => {
          const m = STATUS_META[u.status]; const Icon = m.icon;
          return (
            <div key={u.id} role="listitem" className="flex"><button onClick={onSelect ? () => onSelect(u.id) : undefined} aria-label={`${u.code}: ${m.label}`}
              className={cn('flex min-h-[56px] w-full flex-col items-center justify-center rounded-lg border-2 px-1 py-1.5 text-center transition hover:shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-1', m.bg, m.border)}>
              <span className="text-sm font-bold text-slate-900">{u.code}</span>
              <span className={cn('flex items-center gap-0.5 text-[10px] font-semibold leading-tight', m.text)}><Icon className="h-3 w-3" aria-hidden />{m.label.split(' ')[0]}</span>
            </button></div>
          );
        })}
      </div>
      {showLegend && <Legend />}
    </div>
  );
}
export function Legend() {
  const items: UnitStatus[] = ['paid', 'partial', 'unpaid', 'awaiting', 'vacant'];
  return (
    <div className="flex flex-wrap gap-2 text-xs" aria-label="Legend">
      {items.map((s) => <StatusChip key={s} status={s} label={s === 'unpaid' ? 'Unpaid / Overdue' : undefined} />)}
    </div>
  );
}

export function Timeline({ events, nameOf }: { events: { at: string; by: string; type: string; note?: string; photo?: string }[]; nameOf: (id: string) => string }) {
  return (
    <ol className="relative ml-2 border-l-2 border-slate-200">
      {events.map((e, i) => (
        <li key={i} className="mb-4 ml-4">
          <span className={cn('absolute -left-[7px] mt-1.5 h-3 w-3 rounded-full border-2 border-white', /Escalat/.test(e.type) ? 'bg-red-600' : /resolved|confirmed|Closed/i.test(e.type) ? 'bg-green-600' : 'bg-brand')} aria-hidden />
          <p className="text-sm font-semibold text-slate-900">{e.type}</p>
          <p className="text-xs text-slate-500">{fmtDateTime(e.at)} · {nameOf(e.by)}</p>
          {e.note && <p className="mt-1 text-sm text-slate-700">{e.note}</p>}
          {e.photo && <img src={e.photo} alt="Attached photo" className="mt-2 h-20 w-20 rounded-lg object-cover" />}
        </li>
      ))}
    </ol>
  );
}

export function EmptyState({ icon: Icon = CircleDashed, title, body, action }: { icon?: LucideIcon; title: string; body: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
      <Icon className="h-8 w-8 text-slate-400" aria-hidden />
      <p className="font-semibold text-slate-800">{title}</p>
      <p className="max-w-sm text-sm text-slate-600">{body}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function CaretakerLock({ className }: { className?: string }) {
  return (
    <Tooltip content={t.caretakerLock}>
      <span tabIndex={0} className={cn('inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand', className)} aria-label={t.caretakerLock}>
        <Lock className="h-3.5 w-3.5" aria-hidden />View only
      </span>
    </Tooltip>
  );
}
export function NeverDeletedNote() {
  return <p className="flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-600"><ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden />{t.neverDeleted}</p>;
}

/** Placeholder meter photo, drawn as SVG so it works offline and in the artifact viewer. */
export function MeterPhoto({ value, src, className }: { value: number; src?: string; className?: string }) {
  if (src && src.startsWith('data:')) return <img src={src} alt={`Meter photo showing ${value}`} className={cn('rounded-xl object-cover', className)} />;
  const digits = value.toFixed(1).padStart(7, '0');
  return (
    <svg viewBox="0 0 240 150" role="img" aria-label={`Meter photo showing ${value}`} className={cn('rounded-xl bg-slate-700', className)}>
      <rect width="240" height="150" fill="#334155" />
      <circle cx="120" cy="80" r="62" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="6" />
      <rect x="62" y="62" width="116" height="30" rx="4" fill="#0f172a" />
      {digits.split('').map((ch, i) => <text key={i} x={70 + i * 15.5} y="84" fill={i >= 5 ? '#f87171' : '#f8fafc'} fontFamily="monospace" fontSize="20" fontWeight="bold">{ch}</text>)}
      <text x="120" y="118" textAnchor="middle" fontSize="10" fill="#475569">m³ · placeholder photo</text>
    </svg>
  );
}

export function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return <div className="flex items-center justify-between gap-2"><h2 className="text-base font-semibold text-slate-900">{children}</h2>{action}</div>;
}
export function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="flex items-baseline justify-between gap-3 py-1.5 text-sm"><span className="text-slate-600">{label}</span><span className="text-right font-medium text-slate-900">{children}</span></div>;
}
export { Button };
