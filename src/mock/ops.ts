/** Small mutation helpers used by the store and the demo clock. They operate on an immer draft. */
import type { Charge, MeterReading, Role } from '@/domain/types';
import type { Data } from './selectors';
import { currentRent, chargeRate, tenancyForUnit, unitById, userName } from './selectors';

export interface ToastItem { id: string; kind: 'success' | 'info' | 'warning' | 'error'; title: string; description?: string; preview?: { sms?: string; email?: string; title?: string } }
export interface OutboxItem { id: string; kind: 'reading' | 'issue'; label: string; payload: any; at: string }
export interface Conflict { id: string; at: string; text: string }
export interface RoleDef { id: string; name: string; builtIn: boolean; perms: string[] }
export interface Health { lastInvoiceRun: string; lastInvoiceCount: number; failedSms: number; smsSpend: number; jobs: { name: string; lastRun: string; status: 'OK' | 'Failed' | 'Scheduled' }[] }

export type Draft = Data & {
  online: boolean; toastQueue: ToastItem[]; outbox: OutboxItem[]; conflicts: Conflict[]; conflictSimulated: boolean;
  roles: RoleDef[]; health: Health; invites: { phone: string; name: string; role: Role; at: string }[]; session: { app: 'web' | 'mobile'; role: Role; userId: string };
};

export const nid = (d: Draft, prefix: string) => `${prefix}-${++d.counters.id}`;
export function audit(d: Draft, actorId: string, action: string, record: string, before?: string, after?: string, reason?: string) {
  d.audit.unshift({ id: nid(d, 'aud'), at: d.now, actor: actorId === 'System' ? 'System' : userName(d, actorId), action, record, before, after, reason });
}
export function notify(d: Draft, userId: string, title: string, body: string, link?: string) {
  d.notifications.unshift({ id: nid(d, 'n'), userId, at: d.now, title, body, read: false, link });
}
export function sendSms(d: Draft, userId: string, kind: string, text: string) {
  const u = d.users.find((x) => x.id === userId); if (!u) return;
  d.sms.unshift({ id: nid(d, 'sms'), to: u.name, phone: u.phone, at: d.now, kind, text: text.slice(0, 160) });
  d.health.smsSpend += 100;
}
export function toast(d: Draft, kind: ToastItem['kind'], title: string, description?: string, preview?: ToastItem['preview']) {
  d.toastQueue.push({ id: nid(d, 't'), kind, title, description, preview });
}
export const landlordIds = (d: Draft) => d.memberships.filter((m) => m.role === 'landlord').map((m) => m.userId);

export const consumption = (r: Pick<MeterReading, 'previous' | 'current' | 'meterReplaced'>) =>
  Math.round((r.meterReplaced ? r.current : r.current - r.previous) * 10) / 10;

/** Accepting a reading bills it onto that round's invoice if one exists; otherwise the next invoice run picks it up. */
export function billReading(d: Draft, r: MeterReading) {
  if (r.billedChargeId) return;
  const t = tenancyForUnit(d, r.unitId, ['active']);
  if (!t) return;
  const inv = d.invoices.find((i) => i.tenancyId === t.id && i.month === r.round && i.kind === 'monthly');
  if (!inv) return;
  const m3 = consumption(r);
  const ch: Charge = { id: nid(d, 'ch'), tenancyId: t.id, invoiceId: inv.id, date: d.now, category: 'water', amount: Math.round(m3 * chargeRate(d, 'ct-water', `${r.round}-01`)), description: `Water ${m3.toFixed(1)} m³`, readingId: r.id };
  d.charges.push(ch); r.billedChargeId = ch.id;
}

export function createMonthlyInvoice(d: Draft, tenancyId: string, month: string) {
  const t = d.tenancies.find((x) => x.id === tenancyId)!;
  const unit = unitById(d, t.unitId)!;
  const issuedAt = d.now;
  const year = month.slice(0, 4);
  const inv: import('@/domain/types').Invoice = { id: nid(d, 'inv'), number: `INV-ROCK-${year}-${String(++d.counters.invoice).padStart(5, '0')}`, tenancyId, unitId: unit.id, month, issuedAt, dueAt: `${month}-01`, kind: 'monthly' };
  d.invoices.push(inv);
  for (const r of d.readings.filter((x) => x.unitId === unit.id && x.status === 'accepted' && !x.billedChargeId && !x.superseded)) {
    const m3 = consumption(r);
    const ch: Charge = { id: nid(d, 'ch'), tenancyId, invoiceId: inv.id, date: issuedAt, category: 'water', amount: Math.round(m3 * chargeRate(d, 'ct-water', `${month}-01`)), description: `Water ${m3.toFixed(1)} m³`, readingId: r.id };
    d.charges.push(ch); r.billedChargeId = ch.id;
  }
  d.charges.push({ id: nid(d, 'ch'), tenancyId, invoiceId: inv.id, date: issuedAt, category: 'garbage', amount: chargeRate(d, 'ct-garbage', `${month}-01`), description: 'Garbage' });
  d.charges.push({ id: nid(d, 'ch'), tenancyId, invoiceId: inv.id, date: issuedAt, category: 'rent', amount: currentRent(unit, `${month}-01`), description: 'Rent' });
  return inv;
}
