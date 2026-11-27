import { describe, expect, it } from 'vitest';
import { buildSeed, DEMO_NOW } from './seed';
import { unitStatus, propertyKpis, arrearsList, verifyQueue, tenantSummary, readingFor } from './selectors';

describe('seed matches the brief', () => {
  const d = { ...buildSeed(), now: DEMO_NOW };
  it('has 31 units, 28 occupied', () => {
    expect(d.units.filter((u) => u.propertyId === 'prop-rock')).toHaveLength(31);
    expect(d.tenancies.filter((t) => t.status === 'active')).toHaveLength(28);
  });
  it('December status split 14/5/6/3 plus 3 vacant-ish', () => {
    const counts: Record<string, number> = {};
    for (const u of d.units.filter((x) => x.propertyId === 'prop-rock')) { const s = unitStatus(d, u.id); counts[s] = (counts[s] ?? 0) + 1; }
    expect(counts.paid).toBe(14);
    expect(counts.partial).toBe(5);
    expect((counts.unpaid ?? 0) + (counts.overdue ?? 0)).toBe(6);
    expect(counts.awaiting).toBe(3);
    expect((counts.vacant ?? 0) + (counts.reserved ?? 0) + (counts.pending ?? 0)).toBe(3);
  });
  it('arrears: A4 9,000 and B2 15,000', () => {
    const a = arrearsList(d).map((x) => [x.unit.code, x.arrears]);
    expect(a).toEqual(expect.arrayContaining([['A4', 900000], ['B2', 1500000]]));
    expect(a).toHaveLength(2);
  });
  it('A2 has 1,500 credit', () => {
    expect(tenantSummary(d, 'u-t-A2')!.credit).toBe(150000);
  });
  it('James: SL3XK7QW2D awaiting, reading pending 312.4 → 318.9', () => {
    const q = verifyQueue(d);
    expect(q).toHaveLength(3);
    expect(q.some((p) => p.code === 'SL3XK7QW2D' && p.amount === 900000)).toBe(true);
    const r = readingFor(d, 'unit-A12')!;
    expect([r.previous, r.current, r.status]).toEqual([312.4, 318.9, 'pending']);
  });
  it('kpis are sane', () => {
    const k = propertyKpis(d);
    expect(k.expected).toBeGreaterThan(0);
    expect(k.rate).toBeGreaterThan(30);
    expect(k.rate).toBeLessThan(80);
  });
});
