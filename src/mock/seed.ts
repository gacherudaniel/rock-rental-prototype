/**
 * Deterministic demo dataset. "Today" is 3 December 2026, 10:00 EAT.
 * Rebuilt on every Reset; nothing here is referenced directly by components (they read the store).
 */
import type {
  Announcement, AuditEntry, Charge, ChargeType, Credit, Invoice, Issue, IssueEvent, Membership, MeterReading,
  Notification, Org, Payment, Property, Settings, Sms, Tenancy, Unit, User,
} from '@/domain/types';
import { eat, fmtKES, kes } from '@/domain/format';
import { previewAllocation } from '@/domain/ledger';

export const DEMO_NOW = eat(2026, 12, 3, 10, 0);
export const PROPERTY_ID = 'prop-rock';
export const LANDLORD_ID = 'u-mary';
export const CARETAKER_ID = 'u-peter';
export const ADMIN_ID = 'u-daniel';
export const DEMO_TENANT_ID = 'u-t-A12';

/** mulberry32 — small seeded PRNG so every reset produces the same data. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const EXAMPLE_SMS = [
  {
    id: 'valid', label: 'Valid payment (KES 200, A12)',
    text: 'SL4NB8RT5K Confirmed. Ksh200.00 sent to ROCK HOLDINGS for account A12 on 3/12/26 at 9:58 AM New M-PESA balance is Ksh1,050.00. Transaction cost, Ksh0.00.',
  },
  {
    id: 'duplicate', label: 'Duplicate (code already submitted)',
    text: 'SL3XK7QW2D Confirmed. Ksh9,000.00 sent to ROCK HOLDINGS for account A12 on 3/12/26 at 9:41 AM New M-PESA balance is Ksh1,250.00. Transaction cost, Ksh0.00.',
  },
  {
    id: 'wrong-account', label: 'Wrong account (A21)',
    text: 'SL4QW9ZE3M Confirmed. Ksh200.00 sent to ROCK HOLDINGS for account A21 on 3/12/26 at 10:02 AM New M-PESA balance is Ksh850.00. Transaction cost, Ksh0.00.',
  },
  { id: 'unparseable', label: 'Unreadable message', text: 'Hi, I paid yesterday' },
];

const TENANT_NAMES: Record<string, string> = {
  A1: 'Akinyi Odhiambo', A2: 'Kevin Mutua', A3: 'Esther Wambui', A4: 'Joseph Kiprono', A5: 'Lucy Atieno', A6: 'Samuel Njoroge',
  A8: 'Mercy Chebet', A9: 'Dennis Omondi', A10: 'Ann Muthoni', A11: 'George Kiplagat', A12: 'James Kamau', A13: 'Ruth Wairimu',
  A14: 'Collins Barasa', A15: 'Purity Nyambura', A16: 'Victor Ochieng', A17: 'Caroline Jepkosgei', A18: 'Moses Kariuki',
  A20: 'Faith Achieng', A21: 'Stephen Kimani', A22: 'Janet Moraa', A23: 'Hassan Abdi', A24: 'Naomi Wanjala', A25: 'Eric Mugo',
  A26: 'Agnes Nduta', B1: 'Paul Musyoka', B2: 'Rose Adhiambo', B4: 'Tom Ouma', B5: 'Lilian Kerubo',
};

const DEC_STATUS: Record<string, 'paid' | 'partial' | 'unpaid' | 'awaiting'> = {};
['A1', 'A2', 'A5', 'A6', 'A8', 'A11', 'A13', 'A16', 'A18', 'A20', 'A22', 'A24', 'A26', 'B1'].forEach((u) => (DEC_STATUS[u] = 'paid'));
['A3', 'A10', 'A14', 'A21', 'A25'].forEach((u) => (DEC_STATUS[u] = 'partial'));
['A4', 'A9', 'A17', 'A23', 'B2', 'B5'].forEach((u) => (DEC_STATUS[u] = 'unpaid'));
['A12', 'A15', 'B4'].forEach((u) => (DEC_STATUS[u] = 'awaiting'));

const ROUNDS = ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];
const PENDING_READING_UNITS = ['A12', 'A15'];
const NOT_DONE_UNITS = ['A20', 'B5'];
export const WATER_RATE = kes(150);
export const GARBAGE = kes(200);

export interface SeedData {
  orgs: Org[]; properties: Property[]; users: User[]; memberships: Membership[]; units: Unit[]; tenancies: Tenancy[];
  invoices: Invoice[]; charges: Charge[]; credits: Credit[]; payments: Payment[]; issues: Issue[]; readings: MeterReading[];
  announcements: Announcement[]; notifications: Notification[]; sms: Sms[]; audit: AuditEntry[]; chargeTypes: ChargeType[];
  settings: Settings; collectionHistory: { month: string; rate: number }[];
  counters: { receipt: number; invoice: number; issue: number; id: number };
}

export function buildSeed(): SeedData {
  const r = rng(20261203);
  const pick = <T,>(xs: T[]) => xs[Math.floor(r() * xs.length)];
  const between = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
  const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789';
  const usedCodes = new Set<string>(['SL3XK7QW2D', 'SL4NB8RT5K', 'SL4QW9ZE3M']);
  const code = (prefix: string) => {
    let c = '';
    do { c = prefix; while (c.length < 10) c += CODE_CHARS[Math.floor(r() * CODE_CHARS.length)]; } while (usedCodes.has(c));
    usedCodes.add(c); return c;
  };

  const orgs: Org[] = [{ id: 'org-rock', name: 'ROCK Holdings', active: true }, { id: 'org-green', name: 'Greenview Estates', active: false }];
  const properties: Property[] = [
    { id: PROPERTY_ID, orgId: 'org-rock', name: 'ROCK Apartments', city: 'Nairobi', active: true, paybill: '123456', bank: 'Family Bank', accountName: 'ROCK HOLDINGS' },
    { id: 'prop-green', orgId: 'org-green', name: 'Greenview Court', city: 'Nakuru', active: false, paybill: '654321', bank: 'KCB', accountName: 'GREENVIEW ESTATES' },
  ];
  const users: User[] = [
    { id: LANDLORD_ID, name: 'Mary Wanjiku', phone: '+254711000001', roles: ['landlord'], pin: '1234', idNumber: '21004411', email: 'mary@rock.example' },
    { id: CARETAKER_ID, name: 'Peter Otieno', phone: '+254711000002', roles: ['caretaker'], idNumber: '27119902' },
    { id: ADMIN_ID, name: 'Daniel', phone: '+254700000000', roles: ['admin'] },
  ];
  const memberships: Membership[] = [
    { userId: LANDLORD_ID, propertyId: PROPERTY_ID, role: 'landlord' },
    { userId: CARETAKER_ID, propertyId: PROPERTY_ID, role: 'caretaker' },
    { userId: ADMIN_ID, propertyId: PROPERTY_ID, role: 'admin' },
  ];

  // ---- Units
  const units: Unit[] = [];
  const floorOf = (n: number) => (n <= 6 ? 'Ground' : n <= 12 ? '1' : n <= 18 ? '2' : n <= 24 ? '3' : '4');
  for (let n = 1; n <= 26; n++) {
    const codeU = `A${n}`;
    const rent = ['A4', 'A7', 'A12'].includes(codeU) ? 9000 : pick([8500, 9000, 9500]);
    units.push({ id: `unit-${codeU}`, propertyId: PROPERTY_ID, code: codeU, type: 'Bedsitter', floor: floorOf(n), rentHistory: [
      { amount: kes(rent - 500), effectiveFrom: '2024-01-01', reason: 'Initial rent', by: 'Mary Wanjiku', at: eat(2023, 12, 15, 10) },
      { amount: kes(rent), effectiveFrom: '2025-07-01', reason: 'Annual review 2025', by: 'Mary Wanjiku', at: eat(2025, 6, 1, 9) },
    ] });
  }
  for (let n = 1; n <= 5; n++) {
    units.push({ id: `unit-B${n}`, propertyId: PROPERTY_ID, code: `B${n}`, type: 'One-bedroom', floor: '4', rentHistory: [
      { amount: kes(14000), effectiveFrom: '2024-01-01', reason: 'Initial rent', by: 'Mary Wanjiku', at: eat(2023, 12, 15, 10) },
      { amount: kes(15000), effectiveFrom: '2025-07-01', reason: 'Annual review 2025', by: 'Mary Wanjiku', at: eat(2025, 6, 1, 9) },
    ] });
  }
  const rentOf = (u: Unit) => u.rentHistory[u.rentHistory.length - 1].amount;
  const unitBy = (c: string) => units.find((u) => u.code === c)!;

  // ---- Tenants and tenancies
  const tenancies: Tenancy[] = [];
  const phoneFor = (c: string) => `+254722000${c.startsWith('A') ? c.slice(1).padStart(3, '0') : String(100 + Number(c.slice(1)))}`;
  for (const [unitCode, name] of Object.entries(TENANT_NAMES)) {
    const id = `u-t-${unitCode}`;
    const idNumber = unitCode === 'A12' ? '29345678' : String(between(20000000, 39999999));
    users.push({ id, name, phone: phoneFor(unitCode), roles: ['tenant'], idNumber });
    memberships.push({ userId: id, propertyId: PROPERTY_ID, role: 'tenant' });
    const y = between(2023, 2025), m = between(1, 12);
    const u = unitBy(unitCode);
    tenancies.push({ id: `ten-${unitCode}`, unitId: u.id, tenantId: id, status: 'active', moveIn: `${y}-${String(m).padStart(2, '0')}-01`,
      deposit: rentOf(u), createdBy: LANDLORD_ID, createdAt: eat(y, m, 1, 9), approvedBy: LANDLORD_ID, approvedAt: eat(y, m, 1, 9) });
  }
  // Reserved A19 and pending B3
  users.push({ id: 'u-t-A19', name: 'Grace Njeri', phone: '+254722000019', roles: ['tenant'], idNumber: '31457702' });
  users.push({ id: 'u-t-B3', name: 'Brian Mwangi', phone: '+254722000103', roles: ['tenant'], idNumber: '33910245' });
  memberships.push({ userId: 'u-t-A19', propertyId: PROPERTY_ID, role: 'tenant' }, { userId: 'u-t-B3', propertyId: PROPERTY_ID, role: 'tenant' });
  const a19 = unitBy('A19'), b3 = unitBy('B3');
  tenancies.push({ id: 'ten-A19', unitId: a19.id, tenantId: 'u-t-A19', status: 'reserved', moveIn: '2026-12-15', deposit: rentOf(a19),
    createdBy: CARETAKER_ID, createdAt: eat(2026, 11, 26, 11), approvedBy: LANDLORD_ID, approvedAt: eat(2026, 11, 27, 8, 30) });
  tenancies.push({ id: 'ten-B3', unitId: b3.id, tenantId: 'u-t-B3', status: 'pending', moveIn: '2026-12-10', deposit: rentOf(b3),
    createdBy: CARETAKER_ID, createdAt: eat(2026, 12, 2, 15, 20) });

  // ---- Meter readings (round = billing month; captured 25–30 of the month before)
  const readings: MeterReading[] = [];
  const counters = { receipt: 0, invoice: 0, issue: 47, id: 1000 };
  for (const u of units) {
    const occupied = tenancies.some((t) => t.unitId === u.id && t.status === 'active');
    const cons = ROUNDS.map(() => between(20, 80) / 10);
    if (u.code === 'A12') cons[6] = 6.5;
    let value = u.code === 'A12' ? 312.4 - cons.slice(0, 6).reduce((a, b) => a + b, 0) : between(1500, 4000) / 10;
    value = Math.round(value * 10) / 10;
    ROUNDS.forEach((round, i) => {
      const prev = value;
      const cur = Math.round((value + (occupied ? cons[i] : 0.1)) * 10) / 10;
      value = cur;
      const isDec = round === '2026-12';
      if (isDec && (NOT_DONE_UNITS.includes(u.code) || !occupied)) return;
      const [y, m] = round.split('-').map(Number);
      const day = between(25, 30);
      const capturedAt = isDec && PENDING_READING_UNITS.includes(u.code) ? eat(2026, 12, 3, 0, 0) : eat(m === 1 ? y - 1 : y, m === 1 ? 12 : m - 1, day, between(8, 17), between(0, 59));
      const pending = isDec && PENDING_READING_UNITS.includes(u.code);
      readings.push({
        id: `rd-${u.code}-${round}`, unitId: u.id, round, previous: prev, current: cur, capturedAt, capturedBy: CARETAKER_ID,
        photo: 'placeholder', status: pending ? 'pending' : 'accepted',
        autoAcceptAt: pending ? eat(2026, 12, 6, 0, 0) : new Date(new Date(capturedAt).getTime() + 3 * 86400000).toISOString(),
        acceptedAt: pending ? undefined : new Date(new Date(capturedAt).getTime() + between(2, 60) * 3600000).toISOString(),
        acceptedHow: pending ? undefined : pick(['tenant', 'auto', 'tenant']) as 'tenant' | 'auto',
      });
    });
  }

  // ---- Invoices and charges, June–December
  const invoices: Invoice[] = [];
  const charges: Charge[] = [];
  const nextInvoiceNo = () => `INV-ROCK-2026-${String(++counters.invoice).padStart(5, '0')}`;
  const activeT = tenancies.filter((t) => t.status === 'active');
  for (const round of ROUNDS) {
    const [y, m] = round.split('-').map(Number);
    const issuedAt = eat(y, m, 1, 0, 5);
    for (const t of activeT) {
      const u = units.find((x) => x.id === t.unitId)!;
      const inv: Invoice = { id: `inv-${u.code}-${round}`, number: nextInvoiceNo(), tenancyId: t.id, unitId: u.id, month: round, issuedAt, dueAt: `${round}-01`, kind: 'monthly' };
      invoices.push(inv);
      const rd = readings.find((x) => x.unitId === u.id && x.round === round && x.status === 'accepted');
      if (rd) {
        const m3 = Math.round((rd.current - rd.previous) * 10) / 10;
        const id = `ch-${inv.id}-water`;
        charges.push({ id, tenancyId: t.id, invoiceId: inv.id, date: issuedAt, category: 'water', amount: Math.round(m3 * WATER_RATE), description: `Water ${m3.toFixed(1)} m³`, readingId: rd.id });
        rd.billedChargeId = id;
      }
      charges.push({ id: `ch-${inv.id}-garbage`, tenancyId: t.id, invoiceId: inv.id, date: issuedAt, category: 'garbage', amount: GARBAGE, description: 'Garbage' });
      charges.push({ id: `ch-${inv.id}-rent`, tenancyId: t.id, invoiceId: inv.id, date: issuedAt, category: 'rent', amount: rentOf(u), description: 'Rent' });
    }
  }
  // Reserved A19 move-in invoice: deposit + prorated rent from 15 Dec; deposit half paid.
  const a19t = tenancies.find((t) => t.id === 'ten-A19')!;
  const a19inv: Invoice = { id: 'inv-A19-movein', number: nextInvoiceNo(), tenancyId: a19t.id, unitId: a19.id, month: '2026-12', issuedAt: eat(2026, 11, 27, 8, 30), dueAt: '2026-12-15', kind: 'move-in' };
  invoices.push(a19inv);
  charges.push({ id: 'ch-A19-dep', tenancyId: a19t.id, invoiceId: a19inv.id, date: a19inv.issuedAt, category: 'deposit', amount: a19t.deposit, description: 'Deposit' });

  // ---- Payments
  const payments: Payment[] = [];
  const invTotal = (invId: string, cats?: string[]) => charges.filter((c) => c.invoiceId === invId && (!cats || cats.includes(c.category))).reduce((a, c) => a + c.amount, 0);
  const addPayment = (t: Tenancy, amount: number, paidAt: string, status: Payment['status'], extra: Partial<Payment> = {}) => {
    const u = units.find((x) => x.id === t.unitId)!;
    const p: Payment = {
      id: `pay-${++counters.id}`, tenancyId: t.id, unitId: u.id, code: extra.code ?? code('S'), amount, paidAt, receiver: 'ROCK HOLDINGS', account: u.code,
      method: 'M-Pesa paybill', status, submittedAt: new Date(new Date(paidAt).getTime() + between(2, 40) * 60000).toISOString(), submittedBy: t.tenantId, flags: [], ...extra,
    };
    if (status === 'verified' && !p.verifiedAt) {
      p.verifiedAt = new Date(new Date(p.submittedAt).getTime() + between(5, 30) * 3600000).toISOString();
      if (p.verifiedAt > DEMO_NOW) p.verifiedAt = eat(2026, 12, 3, 8, between(0, 50));
      p.verifiedBy = LANDLORD_ID; p.statementRef = `FB${between(100000, 999999)}`;
    }
    p.smsText = smsFor(p.code, amount, p.account, paidAt);
    payments.push(p); return p;
  };
  for (const t of activeT) {
    const u = units.find((x) => x.id === t.unitId)!;
    for (const round of ROUNDS.slice(0, 6)) {
      const [y, m] = round.split('-').map(Number);
      const late = r() < 0.15;
      const paidAt = eat(y, m, late ? between(6, 12) : between(1, 5), between(7, 21), between(0, 59));
      const inv = `inv-${u.code}-${round}`;
      const amount = round === '2026-11' && (u.code === 'A4' || u.code === 'B2') ? invTotal(inv, ['water', 'garbage']) : invTotal(inv);
      addPayment(t, amount, paidAt, 'verified');
    }
    const dec = `inv-${u.code}-2026-12`;
    const st = DEC_STATUS[u.code];
    if (st === 'paid') addPayment(t, invTotal(dec) + (u.code === 'A2' ? kes(1500) : 0), eat(2026, 12, between(1, 2), between(7, 20), between(0, 59)), 'verified');
    if (st === 'partial') addPayment(t, kes(5000), eat(2026, 12, between(1, 2), between(7, 20), between(0, 59)), 'verified');
  }
  // Awaiting verification (oldest first: A15, B4, A12)
  const tA = (c: string) => tenancies.find((t) => t.id === `ten-${c}`)!;
  addPayment(tA('A15'), kes(9000), eat(2026, 12, 2, 18, 47), 'submitted', { submittedAt: eat(2026, 12, 2, 19, 2) });
  addPayment(tA('B4'), kes(15200), eat(2026, 12, 3, 7, 12), 'submitted', { account: 'B40', submittedAt: eat(2026, 12, 3, 7, 30), flags: ['Account mismatch'] });
  const james = addPayment(tA('A12'), kes(9000), eat(2026, 12, 3, 9, 41), 'submitted', { code: 'SL3XK7QW2D', submittedAt: eat(2026, 12, 3, 9, 45) });
  james.smsText = EXAMPLE_SMS[1].text;
  // Reserved A19: half deposit verified
  addPayment(a19t, Math.round(a19t.deposit / 2), eat(2026, 11, 28, 12, 10), 'verified');

  // Receipts + allocations, replayed in verification order
  const verified = payments.filter((p) => p.status === 'verified').sort((a, b) => a.verifiedAt!.localeCompare(b.verifiedAt!));
  for (const p of verified) {
    const ledger = {
      invoices: invoices.filter((i) => i.tenancyId === p.tenancyId),
      charges: charges.filter((c) => c.tenancyId === p.tenancyId && c.date <= p.verifiedAt!),
      credits: [] as Credit[],
      payments: payments.filter((q) => q.tenancyId === p.tenancyId && q.status === 'verified' && q.verifiedAt! < p.verifiedAt!),
    };
    const res = previewAllocation(p.amount, ledger);
    p.allocations = res.allocations; p.creditAfter = res.credit;
    const before = ledger.charges.reduce((a, c) => a + c.amount, 0) - ledger.payments.reduce((a, q) => a + q.amount, 0);
    p.balanceAfter = before - p.amount;
    p.receiptNo = `RCT-ROCK-2026-${String(++counters.receipt).padStart(5, '0')}`;
  }

  // ---- Issues
  const issues: Issue[] = [];
  const ev = (at: string, by: string, type: string, note?: string): IssueEvent => ({ at, by, type, note });
  const closedTitles: [string, Issue['category'], string][] = [
    ['A3', 'Plumbing', 'Shower drain blocked'], ['A8', 'Electricity', 'Socket not working'], ['B4', 'Repairs', 'Wardrobe door hinge broken'],
    ['A16', 'Water', 'Low water pressure'], ['A22', 'Garbage', 'Bin not collected'], ['A1', 'Repairs', 'Window latch loose'],
    ['B5', 'Plumbing', 'Toilet cistern leaking'], ['A10', 'Electricity', 'Bathroom light flickering'], ['A25', 'Security', 'Door lock stiff'],
    ['A18', 'Other', 'Noise from rooftop tank'], ['A13', 'Repairs', 'Kitchen cabinet handle off'], ['', 'Electricity', 'Corridor bulb out, floor 2'],
  ];
  closedTitles.forEach(([u, cat, title], i) => {
    const month = 6 + Math.floor(i / 2);
    const created = eat(2026, month, between(3, 20), between(7, 18), between(0, 59));
    const isLast = i === 11;
    const createdAt = isLast ? eat(2026, 11, 29, 19, 10) : created;
    const resolvedAt = new Date(new Date(createdAt).getTime() + between(5, 40) * 3600000).toISOString();
    const closedAt = isLast ? eat(2026, 12, 2, 11, 0) : new Date(new Date(resolvedAt).getTime() + between(4, 70) * 3600000).toISOString();
    const unit = u ? unitBy(u) : null;
    const reporter = u ? `u-t-${u}` : 'u-t-A14';
    issues.push({
      id: `iss-${31 + i}`, code: `ROCK-${String(31 + i).padStart(4, '0')}`, propertyId: PROPERTY_ID, unitId: unit?.id ?? null, category: cat, priority: 'Normal',
      title, description: title + '.', photos: [], status: 'closed', createdAt, createdBy: reporter, resolvedAt, closedAt, reopenCount: 0, plusOnes: [],
      events: [ev(createdAt, reporter, 'Reported'), ev(new Date(new Date(createdAt).getTime() + 3600000).toISOString(), CARETAKER_ID, 'Acknowledged'),
        ev(resolvedAt, CARETAKER_ID, 'Marked resolved', 'Fixed and tested.'),
        ev(closedAt, isLast ? LANDLORD_ID : reporter, isLast ? 'Closed by landlord' : 'Tenant confirmed fix', isLast ? 'Bulb replaced by electrician.' : undefined)],
    });
  });
  const open = (id: number, unit: string | null, category: Issue['category'], priority: Issue['priority'], title: string, description: string, createdAt: string, status: Issue['status'], events: IssueEvent[], extra: Partial<Issue> = {}): Issue => ({
    id: `iss-${id}`, code: `ROCK-${String(id).padStart(4, '0')}`, propertyId: PROPERTY_ID, unitId: unit ? unitBy(unit).id : null, category, priority, title, description,
    photos: [], status, createdAt, createdBy: unit ? `u-t-${unit}` : 'u-t-A14', reopenCount: 0, plusOnes: [], events, ...extra,
  });
  issues.push(open(43, 'A12', 'Plumbing', 'Normal', 'Kitchen tap leaking', 'The kitchen tap drips all night even when closed tightly.', eat(2026, 11, 30, 8, 20), 'resolved', [
    ev(eat(2026, 11, 30, 8, 20), 'u-t-A12', 'Reported'), ev(eat(2026, 11, 30, 9, 5), CARETAKER_ID, 'Acknowledged'),
    ev(eat(2026, 12, 2, 16, 0), CARETAKER_ID, 'Marked resolved', 'Replaced the washer and tightened the spindle.')], { resolvedAt: eat(2026, 12, 2, 16, 0) }));
  issues.push(open(44, 'A9', 'Plumbing', 'Normal', 'Sink draining slowly', 'Bathroom sink takes ages to drain.', eat(2026, 12, 2, 7, 40), 'in_progress', [
    ev(eat(2026, 12, 2, 7, 40), 'u-t-A9', 'Reported'), ev(eat(2026, 12, 2, 8, 15), CARETAKER_ID, 'Acknowledged'), ev(eat(2026, 12, 2, 14, 0), CARETAKER_ID, 'In progress', 'Bought drain cleaner, will clear tomorrow.')]));
  issues.push(open(45, 'B1', 'Electricity', 'Normal', 'Water heater not heating', 'Instant shower heater stopped working.', eat(2026, 12, 1, 18, 30), 'waiting', [
    ev(eat(2026, 12, 1, 18, 30), 'u-t-B1', 'Reported'), ev(eat(2026, 12, 1, 19, 0), CARETAKER_ID, 'Acknowledged'), ev(eat(2026, 12, 2, 10, 0), CARETAKER_ID, 'Waiting for parts', 'Heating element ordered, arrives Friday.')]));
  issues.push(open(46, null, 'Security', 'Normal', 'Gate lock broken', 'The main pedestrian gate lock does not catch. Gate stays open.', eat(2026, 12, 2, 18, 0), 'open', [
    ev(eat(2026, 12, 2, 18, 0), 'u-t-A14', 'Reported')], { plusOnes: ['u-t-A2', 'u-t-A8', 'u-t-A21'] }));
  issues.push(open(47, 'A5', 'Water', 'Urgent', 'No water in the unit', 'No water from any tap since this morning.', eat(2026, 12, 3, 5, 0), 'open', [
    ev(eat(2026, 12, 3, 5, 0), 'u-t-A5', 'Reported'), ev(eat(2026, 12, 3, 9, 0), 'System', 'Escalated to landlord', 'Not acknowledged within 4 h (urgent water).')],
  { escalatedAt: eat(2026, 12, 3, 9, 0), escalationNotified: false }));

  // ---- Announcements
  const announcements: Announcement[] = [
    { id: 'ann-3', propertyId: PROPERTY_ID, title: 'Water interruption Saturday 9 am–1 pm', body: 'Nairobi Water will repair the main line on Saturday 05/12/2026 from 09:00 to 13:00. Please store water on Friday evening.', at: eat(2026, 12, 2, 17, 0), by: CARETAKER_ID, urgent: true, audience: 'All tenants', smsCount: 28 },
    { id: 'ann-2', propertyId: PROPERTY_ID, title: 'December rent reminder', body: 'Rent for December is due on 01/12/2026. Pay to paybill 123456 with your unit number as the account. Grace period ends on 05/12/2026.', at: eat(2026, 11, 28, 9, 0), by: LANDLORD_ID, urgent: false, audience: 'All tenants', smsCount: 0 },
    { id: 'ann-1', propertyId: PROPERTY_ID, title: 'Garbage collection now on Tuesdays', body: 'From 17/11/2026 the county truck collects garbage every Tuesday morning. Bags out by 07:00.', at: eat(2026, 11, 15, 12, 0), by: CARETAKER_ID, urgent: false, audience: 'All tenants', smsCount: 0 },
  ];

  // ---- Notifications
  const notifications: Notification[] = [
    { id: 'n1', userId: DEMO_TENANT_ID, at: eat(2026, 12, 3, 0, 5), title: 'Confirm your water reading', body: 'Your December reading is 318.9 (6.5 m³ = KES 975). Confirm or dispute within 3 days.', read: false, link: '/m/t/reading' },
    { id: 'n2', userId: DEMO_TENANT_ID, at: eat(2026, 12, 2, 16, 0), title: 'Kitchen tap leaking: resolved', body: 'Peter marked your issue resolved. Is it fixed?', read: false, link: '/m/t/issues/iss-43' },
    { id: 'n3', userId: DEMO_TENANT_ID, at: eat(2026, 12, 1, 0, 5), title: 'December invoice', body: 'Your December invoice is ready. Amount due KES 9,200 by 01/12/2026.', read: true },
    { id: 'n4', userId: LANDLORD_ID, at: eat(2026, 12, 3, 9, 0), title: 'Urgent issue escalated: A5', body: 'No water in A5 has not been acknowledged in 4 h.', read: false, link: '/m/l/issues/iss-47' },
    { id: 'n5', userId: LANDLORD_ID, at: eat(2026, 12, 2, 15, 20), title: 'Tenancy awaiting approval: B3', body: 'Peter registered Brian Mwangi for B3.', read: false, link: '/m/l/approvals' },
  ];

  // ---- SMS outbox (as sent)
  const sms: Sms[] = [];
  const tenantsActive = activeT.map((t) => users.find((u) => u.id === t.tenantId)!);
  tenantsActive.forEach((u, i) => {
    const t = activeT[i]; const unit = units.find((x) => x.id === t.unitId)!;
    const total = invTotal(`inv-${unit.code}-2026-12`);
    sms.push({ id: `sms-inv-${unit.code}`, to: u.name, phone: u.phone, at: eat(2026, 12, 1, 0, 6), kind: 'Invoice', text: `ROCK Apartments: Dec rent for ${unit.code} is ${fmtKES(total)}. Pay to Paybill 123456, Account ${unit.code}. Due 01/12/2026, grace to 05/12.` });
    sms.push({ id: `sms-ann-${unit.code}`, to: u.name, phone: u.phone, at: eat(2026, 12, 2, 17, 1), kind: 'Urgent announcement', text: 'ROCK Apartments: Water interruption Sat 05/12 09:00-13:00 for main line repair. Please store water on Friday.' });
  });
  sms.push({ id: 'sms-otp-1', to: 'Mary Wanjiku', phone: '+254711000001', at: eat(2026, 12, 3, 8, 2), kind: 'OTP', text: 'Your ROCK Rental code is 482913. It expires in 5 minutes. Do not share it with anyone.' });

  // ---- Audit log (~40)
  const audit: AuditEntry[] = [];
  const A = (at: string, actor: string, action: string, record: string, before?: string, after?: string, reason?: string) =>
    audit.push({ id: `aud-${audit.length + 1}`, at, actor, action, record, before, after, reason });
  A(eat(2025, 6, 1, 9), 'Mary Wanjiku', 'Rent changed', 'All units', 'A: 8,000–9,000; B: 14,000', 'A: 8,500–9,500; B: 15,000', 'Annual review 2025');
  A(eat(2026, 7, 10, 10), 'Mary Wanjiku', 'Setting changed', 'SLA hours (urgent)', '6', '4', 'Faster response for water and security');
  A(eat(2026, 9, 1, 8), 'Daniel', 'Role assigned', 'Peter Otieno', '—', 'Caretaker', 'New caretaker');
  A(eat(2026, 11, 1, 0, 5), 'System', 'Invoice run', 'November 2026', undefined, '28 invoices');
  A(eat(2026, 11, 15, 12), 'Peter Otieno', 'Announcement posted', 'Garbage collection now on Tuesdays');
  A(eat(2026, 11, 26, 11), 'Peter Otieno', 'Tenant registered', 'A19 · Grace Njeri', undefined, 'Pending landlord approval');
  A(eat(2026, 11, 27, 8, 30), 'Mary Wanjiku', 'Tenancy approved', 'A19 · Grace Njeri', 'Pending', 'Reserved', 'ID checked, deposit agreed');
  A(eat(2026, 11, 28, 9), 'Mary Wanjiku', 'Announcement posted', 'December rent reminder');
  A(eat(2026, 12, 1, 0, 5), 'System', 'Invoice run', 'December 2026', undefined, '28 invoices');
  A(eat(2026, 12, 2, 11), 'Mary Wanjiku', 'Issue closed', 'ROCK-0042', 'Resolved', 'Closed', 'Bulb replaced by electrician');
  A(eat(2026, 12, 2, 15, 20), 'Peter Otieno', 'Tenant registered', 'B3 · Brian Mwangi', undefined, 'Pending landlord approval');
  A(eat(2026, 12, 2, 16), 'Peter Otieno', 'Issue resolved', 'ROCK-0043', 'In progress', 'Resolved', 'Replaced washer');
  A(eat(2026, 12, 2, 17), 'Peter Otieno', 'Announcement posted', 'Water interruption Saturday 9 am–1 pm', undefined, '28 SMS');
  A(eat(2026, 12, 3, 0), 'Peter Otieno', 'Readings captured', 'A12, A15', undefined, 'Pending tenant');
  A(eat(2026, 12, 3, 9), 'System', 'Issue escalated', 'ROCK-0047', 'Open', 'Escalated', 'Urgent water SLA 4 h breached');
  const recentVerified = verified.filter((p) => p.verifiedAt! >= eat(2026, 11, 20)).slice(-25);
  for (const p of recentVerified) {
    const u = units.find((x) => x.id === p.unitId)!;
    A(p.verifiedAt!, 'Mary Wanjiku', 'Payment verified', `${u.code} · ${p.code}`, 'Submitted', `Verified ${fmtKES(p.amount)}`, `Seen on Family Bank statement ${p.statementRef}`);
  }
  audit.sort((a, b) => b.at.localeCompare(a.at));

  const chargeTypes: ChargeType[] = [
    { id: 'ct-water', name: 'Water', rate: WATER_RATE, per: 'm³', versions: [
      { rate: kes(130), effectiveFrom: '2024-01-01', reason: 'Initial', at: eat(2023, 12, 15), by: 'Mary Wanjiku' },
      { rate: WATER_RATE, effectiveFrom: '2025-07-01', reason: 'County tariff increase', at: eat(2025, 6, 1), by: 'Mary Wanjiku' }] },
    { id: 'ct-garbage', name: 'Garbage', rate: GARBAGE, per: 'month', versions: [
      { rate: GARBAGE, effectiveFrom: '2024-01-01', reason: 'Initial', at: eat(2023, 12, 15), by: 'Mary Wanjiku' }] },
  ];

  return {
    orgs, properties, users, memberships, units, tenancies, invoices, charges, credits: [], payments, issues, readings, announcements,
    notifications, sms, audit, chargeTypes,
    settings: { dueDay: 1, graceDay: 5, latePenalty: false, slaNormalHours: 48, slaUrgentHours: 4, readingWindowDays: 3 },
    collectionHistory: [
      { month: '2026-01', rate: 91.2 }, { month: '2026-02', rate: 88.4 }, { month: '2026-03', rate: 93.1 }, { month: '2026-04', rate: 90.6 }, { month: '2026-05', rate: 94.3 },
    ],
    counters,
  };
}

/** Render a confirmation SMS in the Safaricom paybill style. */
export function smsFor(code: string, amount: number, account: string, paidAt: string, balanceKsh = 1250) {
  const d = new Date(new Date(paidAt).getTime() + 3 * 3600000);
  const h = d.getUTCHours();
  const money = (c: number) => (c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${code} Confirmed. Ksh${money(amount)} sent to ROCK HOLDINGS for account ${account} on ${d.getUTCDate()}/${d.getUTCMonth() + 1}/${String(d.getUTCFullYear()).slice(2)} at ${h % 12 || 12}:${String(d.getUTCMinutes()).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'} New M-PESA balance is Ksh${money(balanceKsh * 100)}. Transaction cost, Ksh0.00.`;
}
