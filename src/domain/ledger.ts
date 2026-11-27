import type { Cents, Charge, Credit, Invoice, Payment } from './types';
import { allocate, type OpenLine, sortOpenLines } from './allocation';
import { monthLabel } from './format';

export interface TenancyLedger { charges: Charge[]; credits: Credit[]; payments: Payment[]; invoices: Invoice[] }

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/** A payment counts only once verified. A reversed payment still counts, because its reversal appears as a contra charge. */
export const countsAsPaid = (p: Payment) => p.status === 'verified';

/** Balance = invoice lines + debits − credits − verified payments. Submitted payments never change it. Negative = credit. */
export function balance(t: Pick<TenancyLedger, 'charges' | 'credits' | 'payments'>): Cents {
  return sum(t.charges.map((c) => c.amount)) - sum(t.credits.map((c) => c.amount)) - sum(t.payments.filter(countsAsPaid).map((p) => p.amount));
}

export function chargeLabel(c: Charge, invoices: Invoice[]): string {
  const inv = c.invoiceId ? invoices.find((i) => i.id === c.invoiceId) : undefined;
  const prefix = inv ? monthLabel(inv.month, true) : '';
  return prefix ? `${prefix} ${c.description.toLowerCase()}` : c.description;
}

function chargeDate(c: Charge, invoices: Invoice[]) {
  const inv = c.invoiceId ? invoices.find((i) => i.id === c.invoiceId) : undefined;
  return inv ? inv.issuedAt : c.date;
}

export interface LineState { charge: Charge; label: string; paid: Cents; outstanding: Cents; invoiceDate: string }

/**
 * Settles all money in (verified, non-reversed payments + credit notes) against charges (excluding reversal contras),
 * oldest bill first. This is algebraically identical to balance() but tells us which lines are still open.
 */
export function settle(t: TenancyLedger): { lines: LineState[]; credit: Cents } {
  const charges = t.charges.filter((c) => c.category !== 'reversal');
  const moneyIn = sum(t.payments.filter((p) => countsAsPaid(p) && !p.reversed).map((p) => p.amount)) + sum(t.credits.map((c) => c.amount));
  const open: (OpenLine & { charge: Charge })[] = charges.map((c, i) => ({
    chargeId: c.id, label: chargeLabel(c, t.invoices), invoiceDate: chargeDate(c, t.invoices), category: c.category, outstanding: c.amount, order: i, charge: c,
  }));
  const sorted = sortOpenLines(open);
  const res = allocate(moneyIn, sorted);
  const paidBy = new Map(res.allocations.map((a) => [a.chargeId, a.amount]));
  return {
    lines: sorted.map((l) => {
      const paid = paidBy.get(l.chargeId) ?? 0;
      return { charge: l.charge, label: l.label, invoiceDate: l.invoiceDate, paid, outstanding: l.charge.amount - paid };
    }),
    credit: res.credit,
  };
}

export function openLines(t: TenancyLedger): OpenLine[] {
  return settle(t).lines.filter((l) => l.outstanding > 0).map((l, i) => ({
    chargeId: l.charge.id, label: l.label, invoiceDate: l.invoiceDate, category: l.charge.category, outstanding: l.outstanding, order: i,
  }));
}

/** Preview how a new payment would be applied, given the tenancy's current ledger. */
export function previewAllocation(amount: Cents, t: TenancyLedger) {
  return allocate(amount, openLines(t));
}

/** Outstanding on bills issued before the given month (arrears). */
export function arrearsBefore(t: TenancyLedger, month: string): Cents {
  const s = settle(t);
  return sum(s.lines.filter((l) => {
    const inv = l.charge.invoiceId ? t.invoices.find((i) => i.id === l.charge.invoiceId) : undefined;
    const m = inv ? inv.month : l.charge.date.slice(0, 7);
    return m < month;
  }).map((l) => l.outstanding));
}
