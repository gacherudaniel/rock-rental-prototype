import { beforeEach, describe, expect, it } from 'vitest';
import { useStore } from './store';
import { EXAMPLE_SMS } from './seed';
import { parseMpesaSms } from '@/domain/mpesa';
import { tenantSummary, unitStatus, propertyKpis, readingFor } from './selectors';

const S = () => useStore.getState();
const data = () => S() as any;

describe('end-to-end flows on the store', () => {
  beforeEach(() => S().reset());

  it('tenant submits; balance unchanged; duplicate blocked; landlord verifies', () => {
    S().setSession('mobile', 'tenant');
    const before = tenantSummary(data(), 'u-t-A12')!;
    const p = parseMpesaSms(EXAMPLE_SMS[0].text);
    const r = S().submitPayment({ tenancyId: before.tenancy.id, code: p.code!, amount: p.amountCents!, paidAt: p.paidAt!, receiver: p.receiver!, account: p.account!, smsText: EXAMPLE_SMS[0].text });
    expect(r.ok).toBe(true);
    expect(tenantSummary(data(), 'u-t-A12')!.balance).toBe(before.balance);
    const dup = parseMpesaSms(EXAMPLE_SMS[1].text);
    const r2 = S().submitPayment({ tenancyId: before.tenancy.id, code: dup.code!, amount: dup.amountCents!, paidAt: dup.paidAt!, receiver: dup.receiver!, account: dup.account! });
    expect(r2.ok).toBe(false);
    if (!r2.ok) expect(r2.error).toContain('already been submitted (A12 on 03/12/2026)');

    S().setSession('web', 'landlord');
    const k0 = propertyKpis(data());
    const q = data().payments.filter((x: any) => x.status === 'submitted' && x.unitId === 'unit-A12');
    for (const x of q) expect(S().verifyPayment(x.id, 'FB1').ok).toBe(true);
    const after = tenantSummary(data(), 'u-t-A12')!;
    expect(after.balance).toBe(before.balance - 920000);
    expect(propertyKpis(data()).collected).toBe(k0.collected + 920000);
    expect(unitStatus(data(), 'unit-A12')).toBe('paid');
    const receipt = data().payments.find((x: any) => x.code === 'SL3XK7QW2D');
    expect(receipt.receiptNo).toMatch(/^RCT-ROCK-2026-\d{5}$/);
    expect(receipt.allocations.map((a: any) => a.amount)).toEqual([20000, 880000]);

    // reverse
    const bal = tenantSummary(data(), 'u-t-A12')!.balance;
    expect(S().reversePayment(receipt.id, 'Bounced on statement').ok).toBe(true);
    expect(tenantSummary(data(), 'u-t-A12')!.balance).toBe(bal + 900000);
  });

  it('register → approve creates move-in invoice with deposit and prorated rent', () => {
    S().setSession('web', 'caretaker');
    const r = S().registerTenant({ name: 'Wycliffe Onyango', phone: '722555123', idNumber: '30111222', unitId: 'unit-A7', moveIn: '2026-12-18', deposit: 900000 });
    expect(r.ok).toBe(true);
    expect(unitStatus(data(), 'unit-A7')).toBe('pending');
    S().setSession('web', 'landlord');
    expect(S().approveTenancy(r.ok ? r.id! : '').ok).toBe(true);
    const t = data().tenancies.find((x: any) => x.unitId === 'unit-A7' && x.status === 'reserved');
    const ch = data().charges.filter((c: any) => c.tenancyId === t.id).map((c: any) => c.amount);
    expect(ch).toEqual([900000, 406500]);
  });

  it('reading offline → sync → dispute → correct', () => {
    S().setSession('mobile', 'caretaker');
    S().setOnline(false);
    expect(S().captureReading({ unitId: 'unit-A20', current: 999 }).ok).toBe(true);
    expect(data().outbox.length).toBe(2);
    S().setOnline(true);
    S().syncNext(); S().syncNext();
    expect(data().conflicts[0].text).toContain('ROCK-0042 was already closed');
    const rd = readingFor(data(), 'unit-A20')!;
    expect(rd.status).toBe('pending');
    S().setSession('mobile', 'tenant', 'u-t-A20');
    expect(S().disputeReading(rd.id, 'Too high').ok).toBe(true);
    S().setSession('web', 'landlord');
    expect(S().resolveReading(rd.id, 'correct', rd.previous + 5, 'Re-checked meter photo').ok).toBe(true);
    expect(data().charges.some((c: any) => c.readingId === rd.id && c.amount === 75000)).toBe(true);
  });

  it('urgent water issue escalates after +5h; reopen then confirm', () => {
    S().setSession('mobile', 'tenant');
    const r = S().reportIssue({ unitId: 'unit-A12', category: 'Water', priority: 'Urgent', description: 'No water in kitchen', photos: [] });
    const id = r.ok ? r.id! : '';
    S().timeTravel('+5h');
    expect(data().issues.find((i: any) => i.id === id).escalatedAt).toBeTruthy();
    S().setSession('mobile', 'caretaker');
    expect(S().issueAction(id, 'resolve', 'Opened valve').ok).toBe(true);
    S().setSession('mobile', 'tenant');
    expect(S().issueAction(id, 'reopen', 'Still dry').ok).toBe(true);
    S().setSession('mobile', 'caretaker');
    S().issueAction(id, 'resolve', 'Replaced pipe');
    S().setSession('mobile', 'tenant');
    S().issueAction(id, 'confirm');
    expect(data().issues.find((i: any) => i.id === id).status).toBe('closed');
  });

  it('jan 1 invoice run applies A2 credit; jan 6 overdue SMS', () => {
    S().timeTravel('jan1');
    const inv = data().invoices.filter((i: any) => i.month === '2027-01');
    expect(inv.length).toBe(29); // 28 + A19 reserved moved in on 15 Dec
    const a2 = inv.find((i: any) => i.unitId === 'unit-A2');
    expect(a2.creditApplied).toBe(150000);
    const n = data().sms.length;
    S().timeTravel('jan6');
    expect(data().sms.length).toBeGreaterThan(n);
    expect(data().sms.some((s: any) => s.kind === 'Overdue notice')).toBe(true);
    expect(data().sms.every((s: any) => s.text.length <= 160)).toBe(true);
  });
});
