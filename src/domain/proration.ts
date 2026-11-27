import type { Cents } from './types';
import { daysInMonth } from './format';

/**
 * First-month rent: rent × days remaining (move-in day included) ÷ days in month, rounded to whole KES.
 * prorate(900000, '2026-12-18') → 406500 (KES 4,065 for 18–31 Dec).
 */
export function prorate(rent: Cents, moveInDate: string): Cents {
  const [y, m, d] = moveInDate.split('-').map(Number);
  const dim = daysInMonth(y, m);
  const remaining = dim - d + 1;
  return Math.round((rent / 100) * remaining / dim) * 100;
}
