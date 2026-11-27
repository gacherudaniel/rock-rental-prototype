/** Zustand store: the single source of mock data, persisted to localStorage, with a reset() action. */
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import type { Cents, IssueCategory, MeterReading, Payment, Role, Tenancy } from '@/domain/types';
import { buildSeed, CARETAKER_ID, DEMO_NOW, DEMO_TENANT_ID, LANDLORD_ID, ADMIN_ID, PROPERTY_ID, type SeedData } from './seed';
import { findDuplicate, normaliseRef } from '@/domain/mpesa';
import { previewAllocation, balance } from '@/domain/ledger';
import { prorate } from '@/domain/proration';
import { eat, fmtDate, fmtKES, monthKey, monthLabel } from '@/domain/format';
import { advanceClock, plusHours } from './demoClock';
import { currentRent, currentRound, ledgerFor, lastReadingValue, readingFor, unitById, userById, userName } from './selectors';
import { audit, billReading, consumption, landlordIds, nid, notify, sendSms, toast, type Conflict, type Draft, type Health, type OutboxItem, type RoleDef, type ToastItem } from './ops';

export const PERMISSIONS: { code: string; label: string; never?: boolean }[] = [
  { code: 'payments.view', label: 'View payments' }, { code: 'payments.verify', label: 'Verify payments' },
  { code: 'payments.record', label: 'Record payment' }, { code: 'payments.reverse', label: 'Reverse payment' },
  { code: 'invoices.adjust', label: 'Add adjustment' }, { code: 'money.totals', label: 'See money totals' },
  { code: 'tenancies.register', label: 'Register tenant' }, { code: 'tenancies.approve', label: 'Approve tenancy' },
  { code: 'readings.capture', label: 'Capture readings' }, { code: 'readings.resolve', label: 'Resolve disputed readings' },
  { code: 'issues.manage', label: 'Manage issues' }, { code: 'announcements.post', label: 'Post announcements' },
  { code: 'reports.view', label: 'View reports' }, { code: 'settings.edit', label: 'Edit settings' },
  { code: 'users.manage', label: 'Manage users' }, { code: 'audit.view', label: 'View audit log' },
  { code: 'finance.delete', label: 'Delete financial records', never: true }, { code: 'payments.edit_verified', label: 'Edit verified payment', never: true },
];
const LANDLORD_PERMS = PERMISSIONS.filter((p) => !p.never).map((p) => p.code);
const defaultRoles = (): RoleDef[] => [
  { id: 'landlord', name: 'Landlord', builtIn: true, perms: LANDLORD_PERMS },
  { id: 'caretaker', name: 'Caretaker', builtIn: true, perms: ['payments.view', 'tenancies.register', 'readings.capture', 'issues.manage', 'announcements.post'] },
  { id: 'tenant', name: 'Tenant', builtIn: true, perms: [] },
  { id: 'admin', name: 'Platform admin', builtIn: true, perms: ['users.manage', 'settings.edit', 'audit.view', 'reports.view'] },
];
const defaultHealth = (): Health => ({
  lastInvoiceRun: eat(2026, 12, 1, 0, 5), lastInvoiceCount: 28, failedSms: 2, smsSpend: 14600,
  jobs: [
    { name: 'Monthly invoice run', lastRun: eat(2026, 12, 1, 0, 5), status: 'OK' },
    { name: 'Overdue notices', lastRun: eat(2026, 11, 6, 8, 0), status: 'OK' },
    { name: 'Monthly summary', lastRun: eat(2026, 11, 6, 8, 0), status: 'OK' },
    { name: 'SLA escalation check (every 15 min)', lastRun: eat(2026, 12, 3, 9, 45), status: 'OK' },
    { name: 'Reading auto-accept (hourly)', lastRun: eat(2026, 12, 3, 9, 0), status: 'OK' },
    { name: 'SMS delivery (Africa\'s Talking)', lastRun: eat(2026, 12, 3, 9, 50), status: 'Failed' },
  ],
});

export interface MobileSession { userId: string; role: Role }
export interface UiState {
  now: string; online: boolean;
  session: { app: 'web' | 'mobile'; role: Role; userId: string };
  tenantPersonaId: string;
  mobileSession: MobileSession | null;
  privacyAccepted: string[];
  pinOkUntil: number;
  toastQueue: ToastItem[]; outbox: OutboxItem[]; conflicts: Conflict[]; conflictSimulated: boolean;
  roles: RoleDef[]; health: Health; invites: { phone: string; name: string; role: Role; at: string }[];
  syncing: boolean; smsPanelOpen: boolean;
}
export type State = SeedData & UiState;

type Result = { ok: true; message?: string; id?: string } | { ok: false; error: string };
export interface Actions {
  reset(): void;
  setSession(app: 'web' | 'mobile', role: Role, userId?: string): void;
  setTenantPersona(userId: string): void;
  completeMobileLogin(userId: string, role: Role): void;
  acceptPrivacy(userId: string): void;
  logoutMobile(): void;
  setOnline(on: boolean): void;
  setSmsPanel(open: boolean): void;
  markPinOk(): void;
  consumeToasts(): ToastItem[];
  markNotificationsRead(userId: string): void;

  submitPayment(p: { tenancyId: string; code: string; amount: Cents; paidAt: string; receiver: string; account: string; smsText?: string; manual?: boolean }): Result;
  verifyPayment(id: string, statementRef?: string): Result;
  rejectPayment(id: string, reason: string, note?: string): Result;
  correctPaymentAmount(id: string, amount: Cents, reason: string): Result;
  recordPayment(p: { tenancyId: string; code: string; amount: Cents; paidAt: string; method: Payment['method']; statementRef?: string }): Result;
  reversePayment(id: string, reason: string): Result;
  addAdjustment(a: { tenancyId: string; invoiceId?: string; kind: 'debit' | 'credit-note' | 'waiver'; amount: Cents; reason: string }): Result;

  registerTenant(t: { name: string; phone: string; idNumber: string; unitId: string; moveIn: string; deposit: Cents }): Result;
  approveTenancy(id: string): Result;
  rejectTenancy(id: string, reason: string): Result;
  editTenancy(id: string, patch: Partial<Pick<Tenancy, 'moveIn' | 'deposit'>>): Result;
  giveNotice(id: string, moveOut: string): Result;
  endTenancy(id: string, s: { moveOut: string; finalReading?: number; deductions: { label: string; amount: Cents }[] }): Result;

  captureReading(r: { unitId: string; current: number; photo?: string; meterReplaced?: boolean }): Result;
  confirmReading(id: string): Result;
  disputeReading(id: string, note: string): Result;
  resolveReading(id: string, how: 'keep' | 'correct' | 'reread', value?: number, reason?: string): Result;

  reportIssue(i: { unitId: string | null; category: IssueCategory; priority: 'Urgent' | 'Normal'; description: string; photos: string[] }): Result;
  issueAction(id: string, action: IssueAction, note?: string, photo?: string): Result;

  postAnnouncement(a: { title: string; body: string; audience: string; urgent: boolean; smsCount: number }): Result;
  updateRent(unitIds: string[], amount: Cents, effectiveFrom: string, reason: string): Result;
  updateChargeRate(id: string, rate: Cents, effectiveFrom: string, reason: string): Result;
  updateSettings(patch: Partial<SeedData['settings']>, reason: string): Result;
  inviteUser(phone: string, name: string, role: Role): Result;
  togglePerm(roleId: string, perm: string): void;
  createRole(name: string): void;
  onboardProperty(p: { name: string; city: string; paybill: string; bank: string; accountName: string; prefix: string; from: number; to: number; type: 'Bedsitter' | 'One-bedroom'; rent: Cents; landlordName: string; caretakerName: string }): Result;

  timeTravel(kind: '+5h' | '+3d' | 'jan1' | 'jan6'): void;
  syncNext(): Result & { remaining: number };
  setSyncing(v: boolean): void;
}
export type IssueAction = 'acknowledge' | 'in_progress' | 'waiting' | 'note' | 'escalate' | 'resolve' | 'confirm' | 'reopen' | 'close' | 'plusone';

const freshUi = (): UiState => ({
  now: DEMO_NOW, online: true, session: { app: 'web', role: 'landlord', userId: LANDLORD_ID }, tenantPersonaId: DEMO_TENANT_ID,
  mobileSession: null, privacyAccepted: [], pinOkUntil: 0, toastQueue: [], outbox: [], conflicts: [], conflictSimulated: false,
  roles: defaultRoles(), health: defaultHealth(), invites: [], syncing: false, smsPanelOpen: false,
});
const initial = (): State => ({ ...buildSeed(), ...freshUi() });

const defaultUserFor = (role: Role, tenantId: string) => (role === 'landlord' ? LANDLORD_ID : role === 'caretaker' ? CARETAKER_ID : role === 'admin' ? ADMIN_ID : tenantId);
const err = (error: string): Result => ({ ok: false, error });

// Safe storage: the artifact viewer may block localStorage.
const safeStorage = createJSONStorage(() => {
  try { const k = '__rock_test'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return localStorage; } catch {
    const mem = new Map<string, string>();
    return { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
  }
});

export const useStore = create<State & Actions>()(persist(immer((set, get) => {
  /** Run a mutation on the draft, as the current session's user. */
  const mut = <R,>(fn: (d: Draft, actor: string) => R): R => {
    let out!: R;
    set((s) => { out = fn(s as unknown as Draft, s.session.app === 'mobile' && s.mobileSession ? s.mobileSession.userId : s.session.userId); });
    return out;
  };

  const doCaptureReading = (d: Draft, actor: string, r: { unitId: string; current: number; photo?: string; meterReplaced?: boolean }, at?: string): Result => {
    const round = currentRound(d);
    const existing = readingFor(d, r.unitId, round);
    if (existing && existing.status === 'accepted') return err('This unit\'s reading is already accepted for this round. Ask the landlord to correct it.');
    const prev = existing ? existing.previous : lastReadingValue(d, r.unitId, round);
    if (r.current < prev && !r.meterReplaced) return err(`New reading ${r.current} is lower than the previous ${prev}. Tick "Meter replaced" if the meter was changed.`);
    if (existing) existing.superseded = true;
    const capturedAt = at ?? d.now;
    const rd: MeterReading = { id: nid(d, 'rd'), unitId: r.unitId, round, previous: prev, current: r.current, capturedAt, capturedBy: actor, photo: r.photo ?? 'placeholder',
      meterReplaced: r.meterReplaced, status: 'pending', autoAcceptAt: plusHours(d.now, d.settings.readingWindowDays * 24) };
    d.readings.push(rd);
    const unit = unitById(d, r.unitId)!;
    const t = d.tenancies.find((x) => x.unitId === r.unitId && x.status === 'active');
    const m3 = consumption(rd);
    if (t) {
      notify(d, t.tenantId, 'Confirm your water reading', `New reading ${rd.current} (${m3.toFixed(1)} m³ = ${fmtKES(Math.round(m3 * 15000))}). Confirm or dispute within ${d.settings.readingWindowDays} days.`, '/m/t/reading');
    } else { rd.status = 'accepted'; rd.acceptedAt = d.now; rd.acceptedHow = 'auto'; }
    audit(d, actor, existing ? 'Reading re-captured' : 'Reading captured', `${unit.code} ${monthLabel(round, true)}`, existing ? String(existing.current) : undefined, String(r.current));
    return { ok: true, id: rd.id };
  };

  const doIssueAction = (d: Draft, actor: string, id: string, action: IssueAction, note?: string, photo?: string, at?: string): Result => {
    const i = d.issues.find((x) => x.id === id);
    if (!i) return err('Issue not found');
    const when = at ?? d.now;
    const push = (type: string) => i.events.push({ at: when, by: actor, type, note, photo });
    const tenantId = i.unitId ? d.tenancies.find((t) => t.unitId === i.unitId && t.status === 'active')?.tenantId : i.createdBy;
    if (i.status === 'closed' && action !== 'plusone') {
      if (action === 'note') { push('Note added after close'); return { ok: true }; }
      return err('This issue is already closed.');
    }
    switch (action) {
      case 'acknowledge': i.status = 'acknowledged'; push('Acknowledged'); break;
      case 'in_progress': i.status = 'in_progress'; push('In progress'); break;
      case 'waiting': i.status = 'waiting'; push('Waiting for parts'); break;
      case 'note': push(photo ? 'Photo added' : 'Note added'); break;
      case 'escalate': i.escalatedAt = when; i.escalationNotified = true; push('Escalated to landlord');
        landlordIds(d).forEach((l) => notify(d, l, `Issue escalated by caretaker: ${i.code}`, i.title, `/m/l/issues/${i.id}`)); break;
      case 'resolve':
        if (!note?.trim()) return err('Add a note saying what was done.');
        i.status = 'resolved'; i.resolvedAt = when; push('Marked resolved');
        if (tenantId) { notify(d, tenantId, `${i.title}: resolved`, 'Is it fixed? Confirm or reopen within 3 days.', `/m/t/issues/${i.id}`); }
        break;
      case 'confirm': i.status = 'closed'; i.closedAt = when; push('Tenant confirmed fix'); break;
      case 'reopen':
        if (!note?.trim()) return err('Tell the caretaker what is still wrong.');
        i.status = 'reopened'; i.reopenCount += 1; i.resolvedAt = undefined; push('Reopened by tenant');
        notify(d, CARETAKER_ID, `Issue reopened: ${i.code}`, note); break;
      case 'close': i.status = 'closed'; i.closedAt = when; push('Closed by landlord'); break;
      case 'plusone': if (!i.plusOnes.includes(actor)) { i.plusOnes.push(actor); push('+1 (same problem)'); } break;
    }
    audit(d, actor, `Issue ${action.replace('_', ' ')}`, i.code, undefined, i.status, note);
    return { ok: true };
  };

  return {
    ...initial(),

    reset: () => set(() => ({ ...initial(), toastQueue: [{ id: 'reset', kind: 'success', title: 'Demo data reset', description: 'Back to 03/12/2026 10:00' }] })),
    setSession: (app, role, userId) => set((s) => {
      const uid = userId ?? defaultUserFor(role, s.tenantPersonaId);
      s.session = { app, role, userId: uid };
      if (app === 'mobile') s.mobileSession = { userId: uid, role };
    }),
    setTenantPersona: (userId) => set((s) => {
      s.tenantPersonaId = userId;
      if (s.session.role === 'tenant') { s.session.userId = userId; if (s.mobileSession) s.mobileSession.userId = userId; }
    }),
    completeMobileLogin: (userId, role) => set((s) => { s.mobileSession = { userId, role }; s.session = { app: 'mobile', role, userId }; if (role === 'landlord') s.pinOkUntil = Date.now() + 10 * 60000; }),
    acceptPrivacy: (userId) => set((s) => { if (!s.privacyAccepted.includes(userId)) s.privacyAccepted.push(userId); }),
    logoutMobile: () => set((s) => { s.mobileSession = null; }),
    setOnline: (on) => set((s) => {
      s.online = on;
      const d = s as unknown as Draft;
      if (!on && !s.conflictSimulated) {
        // A note Peter wrote earlier on a phone without signal; the landlord has since closed that issue.
        s.outbox.push({ id: nid(d, 'ob'), kind: 'issue', label: 'Note on #ROCK-0042: "Replaced bulb, checked wiring"', payload: { id: 'iss-42', action: 'note', note: 'Replaced bulb, checked wiring', conflict: true }, at: plusHours(s.now, -20) });
        s.conflictSimulated = true;
      }
      if (on) toast(d, 'info', 'Back online', s.outbox.length ? `${s.outbox.length} items waiting to sync` : undefined);
      else toast(d, 'warning', 'You are offline', 'Caretaker updates will be saved to the outbox.');
    }),
    setSmsPanel: (open) => set((s) => { s.smsPanelOpen = open; }),
    markPinOk: () => set((s) => { s.pinOkUntil = Date.now() + 10 * 60000; }),
    consumeToasts: () => { const q = get().toastQueue; if (q.length) set((s) => { s.toastQueue = []; }); return q; },
    markNotificationsRead: (userId) => set((s) => { s.notifications.forEach((n) => { if (n.userId === userId) n.read = true; }); }),

    submitPayment: (p) => mut((d, actor) => {
      if (!d.online) return err("You're offline. Connect to submit.");
      const dup = findDuplicate(p.code, d.payments);
      if (dup) return err(`This transaction code has already been submitted (${unitById(d, dup.unitId)!.code} on ${fmtDate(dup.submittedAt)}).`);
      const t = d.tenancies.find((x) => x.id === p.tenancyId)!;
      const unit = unitById(d, t.unitId)!;
      const prop = d.properties.find((x) => x.id === unit.propertyId)!;
      const flags: string[] = [];
      if (normaliseRef(p.account) !== unit.code) flags.push('Account mismatch');
      if (p.receiver && p.receiver.toUpperCase() !== prop.accountName) flags.push('Different business');
      if (p.manual) flags.push('Typed manually');
      const pay: Payment = { id: nid(d, 'pay'), tenancyId: t.id, unitId: unit.id, code: p.code.toUpperCase(), amount: p.amount, paidAt: p.paidAt, receiver: p.receiver, account: normaliseRef(p.account),
        method: 'M-Pesa paybill', status: 'submitted', submittedAt: d.now, submittedBy: actor, smsText: p.smsText, flags };
      d.payments.push(pay);
      landlordIds(d).forEach((l) => notify(d, l, `Payment to verify: ${unit.code}`, `${fmtKES(p.amount)} · ${pay.code}`, `/m/l/verify/${pay.id}`));
      audit(d, actor, 'Payment submitted', `${unit.code} · ${pay.code}`, undefined, fmtKES(p.amount));
      return { ok: true, id: pay.id };
    }),
    verifyPayment: (id, statementRef) => mut((d, actor) => {
      const p = d.payments.find((x) => x.id === id);
      if (!p || p.status !== 'submitted') return err('This payment is no longer waiting for verification.');
      const L = ledgerFor(d, p.tenancyId);
      const res = previewAllocation(p.amount, L);
      p.status = 'verified'; p.verifiedAt = d.now; p.verifiedBy = actor; p.statementRef = statementRef || undefined;
      p.allocations = res.allocations; p.creditAfter = res.credit;
      p.receiptNo = `RCT-ROCK-${d.now.slice(0, 4)}-${String(++d.counters.receipt).padStart(5, '0')}`;
      p.balanceAfter = balance(ledgerFor(d, p.tenancyId));
      const t = d.tenancies.find((x) => x.id === p.tenancyId)!; const unit = unitById(d, p.unitId)!;
      notify(d, t.tenantId, 'Payment confirmed', `${fmtKES(p.amount)} (${p.code}) verified. Receipt ${p.receiptNo}. Balance ${fmtKES(Math.max(0, p.balanceAfter))}.`, `/m/t/receipts/${p.id}`);
      sendSms(d, t.tenantId, 'Receipt', `ROCK Apartments: ${fmtKES(p.amount)} for ${unit.code} received. Receipt ${p.receiptNo}. Balance ${fmtKES(Math.max(0, p.balanceAfter))}. Thank you.`);
      audit(d, actor, 'Payment verified', `${unit.code} · ${p.code}`, 'Submitted', `Verified ${fmtKES(p.amount)}`, statementRef ? `Seen on Family Bank statement ${statementRef}` : 'Seen on Family Bank statement');
      return { ok: true, message: `Verified. Receipt sent to ${userById(d, t.tenantId)!.name.split(' ')[0]}.` };
    }),
    rejectPayment: (id, reason, note) => mut((d, actor) => {
      const p = d.payments.find((x) => x.id === id);
      if (!p || p.status !== 'submitted') return err('This payment is no longer waiting for verification.');
      if (reason === 'Other' && !note?.trim()) return err('Add a note for "Other".');
      p.status = 'rejected'; p.rejectedAt = d.now; p.rejectReason = reason; p.rejectNote = note;
      const t = d.tenancies.find((x) => x.id === p.tenancyId)!; const unit = unitById(d, p.unitId)!;
      notify(d, t.tenantId, 'Payment not confirmed', `${p.code} (${fmtKES(p.amount)}) was not confirmed: ${reason}${note ? ` — ${note}` : ''}. Contact Mary if you think this is wrong.`, '/m/t/notifications');
      sendSms(d, t.tenantId, 'Payment rejected', `ROCK Apartments: payment ${p.code} for ${unit.code} was not confirmed (${reason}). Open the app for details.`);
      audit(d, actor, 'Payment rejected', `${unit.code} · ${p.code}`, 'Submitted', 'Rejected', `${reason}${note ? `: ${note}` : ''}`);
      return { ok: true };
    }),
    correctPaymentAmount: (id, amount, reason) => mut((d, actor) => {
      const p = d.payments.find((x) => x.id === id);
      if (!p || p.status !== 'submitted') return err('Only submitted payments can be corrected.');
      if (!reason.trim()) return err('A reason is required.');
      const before = p.amount;
      p.correctedFrom = before; p.amount = amount; p.correctionReason = reason; if (!p.flags.includes('Amount corrected')) p.flags.push('Amount corrected');
      audit(d, actor, 'Payment amount corrected', `${unitById(d, p.unitId)!.code} · ${p.code}`, fmtKES(before), fmtKES(amount), reason);
      return { ok: true };
    }),
    recordPayment: (r) => {
      const res = mut((d, actor): Result => {
        if (findDuplicate(r.code, d.payments)) return err('This transaction code is already recorded.');
        const t = d.tenancies.find((x) => x.id === r.tenancyId)!; const unit = unitById(d, t.unitId)!;
        const pay: Payment = { id: nid(d, 'pay'), tenancyId: t.id, unitId: unit.id, code: r.code.toUpperCase(), amount: r.amount, paidAt: r.paidAt, receiver: 'ROCK HOLDINGS', account: unit.code,
          method: r.method, status: 'submitted', submittedAt: d.now, submittedBy: actor, flags: ['Recorded by landlord'] };
        d.payments.push(pay);
        return { ok: true, id: pay.id };
      });
      if (!res.ok) return res;
      const v = get().verifyPayment(res.id!, r.statementRef);
      return v.ok ? { ok: true, id: res.id, message: 'Payment recorded and verified.' } : v;
    },
    reversePayment: (id, reason) => mut((d, actor) => {
      const p = d.payments.find((x) => x.id === id);
      if (!p || p.status !== 'verified' || p.reversed) return err('Only verified payments can be reversed.');
      if (reason.trim().length < 5) return err('Give a reason (at least 5 characters).');
      const chargeId = nid(d, 'ch');
      d.charges.push({ id: chargeId, tenancyId: p.tenancyId, invoiceId: null, date: d.now, category: 'reversal', amount: p.amount, description: `Reversal of ${p.receiptNo} (${p.code})`, reason, by: actor, reversalOfPaymentId: p.id });
      p.reversed = { at: d.now, by: actor, reason, chargeId };
      const t = d.tenancies.find((x) => x.id === p.tenancyId)!;
      notify(d, t.tenantId, 'Payment reversed', `Receipt ${p.receiptNo} (${fmtKES(p.amount)}) was reversed: ${reason}`);
      audit(d, actor, 'Payment reversed', `${unitById(d, p.unitId)!.code} · ${p.receiptNo}`, 'Verified', 'Reversed (contra entry added)', reason);
      return { ok: true };
    }),
    addAdjustment: (a) => mut((d, actor) => {
      if (a.reason.trim().length < 10) return err('Reason must be at least 10 characters.');
      if (a.amount <= 0) return err('Enter an amount above zero.');
      const unit = unitById(d, d.tenancies.find((t) => t.id === a.tenancyId)!.unitId)!;
      if (a.kind === 'debit') d.charges.push({ id: nid(d, 'ch'), tenancyId: a.tenancyId, invoiceId: a.invoiceId ?? null, date: d.now, category: 'other', amount: a.amount, description: `Debit: ${a.reason}`, reason: a.reason, by: actor });
      else d.credits.push({ id: nid(d, 'cr'), tenancyId: a.tenancyId, date: d.now, kind: a.kind, amount: a.amount, reason: a.reason, by: actor, invoiceId: a.invoiceId });
      audit(d, actor, `Adjustment: ${a.kind}`, unit.code, undefined, fmtKES(a.amount), a.reason);
      return { ok: true };
    }),

    registerTenant: (t) => mut((d, actor) => {
      if (d.tenancies.some((x) => x.unitId === t.unitId && ['active', 'pending', 'reserved'].includes(x.status))) return err('That unit is not vacant.');
      if (!t.name.trim() || t.phone.replace(/\D/g, '').length < 9 || t.idNumber.length < 6) return err('Fill in name, phone and ID number.');
      const uid = nid(d, 'u-t');
      d.users.push({ id: uid, name: t.name.trim(), phone: `+254${t.phone.replace(/\D/g, '').slice(-9)}`, roles: ['tenant'], idNumber: t.idNumber });
      d.memberships.push({ userId: uid, propertyId: PROPERTY_ID, role: 'tenant' });
      const id = nid(d, 'ten');
      d.tenancies.push({ id, unitId: t.unitId, tenantId: uid, status: 'pending', moveIn: t.moveIn, deposit: t.deposit, createdBy: actor, createdAt: d.now });
      const unit = unitById(d, t.unitId)!;
      landlordIds(d).forEach((l) => notify(d, l, `Tenancy awaiting approval: ${unit.code}`, `${userName(d, actor)} registered ${t.name} for ${unit.code}.`, '/m/l/approvals'));
      audit(d, actor, 'Tenant registered', `${unit.code} · ${t.name}`, undefined, 'Pending landlord approval');
      return { ok: true, id };
    }),
    approveTenancy: (id) => mut((d, actor) => {
      const t = d.tenancies.find((x) => x.id === id);
      if (!t || t.status !== 'pending') return err('Not pending.');
      const unit = unitById(d, t.unitId)!;
      t.status = t.moveIn <= d.now.slice(0, 10) ? 'active' : 'reserved'; t.approvedBy = actor; t.approvedAt = d.now;
      const month = t.moveIn.slice(0, 7);
      const inv = { id: nid(d, 'inv'), number: `INV-ROCK-${month.slice(0, 4)}-${String(++d.counters.invoice).padStart(5, '0')}`, tenancyId: t.id, unitId: unit.id, month, issuedAt: d.now, dueAt: t.moveIn, kind: 'move-in' as const };
      d.invoices.push(inv);
      const rent = currentRent(unit, t.moveIn);
      const pr = prorate(rent, t.moveIn);
      const [y, m] = t.moveIn.split('-').map(Number);
      const dim = new Date(Date.UTC(y, m, 0)).getUTCDate();
      d.charges.push({ id: nid(d, 'ch'), tenancyId: t.id, invoiceId: inv.id, date: d.now, category: 'deposit', amount: t.deposit, description: 'Deposit' });
      d.charges.push({ id: nid(d, 'ch'), tenancyId: t.id, invoiceId: inv.id, date: d.now, category: 'rent', amount: pr, description: `Prorated rent ${Number(t.moveIn.slice(8))}–${dim} ${monthLabel(month, true).slice(0, 3)}` });
      const total = t.deposit + pr;
      notify(d, t.tenantId, 'Welcome to ROCK Apartments', `Your tenancy for ${unit.code} is approved. Move-in invoice ${fmtKES(total)} (deposit + prorated rent). Pay before move-in.`, '/m/t/statement');
      sendSms(d, t.tenantId, 'Welcome', `ROCK Apartments: tenancy for ${unit.code} approved. Pay ${fmtKES(total)} to Paybill 123456, Account ${unit.code} before move-in on ${fmtDate(t.moveIn)}.`);
      notify(d, t.createdBy, `Tenancy approved: ${unit.code}`, `Mary approved ${userName(d, t.tenantId)}.`);
      audit(d, actor, 'Tenancy approved', `${unit.code} · ${userName(d, t.tenantId)}`, 'Pending', t.status === 'active' ? 'Active' : 'Reserved', `Move-in invoice ${inv.number} ${fmtKES(total)}`);
      return { ok: true, message: `Approved. Move-in invoice ${fmtKES(total)} created.` };
    }),
    rejectTenancy: (id, reason) => mut((d, actor) => {
      const t = d.tenancies.find((x) => x.id === id);
      if (!t || t.status !== 'pending') return err('Not pending.');
      if (!reason.trim()) return err('A reason is required.');
      t.status = 'rejected'; t.rejectReason = reason;
      notify(d, t.createdBy, `Tenancy rejected: ${unitById(d, t.unitId)!.code}`, reason);
      audit(d, actor, 'Tenancy rejected', `${unitById(d, t.unitId)!.code} · ${userName(d, t.tenantId)}`, 'Pending', 'Rejected', reason);
      return { ok: true };
    }),
    editTenancy: (id, patch) => mut((d, actor) => {
      const t = d.tenancies.find((x) => x.id === id); if (!t) return err('Not found');
      const before = `${fmtDate(t.moveIn)}, deposit ${fmtKES(t.deposit)}`;
      Object.assign(t, patch);
      audit(d, actor, 'Tenancy edited', unitById(d, t.unitId)!.code, before, `${fmtDate(t.moveIn)}, deposit ${fmtKES(t.deposit)}`);
      return { ok: true };
    }),
    giveNotice: (id, moveOut) => mut((d, actor) => {
      const t = d.tenancies.find((x) => x.id === id); if (!t) return err('Not found');
      t.noticeGivenAt = d.now; t.noticeMoveOut = moveOut;
      notify(d, t.tenantId, 'Notice recorded', `Move-out date ${fmtDate(moveOut)}.`);
      audit(d, actor, 'Notice given', unitById(d, t.unitId)!.code, undefined, `Move out ${fmtDate(moveOut)}`);
      return { ok: true };
    }),
    endTenancy: (id, s) => mut((d, actor) => {
      const t = d.tenancies.find((x) => x.id === id); if (!t || t.status !== 'active') return err('Not an active tenancy.');
      const unit = unitById(d, t.unitId)!;
      const inv = { id: nid(d, 'inv'), number: `INV-ROCK-${d.now.slice(0, 4)}-${String(++d.counters.invoice).padStart(5, '0')}`, tenancyId: t.id, unitId: unit.id, month: monthKey(d.now), issuedAt: d.now, dueAt: s.moveOut, kind: 'final' as const };
      d.invoices.push(inv);
      if (s.finalReading !== undefined) {
        const prev = lastReadingValue(d, unit.id, '9999-99');
        const pend = d.readings.filter((r) => r.unitId === unit.id && !r.superseded).sort((a, b) => b.capturedAt.localeCompare(a.capturedAt))[0];
        const base = pend && pend.status !== 'accepted' ? pend.previous : Math.max(prev, pend?.current ?? 0);
        const m3 = Math.max(0, Math.round((s.finalReading - base) * 10) / 10);
        if (pend && pend.status !== 'accepted') pend.superseded = true;
        if (m3 > 0) d.charges.push({ id: nid(d, 'ch'), tenancyId: t.id, invoiceId: inv.id, date: d.now, category: 'water', amount: Math.round(m3 * 15000), description: `Final water ${m3.toFixed(1)} m³` });
      }
      const outstanding = Math.max(0, balance(ledgerFor(d, t.id)));
      const credit = Math.max(0, -balance(ledgerFor(d, t.id)));
      const ded = s.deductions.reduce((a, x) => a + x.amount, 0);
      for (const x of s.deductions) d.charges.push({ id: nid(d, 'ch'), tenancyId: t.id, invoiceId: inv.id, date: d.now, category: 'other', amount: x.amount, description: `Deduction: ${x.label}`, reason: x.label, by: actor });
      const applied = Math.min(t.deposit, outstanding + ded);
      if (applied > 0) d.credits.push({ id: nid(d, 'cr'), tenancyId: t.id, date: d.now, kind: 'deposit-applied', amount: applied, reason: 'Deposit applied on move-out', by: actor, invoiceId: inv.id });
      const refund = t.deposit - ded - outstanding + credit;
      t.status = 'ended'; t.moveOut = s.moveOut;
      t.settlement = { moveOut: s.moveOut, finalReading: s.finalReading, deductions: s.deductions, deposit: t.deposit, outstanding, credit, refund, at: d.now };
      notify(d, t.tenantId, 'Tenancy ended', `Final statement ready. Refund ${fmtKES(Math.max(0, refund))}.`);
      audit(d, actor, 'Tenancy ended', `${unit.code} · ${userName(d, t.tenantId)}`, 'Active', 'Ended', `Refund ${fmtKES(refund)}`);
      return { ok: true, message: `Tenancy ended. ${unit.code} is now vacant.` };
    }),

    captureReading: (r) => mut((d, actor) => {
      if (!d.online) {
        const unit = unitById(d, r.unitId)!;
        d.outbox.push({ id: nid(d, 'ob'), kind: 'reading', label: `Reading ${unit.code}: ${r.current}`, payload: r, at: d.now });
        return { ok: true, message: 'Saved offline. Will sync when you are back online.' };
      }
      return doCaptureReading(d, actor, r);
    }),
    confirmReading: (id) => mut((d, actor) => {
      const r = d.readings.find((x) => x.id === id); if (!r || r.status !== 'pending') return err('This reading is no longer pending.');
      r.status = 'accepted'; r.acceptedAt = d.now; r.acceptedHow = 'tenant'; billReading(d, r);
      audit(d, actor, 'Reading confirmed', unitById(d, r.unitId)!.code, 'Pending', 'Accepted');
      return { ok: true };
    }),
    disputeReading: (id, note) => mut((d, actor) => {
      const r = d.readings.find((x) => x.id === id); if (!r || r.status !== 'pending') return err('This reading is no longer pending.');
      if (!note.trim()) return err('Tell us why you disagree.');
      r.status = 'disputed'; r.disputeNote = note;
      landlordIds(d).forEach((l) => notify(d, l, `Reading disputed: ${unitById(d, r.unitId)!.code}`, note, '/m/l/approvals'));
      notify(d, CARETAKER_ID, `Reading disputed: ${unitById(d, r.unitId)!.code}`, note);
      audit(d, actor, 'Reading disputed', unitById(d, r.unitId)!.code, 'Pending', 'Disputed', note);
      return { ok: true };
    }),
    resolveReading: (id, how, value, reason) => mut((d, actor) => {
      const r = d.readings.find((x) => x.id === id); if (!r || r.status !== 'disputed') return err('Not disputed.');
      const unit = unitById(d, r.unitId)!;
      const t = d.tenancies.find((x) => x.unitId === r.unitId && x.status === 'active');
      if (how === 'correct') {
        if (value === undefined || Number.isNaN(value)) return err('Enter the corrected reading.');
        if (!reason?.trim()) return err('A reason is required.');
        if (value < r.previous) return err('Corrected reading cannot be below the previous reading.');
        const before = r.current; r.current = value; r.status = 'accepted'; r.acceptedAt = d.now; r.acceptedHow = 'landlord'; r.resolution = `Corrected ${before} → ${value}: ${reason}`;
        billReading(d, r);
        audit(d, actor, 'Reading corrected', unit.code, String(before), String(value), reason);
      } else if (how === 'keep') {
        r.status = 'accepted'; r.acceptedAt = d.now; r.acceptedHow = 'landlord'; r.resolution = `Kept: ${reason || 'Reading checked'}`; billReading(d, r);
        audit(d, actor, 'Reading kept', unit.code, 'Disputed', 'Accepted', reason);
      } else {
        r.status = 'reread'; r.resolution = 'Re-read requested';
        notify(d, CARETAKER_ID, `Re-read meter: ${unit.code}`, 'The landlord asked for a new reading.');
        audit(d, actor, 'Re-read requested', unit.code, 'Disputed', 'Re-read', reason);
      }
      if (t) notify(d, t.tenantId, 'Your reading dispute was reviewed', r.resolution!);
      return { ok: true };
    }),

    reportIssue: (i) => mut((d, actor) => {
      if (!d.online) return err("You're offline. Connect to submit.");
      const n = ++d.counters.issue;
      const id = `iss-${n}`;
      const title = i.description.split(/[.\n]/)[0].slice(0, 60) || `${i.category} problem`;
      d.issues.push({ id, code: `ROCK-${String(n).padStart(4, '0')}`, propertyId: PROPERTY_ID, unitId: i.unitId, category: i.category, priority: i.priority, title, description: i.description, photos: i.photos,
        status: 'open', createdAt: d.now, createdBy: actor, reopenCount: 0, plusOnes: [], events: [{ at: d.now, by: actor, type: 'Reported', note: i.description }] });
      notify(d, CARETAKER_ID, `New ${i.priority.toLowerCase()} issue: ${i.unitId ? unitById(d, i.unitId)!.code : 'Common area'}`, title, `/m/c/issues/${id}`);
      audit(d, actor, 'Issue reported', `ROCK-${String(n).padStart(4, '0')}`, undefined, `${i.category} · ${i.priority}`);
      return { ok: true, id };
    }),
    issueAction: (id, action, note, photo) => mut((d, actor) => {
      const role = d.session.role;
      if (!d.online && role === 'caretaker') {
        const i = d.issues.find((x) => x.id === id)!;
        d.outbox.push({ id: nid(d, 'ob'), kind: 'issue', label: `${i.code}: ${action.replace('_', ' ')}${note ? ` "${note}"` : ''}`, payload: { id, action, note, photo }, at: d.now });
        return { ok: true, message: 'Saved offline. Will sync when you are back online.' };
      }
      if (!d.online && role === 'tenant') return err("You're offline. Connect to submit.");
      return doIssueAction(d, actor, id, action, note, photo);
    }),

    postAnnouncement: (a) => mut((d, actor) => {
      if (!a.title.trim() || !a.body.trim()) return err('Add a title and a message.');
      d.announcements.unshift({ id: nid(d, 'ann'), propertyId: PROPERTY_ID, title: a.title, body: a.body, at: d.now, by: actor, urgent: a.urgent, audience: a.audience, smsCount: a.urgent ? a.smsCount : 0 });
      const targets = d.tenancies.filter((t) => t.status === 'active');
      for (const t of targets) {
        notify(d, t.tenantId, a.title, a.body, '/m/t/announcements');
        if (a.urgent) sendSms(d, t.tenantId, 'Urgent announcement', `ROCK Apartments: ${a.title}. ${a.body}`);
      }
      audit(d, actor, 'Announcement posted', a.title, undefined, a.urgent ? `${a.smsCount} SMS` : 'In-app');
      return { ok: true };
    }),
    updateRent: (unitIds, amount, effectiveFrom, reason) => mut((d, actor) => {
      if (!reason.trim()) return err('A reason is required.');
      if (!unitIds.length) return err('Select at least one unit.');
      for (const id of unitIds) {
        const u = unitById(d, id)!;
        u.rentHistory.push({ amount, effectiveFrom, reason, by: userName(d, actor), at: d.now });
      }
      audit(d, actor, 'Rent changed', `${unitIds.length} units`, undefined, `${fmtKES(amount)} from ${fmtDate(effectiveFrom)}`, reason);
      return { ok: true, message: `New rent applies from ${fmtDate(effectiveFrom)}. Past invoices are never changed.` };
    }),
    updateChargeRate: (id, rate, effectiveFrom, reason) => mut((d, actor) => {
      const ct = d.chargeTypes.find((c) => c.id === id)!;
      if (!reason.trim()) return err('A reason is required.');
      const before = ct.rate;
      ct.versions.push({ rate, effectiveFrom, reason, at: d.now, by: userName(d, actor) });
      if (effectiveFrom <= d.now.slice(0, 10)) ct.rate = rate;
      audit(d, actor, 'Charge rate changed', ct.name, fmtKES(before), `${fmtKES(rate)} from ${fmtDate(effectiveFrom)}`, reason);
      return { ok: true };
    }),
    updateSettings: (patch, reason) => mut((d, actor) => {
      const before = JSON.stringify(d.settings);
      Object.assign(d.settings, patch);
      const changed = Object.keys(patch).join(', ');
      audit(d, actor, 'Settings changed', changed, before, JSON.stringify(d.settings), reason || 'Updated in settings');
      return { ok: true };
    }),
    inviteUser: (phone, name, role) => mut((d, actor) => {
      if (phone.replace(/\D/g, '').length < 9 || !name.trim()) return err('Enter a name and a 9-digit phone number.');
      const ph = `+254${phone.replace(/\D/g, '').slice(-9)}`;
      d.invites.push({ phone: ph, name, role, at: d.now });
      const uid = nid(d, 'u');
      d.users.push({ id: uid, name, phone: ph, roles: [role] });
      d.memberships.push({ userId: uid, propertyId: PROPERTY_ID, role });
      d.sms.unshift({ id: nid(d, 'sms'), to: name, phone: ph, at: d.now, kind: 'Invite', text: `You have been added to ROCK Apartments on ROCK Rental as ${role}. Download the app and log in with this number.` });
      audit(d, actor, 'User invited', name, undefined, role);
      return { ok: true };
    }),
    togglePerm: (roleId, perm) => set((s) => {
      if (PERMISSIONS.find((p) => p.code === perm)?.never) return;
      const r = s.roles.find((x) => x.id === roleId)!;
      r.perms = r.perms.includes(perm) ? r.perms.filter((p) => p !== perm) : [...r.perms, perm];
      audit(s as unknown as Draft, s.session.userId, 'Permission changed', `${r.name}: ${perm}`, undefined, r.perms.includes(perm) ? 'Granted' : 'Removed');
    }),
    createRole: (name) => set((s) => { s.roles.push({ id: `custom-${s.roles.length}`, name, builtIn: false, perms: ['payments.view'] }); }),
    onboardProperty: (p) => mut((d, actor) => {
      const orgId = nid(d, 'org');
      d.orgs.push({ id: orgId, name: `${p.name} Holdings`, active: true });
      const pid = nid(d, 'prop');
      d.properties.push({ id: pid, orgId, name: p.name, city: p.city, active: true, paybill: p.paybill, bank: p.bank, accountName: p.accountName.toUpperCase() });
      for (let n = p.from; n <= p.to; n++) d.units.push({ id: nid(d, 'unit'), propertyId: pid, code: `${p.prefix}${n}`, type: p.type, floor: 'Ground', rentHistory: [{ amount: p.rent, effectiveFrom: d.now.slice(0, 10), reason: 'Onboarding', by: userName(d, actor), at: d.now }] });
      audit(d, actor, 'Property onboarded', p.name, undefined, `${p.to - p.from + 1} units · landlord ${p.landlordName} · caretaker ${p.caretakerName}`);
      return { ok: true, message: `${p.name} created with ${p.to - p.from + 1} units.` };
    }),

    timeTravel: (kind) => set((s) => {
      const d = s as unknown as Draft;
      const target = kind === '+5h' ? plusHours(s.now, 5) : kind === '+3d' ? plusHours(s.now, 72) : kind === 'jan1' ? eat(2027, 1, 1, 0, 10) : eat(2027, 1, 6, 9, 0);
      if (target <= s.now) { toast(d, 'info', 'Already past that date'); return; }
      advanceClock(d, target);
      toast(d, 'info', `Demo time is now ${fmtDate(s.now)} ${new Date(new Date(s.now).getTime() + 3 * 3600000).toISOString().slice(11, 16)}`);
    }),
    syncNext: () => {
      let res: Result & { remaining: number } = { ok: true, remaining: 0 };
      set((s) => {
        const d = s as unknown as Draft;
        const item = s.outbox[0];
        if (!item) { res = { ok: true, remaining: 0 }; return; }
        s.outbox.shift();
        const actor = CARETAKER_ID;
        let r: Result;
        if (item.kind === 'reading') r = doCaptureReading(d, actor, item.payload, item.at);
        else {
          const issue = s.issues.find((x) => x.id === item.payload.id);
          if (issue && issue.status === 'closed') {
            issue.events.push({ at: s.now, by: actor, type: 'Note added after close (synced)', note: item.payload.note });
            s.conflicts.push({ id: nid(d, 'cf'), at: s.now, text: `Issue #${issue.code} was already closed by the landlord. Your note was kept.` });
            r = { ok: true };
          } else r = doIssueAction(d, actor, item.payload.id, item.payload.action, item.payload.note, item.payload.photo, item.at);
        }
        if (!r.ok) s.conflicts.push({ id: nid(d, 'cf'), at: s.now, text: `${item.label}: ${r.error}` });
        res = { ...r, remaining: s.outbox.length };
      });
      return res;
    },
    setSyncing: (v) => set((s) => { s.syncing = v; }),
  };
}), {
  name: 'rock-rental-demo-v1',
  storage: safeStorage,
  partialize: (s) => { const { toastQueue: _t, syncing: _s, smsPanelOpen: _p, ...rest } = s as any; return rest; },
}));

/** Convenience hook-free access for non-React code. */
export const getState = () => useStore.getState();
export const DEMO_IDS = { LANDLORD_ID, CARETAKER_ID, ADMIN_ID, DEMO_TENANT_ID };
