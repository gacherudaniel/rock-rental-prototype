import type { Cents, ChargeCategory } from './types';

export interface OpenLine {
  chargeId: string; label: string; invoiceDate: string; category: ChargeCategory; outstanding: Cents; order?: number;
}
export interface AllocationResult { allocations: { chargeId: string; label: string; amount: Cents }[]; credit: Cents }

/** Within one bill: water and other charges first, rent last. */
export const CATEGORY_RANK: Record<ChargeCategory, number> = {
  water: 0, garbage: 1, other: 1, penalty: 1, reversal: 1, deposit: 2, rent: 3,
};

export function sortOpenLines<T extends OpenLine>(lines: T[]): T[] {
  return [...lines].sort((a, b) =>
    a.invoiceDate.localeCompare(b.invoiceDate) ||
    CATEGORY_RANK[a.category] - CATEGORY_RANK[b.category] ||
    (a.order ?? 0) - (b.order ?? 0));
}

/** Apply a payment to the oldest open bill first; anything left over is held as credit. */
export function allocate(payment: Cents, openLines: OpenLine[]): AllocationResult {
  let left = payment;
  const allocations: AllocationResult['allocations'] = [];
  for (const line of sortOpenLines(openLines)) {
    if (left <= 0) break;
    if (line.outstanding <= 0) continue;
    const amount = Math.min(left, line.outstanding);
    allocations.push({ chargeId: line.chargeId, label: line.label, amount });
    left -= amount;
  }
  return { allocations, credit: left };
}
