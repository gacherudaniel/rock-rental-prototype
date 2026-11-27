import type { Cents, Charge, Credit, Invoice, Payment, Tenancy, Unit } from './types';
import { settle } from './ledger';

export interface KpiInput { units: Unit[]; tenancies: Tenancy[]; invoices: Invoice[]; charges: Charge[]; credits: Credit[]; payments: Payment[] }
export interface Kpis { expected: Cents; collected: Cents; outstanding: Cents; rate: number }

/**
 * One function for the dashboard, reports and the monthly summary.
 * Expected = all charges on the month's invoices (deposits excluded — they are held, not income).
 * Collected = the part of those charges settled by verified payments or credit, oldest bill first.
 */
export function kpis(data: KpiInput, propertyId: string, month: string): Kpis {
  const unitIds = new Set(data.units.filter((u) => u.propertyId === propertyId).map((u) => u.id));
  let expected = 0, collected = 0;
  for (const t of data.tenancies) {
    if (!unitIds.has(t.unitId)) continue;
    const invoices = data.invoices.filter((i) => i.tenancyId === t.id);
    const monthInv = new Set(invoices.filter((i) => i.month === month).map((i) => i.id));
    if (monthInv.size === 0) continue;
    const s = settle({
      invoices, charges: data.charges.filter((c) => c.tenancyId === t.id),
      credits: data.credits.filter((c) => c.tenancyId === t.id), payments: data.payments.filter((p) => p.tenancyId === t.id),
    });
    for (const l of s.lines) {
      if (!l.charge.invoiceId || !monthInv.has(l.charge.invoiceId) || l.charge.category === 'deposit') continue;
      expected += l.charge.amount; collected += l.paid;
    }
  }
  const outstanding = expected - collected;
  return { expected, collected, outstanding, rate: expected ? Math.round((collected / expected) * 1000) / 10 : 0 };
}
