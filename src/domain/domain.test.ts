import { describe, expect, it } from 'vitest';
import { findDuplicate, normaliseRef, parseMpesaSms } from './mpesa';
import { prorate } from './proration';
import { allocate } from './allocation';
import { balance, settle } from './ledger';
import { kpis } from './kpis';
import { slaDueAt } from './sla';
import { eat, fmtDate, fmtKES, fmtPhone, fmtTime, maskId } from './format';
import type { Charge, Invoice, Payment, Tenancy, Unit } from './types';

const SMS = 'SL3XK7QW2D Confirmed. Ksh9,000.00 sent to ROCK HOLDINGS for account A12 on 3/12/26 at 9:41 AM New M-PESA balance is Ksh1,250.00. Transaction cost, Ksh0.00.';

describe('parseMpesaSms', () => {
  it('parses the standard paybill confirmation', () => {
    const r = parseMpesaSms(SMS);
    expect(r.code).toBe('SL3XK7QW2D');
    expect(r.amountCents).toBe(900000);
    expect(r.receiver).toBe('ROCK HOLDINGS');
    expect(r.account).toBe('A12');
    expect(r.paidAt).toBe(eat(2026, 12, 3, 9, 41));
    expect(fmtDate(r.paidAt!)).toBe('03/12/2026');
    expect(fmtTime(r.paidAt!)).toBe('09:41');
    expect(r.confidence).toBe(1);
  });
  it('works without the "New M-PESA balance" tail', () => {
    const r = parseMpesaSms('QK81ZT55PL Confirmed. Ksh15,000.00 sent to ROCK HOLDINGS for account b-2 on 28/11/26 at 6:05 PM.');
    expect(r.code).toBe('QK81ZT55PL');
    expect(r.amountCents).toBe(1500000);
    expect(r.account).toBe('B2');
    expect(r.paidAt).toBe(eat(2026, 11, 28, 18, 5));
  });
  it('handles 12 AM / 12 PM', () => {
    expect(parseMpesaSms('AB12CD34EF Confirmed. Ksh100.00 sent to X for account A1 on 1/1/27 at 12:10 AM').paidAt).toBe(eat(2027, 1, 1, 0, 10));
    expect(parseMpesaSms('AB12CD34EF Confirmed. Ksh100.00 sent to X for account A1 on 1/1/27 at 12:10 PM').paidAt).toBe(eat(2027, 1, 1, 12, 10));
  });
  it('returns confidence 0 for unparseable text', () => {
    const r = parseMpesaSms('Hi, I paid yesterday');
    expect(r.confidence).toBe(0);
    expect(r.code).toBeNull();
  });
  it('reads the account so a mismatch can be flagged', () => {
    expect(parseMpesaSms(SMS.replace('account A12', 'account A21')).account).toBe('A21');
  });
});

describe('normaliseRef', () => {
  it('normalises unit references', () => {
    expect(normaliseRef('a-12')).toBe('A12');
    expect(normaliseRef(' b 3 ')).toBe('B3');
  });
});

describe('duplicate check', () => {
  it('is case-insensitive across all payments', () => {
    expect(findDuplicate('sl3xk7qw2d', [{ code: 'SL3XK7QW2D' }])).toBeTruthy();
    expect(findDuplicate('ZZZZZZZZZZ', [{ code: 'SL3XK7QW2D' }])).toBeUndefined();
  });
});

describe('prorate', () => {
  it('9,000 from 18 Dec is 4,065', () => expect(prorate(900000, '2026-12-18')).toBe(406500));
  it('full month from the 1st', () => expect(prorate(900000, '2026-12-01')).toBe(900000));
  it('last day only', () => expect(prorate(1500000, '2026-11-30')).toBe(50000));
});

describe('allocate', () => {
  it('applies oldest first, water before rent', () => {
    const r = allocate(500000, [
      { chargeId: 'nov-rent', label: 'Nov rent', invoiceDate: '2026-11-01', category: 'rent', outstanding: 900000 },
      { chargeId: 'nov-water', label: 'Nov water', invoiceDate: '2026-11-01', category: 'water', outstanding: 45000 },
      { chargeId: 'oct-rent', label: 'Oct rent', invoiceDate: '2026-10-01', category: 'rent', outstanding: 300000 },
    ]);
    expect(r.allocations).toEqual([
      { chargeId: 'oct-rent', label: 'Oct rent', amount: 300000 },
      { chargeId: 'nov-water', label: 'Nov water', amount: 45000 },
      { chargeId: 'nov-rent', label: 'Nov rent', amount: 155000 },
    ]);
    expect(r.credit).toBe(0);
  });
  it('holds overpayment as credit', () => {
    const r = allocate(1000000, [{ chargeId: 'x', label: 'x', invoiceDate: '2026-12-01', category: 'rent', outstanding: 850000 }]);
    expect(r.credit).toBe(150000);
  });
});

const inv = (id: string, month: string): Invoice => ({ id, number: id, tenancyId: 't1', unitId: 'u1', month, issuedAt: `${month}-01T00:05:00.000Z`, dueAt: `${month}-01`, kind: 'monthly' });
const ch = (id: string, invoiceId: string, category: Charge['category'], amount: number): Charge => ({ id, tenancyId: 't1', invoiceId, date: '2026-12-01', category, amount, description: category });
const pay = (id: string, amount: number, status: Payment['status'], extra: Partial<Payment> = {}): Payment => ({
  id, tenancyId: 't1', unitId: 'u1', code: id.padEnd(10, 'X').toUpperCase(), amount, paidAt: '2026-12-02T06:00:00.000Z', receiver: 'ROCK HOLDINGS', account: 'A12',
  method: 'M-Pesa paybill', status, submittedAt: '2026-12-02T06:00:00.000Z', submittedBy: 'u', flags: [], ...extra,
});

describe('balance', () => {
  const invoices = [inv('nov', '2026-11'), inv('dec', '2026-12')];
  const charges = [ch('nr', 'nov', 'rent', 900000), ch('dw', 'dec', 'water', 97500), ch('dg', 'dec', 'garbage', 20000), ch('dr', 'dec', 'rent', 900000)];
  it('ignores submitted payments', () => {
    expect(balance({ charges, credits: [], payments: [pay('p1', 900000, 'submitted')] })).toBe(1917500);
  });
  it('subtracts verified payments and credits', () => {
    expect(balance({ charges, credits: [{ id: 'c', tenancyId: 't1', date: '', kind: 'waiver', amount: 17500, reason: 'goodwill', by: 'l' }], payments: [pay('p1', 900000, 'verified')] })).toBe(1000000);
  });
  it('a reversal restores the balance', () => {
    const p = pay('p1', 900000, 'verified', { reversed: { at: '', by: 'l', reason: 'bounced', chargeId: 'rev' } });
    const rev: Charge = { ...ch('rev', '', 'reversal', 900000), invoiceId: null };
    const b = balance({ charges: [...charges, rev], credits: [], payments: [p] });
    expect(b).toBe(1917500);
    const s = settle({ charges: [...charges, rev], credits: [], payments: [p], invoices });
    expect(s.lines.reduce((a, l) => a + l.outstanding, 0)).toBe(b);
  });
});

describe('kpis', () => {
  it('computes expected, collected, outstanding and rate', () => {
    const units: Unit[] = [{ id: 'u1', propertyId: 'p', code: 'A12', type: 'Bedsitter', floor: '1', rentHistory: [] }];
    const tenancies: Tenancy[] = [{ id: 't1', unitId: 'u1', tenantId: 'x', status: 'active', moveIn: '2025-01-01', deposit: 0, createdBy: '', createdAt: '' }];
    const invoices = [inv('nov', '2026-11'), inv('dec', '2026-12')];
    const charges = [ch('nr', 'nov', 'rent', 900000), ch('dg', 'dec', 'garbage', 20000), ch('dr', 'dec', 'rent', 900000)];
    // 1,000,000 cents verified: Nov rent fully, then Dec garbage 200, then Dec rent 800
    const k = kpis({ units, tenancies, invoices, charges, credits: [], payments: [pay('p', 1000000, 'verified'), pay('q', 500000, 'submitted')] }, 'p', '2026-12');
    expect(k).toEqual({ expected: 920000, collected: 100000, outstanding: 820000, rate: 10.9 });
  });
});

describe('slaDueAt', () => {
  const createdAt = eat(2026, 12, 3, 5, 0);
  it('urgent water: 4 h', () => expect(slaDueAt({ createdAt, priority: 'Urgent', category: 'Water' })).toBe(eat(2026, 12, 3, 9, 0)));
  it('urgent security: 4 h', () => expect(slaDueAt({ createdAt, priority: 'Urgent', category: 'Security' })).toBe(eat(2026, 12, 3, 9, 0)));
  it('urgent electricity: 48 h', () => expect(slaDueAt({ createdAt, priority: 'Urgent', category: 'Electricity' })).toBe(eat(2026, 12, 5, 5, 0)));
  it('normal water: 48 h', () => expect(slaDueAt({ createdAt, priority: 'Normal', category: 'Water' })).toBe(eat(2026, 12, 5, 5, 0)));
});

describe('formats', () => {
  it('KES without decimals', () => { expect(fmtKES(1250000)).toBe('KES 12,500'); expect(fmtKES(-150000)).toBe('−KES 1,500'); });
  it('phone', () => expect(fmtPhone('0722000012')).toBe('+254 722 000 012'));
  it('masked id', () => expect(maskId('29345678')).toBe('•••• 5678'));
});
