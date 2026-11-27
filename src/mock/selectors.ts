/** Read-only derivations over store data. Components call these; nothing is hard-coded in components. */
import type { Cents, Invoice, Issue, MeterReading, Payment, Tenancy, Unit, User } from '@/domain/types';
import type { SeedData } from './seed';
import { arrearsBefore, balance, previewAllocation, settle, type TenancyLedger } from '@/domain/ledger';
import { kpis } from '@/domain/kpis';
import { addMonths, dateKey, eatHour, monthKey } from '@/domain/format';
import { slaDueAt } from '@/domain/sla';

export type Data = SeedData & { now: string };

export function ledgerFor(d: Pick<Data, 'invoices' | 'charges' | 'credits' | 'payments'>, tenancyId: string): TenancyLedger {
  return {
    invoices: d.invoices.filter((i) => i.tenancyId === tenancyId),
    charges: d.charges.filter((c) => c.tenancyId === tenancyId),
    credits: d.credits.filter((c) => c.tenancyId === tenancyId),
    payments: d.payments.filter((p) => p.tenancyId === tenancyId),
  };
}
export const tenancyBalance = (d: Data, tenancyId: string) => balance(ledgerFor(d, tenancyId));
export const userById = (d: Pick<Data, 'users'>, id?: string) => d.users.find((u) => u.id === id);
export const userName = (d: Pick<Data, 'users'>, id?: string) => (id === 'System' ? 'System' : userById(d, id)?.name ?? '—');
export const unitById = (d: Pick<Data, 'units'>, id?: string | null) => d.units.find((u) => u.id === id);
export const currentRent = (u: Unit, onDate = '9999-12-31'): Cents => {
  const rates = u.rentHistory.filter((r) => r.effectiveFrom <= onDate).sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
  return (rates[rates.length - 1] ?? u.rentHistory[0]).amount;
};
export const chargeRate = (d: Data, id: string, onDate: string): Cents => {
  const ct = d.chargeTypes.find((c) => c.id === id)!;
  const v = ct.versions.filter((x) => x.effectiveFrom <= onDate).sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
  return (v[v.length - 1] ?? ct.versions[0]).rate;
};

/** The tenancy that currently "holds" a unit: active first, then reserved/pending. */
export function tenancyForUnit(d: Data, unitId: string, statuses: Tenancy['status'][] = ['active']): Tenancy | undefined {
  return d.tenancies.find((t) => t.unitId === unitId && statuses.includes(t.status));
}
export function tenancyForUser(d: Data, userId: string): Tenancy | undefined {
  return d.tenancies.find((t) => t.tenantId === userId && t.status === 'active')
    ?? d.tenancies.find((t) => t.tenantId === userId && ['reserved', 'pending'].includes(t.status));
}

export type UnitStatus = 'paid' | 'partial' | 'unpaid' | 'overdue' | 'awaiting' | 'vacant' | 'reserved' | 'pending';

export function currentMonth(d: Data) { return monthKey(d.now); }

/** Status of a unit for a billing month, as shown on the unit grid. */
export function unitStatus(d: Data, unitId: string, month = currentMonth(d)): UnitStatus {
  const t = tenancyForUnit(d, unitId);
  if (!t) {
    if (tenancyForUnit(d, unitId, ['reserved'])) return 'reserved';
    if (tenancyForUnit(d, unitId, ['pending'])) return 'pending';
    return 'vacant';
  }
  const L = ledgerFor(d, t.id);
  if (L.payments.some((p) => p.status === 'submitted')) return 'awaiting';
  const s = settle(L);
  const monthInv = new Set(L.invoices.filter((i) => i.month === month).map((i) => i.id));
  const lines = s.lines.filter((l) => l.charge.invoiceId && monthInv.has(l.charge.invoiceId));
  const due = lines.reduce((a, l) => a + l.charge.amount, 0);
  const paid = lines.reduce((a, l) => a + l.paid, 0);
  const arrears = arrearsBefore(L, month);
  const pastGrace = eatHour(d.now).d > d.settings.graceDay && monthKey(d.now) === month;
  if (due > 0 && paid >= due && arrears <= 0) return 'paid';
  if (arrears > 0) return 'overdue';
  if (paid > 0) return 'partial';
  if (due === 0) return 'paid';
  return pastGrace ? 'overdue' : 'unpaid';
}

export function propertyKpis(d: Data, month = currentMonth(d), propertyId = 'prop-rock') { return kpis(d, propertyId, month); }

export function collectionSeries(d: Data, endMonth = currentMonth(d)) {
  const out: { month: string; rate: number }[] = [];
  for (let i = 11; i >= 0; i--) {
    const m = addMonths(endMonth, -i);
    const hist = d.collectionHistory.find((h) => h.month === m);
    if (hist) { out.push(hist); continue; }
    const k = propertyKpis(d, m);
    out.push({ month: m, rate: k.expected ? k.rate : 0 });
  }
  return out;
}

export interface TenantSummary {
  tenancy: Tenancy; unit: Unit; user: User; balance: Cents; awaiting: Cents; toPay: Cents; credit: Cents;
  status: UnitStatus; lastPayment?: Payment; latestInvoice?: Invoice;
}
export function tenantSummary(d: Data, userId: string): TenantSummary | undefined {
  const tenancy = tenancyForUser(d, userId);
  if (!tenancy) return undefined;
  const L = ledgerFor(d, tenancy.id);
  const bal = balance(L);
  const awaiting = L.payments.filter((p) => p.status === 'submitted').reduce((a, p) => a + p.amount, 0);
  const lastPayment = [...L.payments].sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))[0];
  const latestInvoice = [...L.invoices].sort((a, b) => b.issuedAt.localeCompare(a.issuedAt))[0];
  return {
    tenancy, unit: unitById(d, tenancy.unitId)!, user: userById(d, userId)!, balance: bal, awaiting,
    toPay: Math.max(0, bal - awaiting), credit: bal < 0 ? -bal : 0, status: unitStatus(d, tenancy.unitId), lastPayment, latestInvoice,
  };
}

export const verifyQueue = (d: Data) => d.payments.filter((p) => p.status === 'submitted').sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));
export const allocationPreview = (d: Data, p: Payment) => previewAllocation(p.amount, ledgerFor(d, p.tenancyId));

export function arrearsList(d: Data, month = currentMonth(d)) {
  return d.tenancies.filter((t) => t.status === 'active').map((t) => {
    const L = ledgerFor(d, t.id);
    return { tenancy: t, unit: unitById(d, t.unitId)!, user: userById(d, t.tenantId)!, arrears: arrearsBefore(L, month), balance: balance(L) };
  }).filter((x) => x.arrears > 0).sort((a, b) => b.arrears - a.arrears);
}

export const openIssues = (d: Data) => d.issues.filter((i) => !['resolved', 'closed'].includes(i.status));
export const issueSlaDue = (d: Data, i: Issue) => slaDueAt(i, d.settings.slaUrgentHours, d.settings.slaNormalHours);
export const sortIssuesEscalatedFirst = (xs: Issue[]) => [...xs].sort((a, b) => Number(!!b.escalatedAt) - Number(!!a.escalatedAt) || (a.priority === 'Urgent' ? -1 : 0) - (b.priority === 'Urgent' ? -1 : 0) || b.createdAt.localeCompare(a.createdAt));
export const issueLocation = (d: Data, i: Issue) => (i.unitId ? unitById(d, i.unitId)!.code : 'Common area');

/** Readings round: from the 24th, readings belong to next month's bill. */
export function currentRound(d: Data) {
  const p = eatHour(d.now); const m = monthKey(d.now);
  return p.d >= 24 ? addMonths(m, 1) : m;
}
export type ReadingRowStatus = 'Not done' | 'Pending tenant' | 'Accepted' | 'Disputed' | 'Re-read requested';
export function readingFor(d: Data, unitId: string, round = currentRound(d)): MeterReading | undefined {
  return d.readings.filter((r) => r.unitId === unitId && r.round === round && !r.superseded).sort((a, b) => b.capturedAt.localeCompare(a.capturedAt))[0];
}
export function readingRowStatus(r?: MeterReading): ReadingRowStatus {
  if (!r) return 'Not done';
  return r.status === 'pending' ? 'Pending tenant' : r.status === 'accepted' ? 'Accepted' : r.status === 'disputed' ? 'Disputed' : 'Re-read requested';
}
export function lastReadingValue(d: Data, unitId: string, beforeRound = currentRound(d)): number {
  const rs = d.readings.filter((r) => r.unitId === unitId && r.round < beforeRound && !r.superseded && r.status === 'accepted').sort((a, b) => b.round.localeCompare(a.round));
  return rs[0]?.current ?? 0;
}
export function avgConsumption(d: Data, unitId: string): number {
  const rs = d.readings.filter((r) => r.unitId === unitId && r.status === 'accepted' && !r.superseded).slice(-6);
  if (!rs.length) return 5;
  return rs.reduce((a, r) => a + (r.current - r.previous), 0) / rs.length;
}
export const pendingReadingForUnit = (d: Data, unitId: string) => d.readings.find((r) => r.unitId === unitId && r.status === 'pending' && !r.superseded);

export interface StatementRow { date: string; description: string; charge: Cents; paid: Cents; balance: Cents; ref?: string; kind: string }
export function statementRows(d: Data, tenancyId: string): StatementRow[] {
  const L = ledgerFor(d, tenancyId);
  const rows: Omit<StatementRow, 'balance'>[] = [];
  for (const c of L.charges) {
    const inv = L.invoices.find((i) => i.id === c.invoiceId);
    rows.push({ date: c.date, description: `${c.description}${inv ? ` (${inv.number})` : ''}`, charge: c.amount, paid: 0, kind: c.category });
  }
  for (const c of L.credits) rows.push({ date: c.date, description: `${c.kind === 'waiver' ? 'Waiver' : c.kind === 'deposit-applied' ? 'Deposit applied' : 'Credit note'}: ${c.reason}`, charge: 0, paid: c.amount, kind: 'credit' });
  for (const p of L.payments.filter((p) => p.status === 'verified')) rows.push({ date: p.verifiedAt!, description: `Payment ${p.code}${p.reversed ? ' (reversed)' : ''}`, charge: 0, paid: p.amount, ref: p.receiptNo, kind: 'payment' });
  rows.sort((a, b) => a.date.localeCompare(b.date) || (a.charge ? -1 : 1));
  let bal = 0;
  return rows.map((r) => { bal += r.charge - r.paid; return { ...r, balance: bal }; });
}
export const todayKey = (d: Data) => dateKey(d.now);
