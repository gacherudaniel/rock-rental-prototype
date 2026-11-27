/** Shared financial views used by both the web and mobile apps. */
import * as React from 'react';
import { toast } from 'sonner';
import { AlertTriangle, CheckCircle2, Share2, XCircle, PencilLine } from 'lucide-react';
import type { Payment } from '@/domain/types';
import { fmtDate, fmtDateTime, fmtKES, fmtPhone, kes, monthLabel } from '@/domain/format';
import { allocationPreview, ledgerFor, openIssues, statementRows, unitById, userById, userName, type Data } from '@/mock/selectors';
import { openLines } from '@/domain/ledger';
import { useD } from './hooks';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Checkbox, Field, Input, Select, Textarea } from './ui/input';
import { MoneyText, Stat, Legend } from './domain-ui';
import { usePinGate, ConfirmDialog } from './dialogs';
import { LogoMark } from './brand';
import { copyText } from '@/lib/utils';
import { cn } from '@/lib/utils';

export function FlagChips({ p }: { p: Payment }) {
  if (!p.flags.length) return null;
  return <div className="flex flex-wrap gap-1">{p.flags.map((f) => <Badge key={f} variant="amber"><AlertTriangle />{f}</Badge>)}</div>;
}

export function PaymentStatusBadge({ p }: { p: Payment }) {
  if (p.reversed) return <Badge variant="red"><XCircle />Reversed</Badge>;
  if (p.status === 'verified') return <Badge variant="green"><CheckCircle2 />Verified</Badge>;
  if (p.status === 'rejected') return <Badge variant="red"><XCircle />Rejected</Badge>;
  return <Badge variant="blue">Awaiting verification</Badge>;
}

export function AllocationPreview({ d, p }: { d: Data; p: Payment }) {
  const res = allocationPreview(d, p);
  return (
    <div className="rounded-lg border border-slate-200">
      <p className="border-b border-slate-100 bg-slate-50 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-600">How the money will be applied (oldest bill first)</p>
      <ul className="divide-y divide-slate-100 text-sm">
        {res.allocations.map((a) => <li key={a.chargeId} className="flex justify-between px-3 py-2"><span>{a.label}</span><MoneyText cents={a.amount} /></li>)}
        {res.credit > 0 && <li className="flex justify-between px-3 py-2 text-brand-dark"><span>Held as credit</span><MoneyText cents={res.credit} /></li>}
        {res.allocations.length === 0 && res.credit === 0 && <li className="px-3 py-2 text-slate-500">Nothing to apply.</li>}
      </ul>
    </div>
  );
}

export function OpenBills({ d, tenancyId }: { d: Data; tenancyId: string }) {
  const lines = openLines(ledgerFor(d, tenancyId));
  return (
    <div className="rounded-lg border border-slate-200">
      <p className="border-b border-slate-100 bg-slate-50 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-600">Open bills</p>
      <ul className="divide-y divide-slate-100 text-sm">
        {lines.map((l) => <li key={l.chargeId} className="flex justify-between px-3 py-2"><span>{l.label}</span><MoneyText cents={l.outstanding} /></li>)}
        {lines.length === 0 && <li className="px-3 py-2 text-slate-500">No open bills.</li>}
      </ul>
    </div>
  );
}

const REJECT_REASONS = ['Not on statement', 'Wrong amount', 'Wrong property', 'Duplicate', 'Other'];

/** Detail and actions for one submitted payment: Verify (PIN + statement checkbox), Reject, Correct amount. */
export function VerifyDetail({ p, onDone, compact, registerShortcuts }: { p: Payment; onDone?: () => void; compact?: boolean; registerShortcuts?: (h: { verify: () => void; reject: () => void }) => void }) {
  const d = useD();
  const pin = usePinGate();
  const [ref, setRef] = React.useState('');
  const [seen, setSeen] = React.useState(false);
  const [verifyOpen, setVerifyOpen] = React.useState(false);
  const [rejectOpen, setRejectOpen] = React.useState(false);
  const [reason, setReason] = React.useState(REJECT_REASONS[0]);
  const [note, setNote] = React.useState('');
  const [correctOpen, setCorrectOpen] = React.useState(false);
  const [amt, setAmt] = React.useState(String(p.amount / 100));
  const [creason, setCreason] = React.useState('');
  const t = d.tenancies.find((x) => x.id === p.tenancyId)!;
  const tenant = userById(d, t.tenantId)!;
  const unit = unitById(d, p.unitId)!;
  React.useEffect(() => { setSeen(false); setRef(''); setAmt(String(p.amount / 100)); }, [p.id, p.amount]);

  const doVerify = () => {
    const r = d.verifyPayment(p.id, ref);
    if (r.ok) { toast.success(r.message ?? 'Verified'); setVerifyOpen(false); onDone?.(); } else toast.error(r.error);
  };
  const startVerify = () => pin.run(() => setVerifyOpen(true));
  React.useEffect(() => { registerShortcuts?.({ verify: startVerify, reject: () => setRejectOpen(true) }); });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-lg font-semibold text-slate-900">{tenant.name} · {unit.code}</p>
          <p className="text-sm text-slate-600">{fmtPhone(tenant.phone)}</p>
        </div>
        <MoneyText cents={p.amount} className="text-2xl font-bold" />
      </div>
      <FlagChips p={p} />
      {p.correctedFrom !== undefined && <p className="text-xs text-amber-800">Amount corrected from {fmtKES(p.correctedFrom)}: {p.correctionReason}</p>}
      {p.smsText && (
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-600">Pasted SMS</p>
          <p className="rounded-lg bg-slate-50 p-3 font-mono text-xs leading-relaxed text-slate-800">{p.smsText}</p>
        </div>
      )}
      <div className="rounded-lg border border-slate-200 px-3 py-1">
        <Stat label="Transaction code"><span className="font-mono">{p.code}</span></Stat>
        <Stat label="Amount"><MoneyText cents={p.amount} /></Stat>
        <Stat label="Paid on">{fmtDateTime(p.paidAt)}</Stat>
        <Stat label="Paid to">{p.receiver || '—'}</Stat>
        <Stat label="Account"><span className={cn(p.flags.includes('Account mismatch') && 'text-amber-800')}>{p.account}</span></Stat>
        <Stat label="Submitted">{fmtDateTime(p.submittedAt)} by {userName(d, p.submittedBy)}</Stat>
      </div>
      <div className={cn('grid gap-3', !compact && 'md:grid-cols-2')}>
        <OpenBills d={d} tenancyId={p.tenancyId} />
        <AllocationPreview d={d} p={p} />
      </div>
      <div className={cn('grid gap-2', compact ? 'grid-cols-1' : 'grid-cols-3')}>
        <Button size="lg" onClick={startVerify}><CheckCircle2 />Verify{!compact && <kbd className="ml-1 rounded bg-white/20 px-1 text-xs">V</kbd>}</Button>
        <Button size="lg" variant="outline" onClick={() => setRejectOpen(true)}><XCircle />Reject{!compact && <kbd className="ml-1 rounded bg-slate-100 px-1 text-xs">R</kbd>}</Button>
        <Button size="lg" variant="outline" onClick={() => setCorrectOpen(true)}><PencilLine />Correct amount</Button>
      </div>
      {pin.dialog}
      <ConfirmDialog open={verifyOpen} onOpenChange={setVerifyOpen} title={`Verify ${fmtKES(p.amount)} from ${tenant.name.split(' ')[0]}?`} confirmLabel="Verify payment" disabled={!seen} onConfirm={doVerify}
        body="This creates a receipt and updates the tenant's balance. It cannot be edited later, only reversed with a reason.">
        <div className="flex flex-col gap-3">
          <Field label="Statement reference (optional)" htmlFor="stref"><Input id="stref" value={ref} onChange={(e) => setRef(e.target.value)} placeholder="e.g. FB 0312-0041" /></Field>
          <Checkbox id="seen" checked={seen} onChange={setSeen} label={<>I have seen this payment on the <b>Family Bank</b> statement</>} />
          <AllocationPreview d={d} p={p} />
        </div>
      </ConfirmDialog>
      <ConfirmDialog open={rejectOpen} onOpenChange={setRejectOpen} title="Reject payment" confirmLabel="Reject" destructive disabled={reason === 'Other' && !note.trim()}
        body={`${tenant.name} will be told why in their notifications.`}
        onConfirm={() => { const r = d.rejectPayment(p.id, reason, note); if (r.ok) { toast.success(`Rejected. ${tenant.name.split(' ')[0]} has been notified.`); setRejectOpen(false); onDone?.(); } else toast.error(r.error); }}>
        <div className="flex flex-col gap-3">
          <Field label="Reason" htmlFor="rr"><Select id="rr" value={reason} onChange={(e) => setReason(e.target.value)}>{REJECT_REASONS.map((x) => <option key={x}>{x}</option>)}</Select></Field>
          <Field label={reason === 'Other' ? 'Note (required)' : 'Note (optional)'} htmlFor="rn"><Textarea id="rn" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        </div>
      </ConfirmDialog>
      <ConfirmDialog open={correctOpen} onOpenChange={setCorrectOpen} title="Correct amount" confirmLabel="Save correction" disabled={!creason.trim() || !(Number(amt) > 0)}
        body="Use the amount shown on the bank statement. The original amount stays in the audit log."
        onConfirm={() => { const r = d.correctPaymentAmount(p.id, kes(Number(amt)), creason); if (r.ok) { toast.success('Amount corrected. Verify it when ready.'); setCorrectOpen(false); } else toast.error(r.error); }}>
        <div className="flex flex-col gap-3">
          <Field label="Statement amount (KES)" htmlFor="ca"><Input id="ca" inputMode="numeric" value={amt} onChange={(e) => setAmt(e.target.value.replace(/[^\d]/g, ''))} /></Field>
          <Field label="Reason (required)" htmlFor="cr"><Textarea id="cr" value={creason} onChange={(e) => setCreason(e.target.value)} placeholder="e.g. Statement shows KES 9,000, tenant typed 9,500" /></Field>
        </div>
      </ConfirmDialog>
    </div>
  );
}

export function ReceiptView({ p }: { p: Payment }) {
  const d = useD();
  const t = d.tenancies.find((x) => x.id === p.tenancyId)!;
  const unit = unitById(d, p.unitId)!;
  const share = async () => {
    const text = `Receipt ${p.receiptNo}: ${fmtKES(p.amount)} for ${unit.code}, ROCK Apartments. Code ${p.code}. Verified ${p.verifiedAt ? fmtDate(p.verifiedAt) : ''}.`;
    try { if (navigator.share) { await navigator.share({ title: p.receiptNo, text }); return; } } catch { /* fall through */ }
    if (await copyText(text)) toast.success('Receipt copied', { description: 'Paste it into WhatsApp or SMS.' });
  };
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col items-center gap-1 rounded-xl bg-brand-50 p-4 text-center">
        <LogoMark />
        <p className="text-xs font-semibold uppercase tracking-wide text-brand-dark">ROCK Apartments · Official receipt</p>
        <MoneyText cents={p.amount} className="text-3xl font-bold text-slate-900" />
        <PaymentStatusBadge p={p} />
      </div>
      <div className="rounded-lg border border-slate-200 px-3 py-1">
        <Stat label="Receipt number"><span className="font-mono text-xs">{p.receiptNo}</span></Stat>
        <Stat label="Tenant">{userName(d, t.tenantId)} · {unit.code}</Stat>
        <Stat label="M-Pesa code"><span className="font-mono">{p.code}</span></Stat>
        <Stat label="Paid on">{fmtDateTime(p.paidAt)}</Stat>
        <Stat label="Method">{p.method}</Stat>
      </div>
      <div className="rounded-lg border border-slate-200">
        <p className="border-b border-slate-100 bg-slate-50 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-600">Applied to</p>
        <ul className="divide-y divide-slate-100 text-sm">
          {(p.allocations ?? []).map((a) => <li key={a.chargeId} className="flex justify-between px-3 py-2"><span>{a.label}</span><MoneyText cents={a.amount} /></li>)}
          {(p.creditAfter ?? 0) > 0 && <li className="flex justify-between px-3 py-2"><span>Held as credit</span><MoneyText cents={p.creditAfter!} /></li>}
        </ul>
      </div>
      <Stat label="Balance after"><MoneyText cents={Math.max(0, p.balanceAfter ?? 0)} />{(p.balanceAfter ?? 0) < 0 && <span className="ml-1 text-xs text-brand-dark">(credit {fmtKES(-(p.balanceAfter ?? 0))})</span>}</Stat>
      <p className="text-sm text-slate-600">Verified by landlord on {p.verifiedAt ? fmtDateTime(p.verifiedAt) : '—'}{p.statementRef ? ` · statement ref ${p.statementRef}` : ''}.</p>
      {p.reversed && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">Reversed on {fmtDateTime(p.reversed.at)}: {p.reversed.reason}. A contra entry was added to the statement.</p>}
      <Button variant="outline" size="lg" onClick={share}><Share2 />Share</Button>
    </div>
  );
}

export function StatementTable({ tenancyId, month }: { tenancyId: string; month?: string }) {
  const d = useD();
  const rows = statementRows(d, tenancyId).filter((r) => !month || r.date.slice(0, 7) === month || monthOf(r.date) === month);
  return (
    <table className="w-full text-sm">
      <thead><tr className="border-b border-slate-200 text-left text-xs text-slate-600"><th className="py-2 pr-2">Date</th><th className="py-2 pr-2">Description</th><th className="py-2 pr-2 text-right">Charge</th><th className="py-2 pr-2 text-right">Paid</th><th className="py-2 text-right">Balance</th></tr></thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} className="border-b border-slate-100 align-top">
            <td className="py-2 pr-2 whitespace-nowrap tabular-nums">{fmtDate(r.date)}</td>
            <td className="py-2 pr-2">{r.description}</td>
            <td className="py-2 pr-2 text-right">{r.charge ? <MoneyText cents={r.charge} /> : ''}</td>
            <td className="py-2 pr-2 text-right">{r.paid ? <MoneyText cents={r.paid} /> : ''}</td>
            <td className="py-2 text-right font-medium"><MoneyText cents={r.balance} /></td>
          </tr>
        ))}
        {rows.length === 0 && <tr><td colSpan={5} className="py-6 text-center text-slate-500">No entries for this month.</td></tr>}
      </tbody>
    </table>
  );
}
const monthOf = (iso: string) => { const dt = new Date(new Date(iso).getTime() + 3 * 3600000); return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`; };

export function PrintableStatement({ tenancyId }: { tenancyId: string }) {
  const d = useD();
  const t = d.tenancies.find((x) => x.id === tenancyId)!;
  const unit = unitById(d, t.unitId)!; const u = userById(d, t.tenantId)!;
  const rows = statementRows(d, tenancyId);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-2"><LogoMark /><div><p className="font-bold">ROCK Apartments</p><p className="text-xs text-slate-600">ROCK Holdings · Nairobi · Paybill 123456 (Family Bank)</p></div></div>
        <div className="text-right text-xs text-slate-600"><p className="font-semibold text-slate-900">Tenant statement</p><p>Printed {fmtDateTime(d.now)}</p></div>
      </div>
      <div className="grid grid-cols-2 gap-2 text-xs"><p><b>{u.name}</b><br />{fmtPhone(u.phone)}</p><p className="text-right">Unit <b>{unit.code}</b> · {unit.type}<br />Tenant since {fmtDate(t.moveIn)}</p></div>
      <StatementTable tenancyId={tenancyId} />
      <p className="text-right text-sm font-semibold">Closing balance: {fmtKES(rows.length ? rows[rows.length - 1].balance : 0)}</p>
      {t.settlement && (
        <div className="rounded-lg border border-slate-300 p-3 text-sm">
          <p className="font-semibold">Final settlement ({fmtDate(t.settlement.moveOut)})</p>
          <p>Deposit {fmtKES(t.settlement.deposit)} − deductions {fmtKES(t.settlement.deductions.reduce((a, x) => a + x.amount, 0))} − outstanding {fmtKES(t.settlement.outstanding)} + credit {fmtKES(t.settlement.credit)} = <b>Refund {fmtKES(t.settlement.refund)}</b></p>
        </div>
      )}
      <p className="text-[11px] text-slate-500">Financial records are never edited or deleted. Corrections appear as reversals or credit notes.</p>
    </div>
  );
}

/** Reverse a verified payment (landlord only). The original stays with a "Reversed" badge; a contra entry is added. */
export function ReverseDialog({ p, open, onOpenChange }: { p: Payment; open: boolean; onOpenChange: (v: boolean) => void }) {
  const d = useD(); const pin = usePinGate();
  const [reason, setReason] = React.useState('');
  return (
    <>
      <ConfirmDialog open={open} onOpenChange={onOpenChange} title={`Reverse ${p.receiptNo}?`} destructive confirmLabel="Reverse payment" disabled={reason.trim().length < 5}
        body={`${fmtKES(p.amount)} will be added back to the balance as a contra entry. The original payment stays visible.`}
        onConfirm={() => pin.run(() => { const r = d.reversePayment(p.id, reason); if (r.ok) { toast.success('Payment reversed'); onOpenChange(false); } else toast.error(r.error); })}>
        <Field label="Reason (required)" htmlFor="rev"><Textarea id="rev" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Not on statement after re-check" /></Field>
      </ConfirmDialog>
      {pin.dialog}
    </>
  );
}

export function AdjustmentDialog({ tenancyId, invoiceId, open, onOpenChange }: { tenancyId: string; invoiceId?: string; open: boolean; onOpenChange: (v: boolean) => void }) {
  const d = useD();
  const [kind, setKind] = React.useState<'debit' | 'credit-note' | 'waiver'>('credit-note');
  const [amount, setAmount] = React.useState('');
  const [reason, setReason] = React.useState('');
  return (
    <ConfirmDialog open={open} onOpenChange={onOpenChange} title="Add adjustment" confirmLabel="Add adjustment" disabled={reason.trim().length < 10 || !(Number(amount) > 0)}
      body="Adjustments are added as new entries. The original invoice is never changed."
      onConfirm={() => { const r = d.addAdjustment({ tenancyId, invoiceId, kind, amount: kes(Number(amount)), reason }); if (r.ok) { toast.success('Adjustment added'); onOpenChange(false); setAmount(''); setReason(''); } else toast.error(r.error); }}>
      <div className="flex flex-col gap-3">
        <Field label="Type" htmlFor="adjk"><Select id="adjk" value={kind} onChange={(e) => setKind(e.target.value as any)}><option value="debit">Debit (extra charge)</option><option value="credit-note">Credit note</option><option value="waiver">Waiver</option></Select></Field>
        <Field label="Amount (KES)" htmlFor="adja"><Input id="adja" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ''))} /></Field>
        <Field label="Reason (at least 10 characters)" htmlFor="adjr" hint={`${reason.trim().length}/10`}><Textarea id="adjr" value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
      </div>
    </ConfirmDialog>
  );
}

export function RecordPaymentForm({ onDone, presetTenancyId }: { onDone?: () => void; presetTenancyId?: string }) {
  const d = useD(); const pin = usePinGate();
  const active = d.tenancies.filter((t) => t.status === 'active' || t.status === 'reserved').map((t) => ({ t, unit: unitById(d, t.unitId)!, u: userById(d, t.tenantId)! })).sort((a, b) => a.unit.code.localeCompare(b.unit.code, 'en', { numeric: true }));
  const [tid, setTid] = React.useState(presetTenancyId ?? active[0]?.t.id ?? '');
  const [code, setCode] = React.useState('');
  const [amount, setAmount] = React.useState('');
  const [date, setDate] = React.useState(d.now.slice(0, 10));
  const [time, setTime] = React.useState('10:00');
  const [method, setMethod] = React.useState<Payment['method']>('M-Pesa paybill');
  const [ref, setRef] = React.useState('');
  const [confirm, setConfirm] = React.useState(false);
  const valid = tid && /^[A-Z0-9]{10}$/i.test(code) && Number(amount) > 0;
  const submit = () => {
    const [y, m, dd] = date.split('-').map(Number); const [h, mi] = time.split(':').map(Number);
    const paidAt = new Date(Date.UTC(y, m - 1, dd, h, mi) - 3 * 3600000).toISOString();
    const r = d.recordPayment({ tenancyId: tid, code: code.toUpperCase(), amount: kes(Number(amount)), paidAt, method, statementRef: ref });
    if (r.ok) { toast.success(r.message ?? 'Recorded'); setConfirm(false); setCode(''); setAmount(''); onDone?.(); } else toast.error(r.error);
  };
  const sel = active.find((a) => a.t.id === tid);
  return (
    <div className="flex flex-col gap-3">
      <Field label="Tenant or unit" htmlFor="rp-t"><Select id="rp-t" value={tid} onChange={(e) => setTid(e.target.value)}>{active.map((a) => <option key={a.t.id} value={a.t.id}>{a.unit.code} · {a.u.name}</option>)}</Select></Field>
      <Field label="Transaction code" htmlFor="rp-c" hint="10 letters and numbers from the statement line"><Input id="rp-c" value={code} maxLength={10} onChange={(e) => setCode(e.target.value.toUpperCase())} className="font-mono uppercase" /></Field>
      <Field label="Amount (KES)" htmlFor="rp-a"><Input id="rp-a" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ''))} /></Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Date" htmlFor="rp-d"><Input id="rp-d" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Time (24 h)" htmlFor="rp-tm"><Input id="rp-tm" type="time" value={time} onChange={(e) => setTime(e.target.value)} /></Field>
      </div>
      <Field label="Method" htmlFor="rp-m"><Select id="rp-m" value={method} onChange={(e) => setMethod(e.target.value as any)}><option>M-Pesa paybill</option><option>Bank</option></Select></Field>
      <Field label="Statement reference (optional)" htmlFor="rp-r"><Input id="rp-r" value={ref} onChange={(e) => setRef(e.target.value)} /></Field>
      <Button size="lg" disabled={!valid} onClick={() => pin.run(() => setConfirm(true))}>Record payment</Button>
      {pin.dialog}
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="Record and verify this payment?" confirmLabel="Record payment" onConfirm={submit}
        body={sel ? `${fmtKES(kes(Number(amount) || 0))} for ${sel.unit.code} · ${sel.u.name}. It is created as Verified and a receipt is sent.` : ''} />
    </div>
  );
}

export function IssueCounts() {
  const d = useD();
  const open = openIssues(d);
  return <>{open.length} open issue{open.length === 1 ? '' : 's'} ({open.filter((i) => i.escalatedAt).length} escalated)</>;
}
export { monthLabel, Legend };
