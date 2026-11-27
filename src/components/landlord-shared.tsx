/** Landlord views shared by the web drawer and the mobile screens. */
import * as React from 'react';
import { toast } from 'sonner';
import { CheckCircle2, DoorOpen, FileText, LogOut, Pencil, RotateCcw, XCircle } from 'lucide-react';
import { useD, useMe } from './hooks';
import { Card } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Field, Input, Textarea } from './ui/input';
import { Tabs } from './ui/tabs';
import { Dialog } from './ui/dialog';
import { CaretakerLock, EmptyState, MoneyText, Stat, StatusChip, Timeline } from './domain-ui';
import { ConfirmDialog, PrintPreview, usePinGate } from './dialogs';
import { AdjustmentDialog, PaymentStatusBadge, PrintableStatement, ReceiptView, ReverseDialog, StatementTable } from './finance';
import { fmtDate, fmtDateTime, fmtKES, fmtPhone, kes, maskId, monthLabel } from '@/domain/format';
import { prorate } from '@/domain/proration';
import { balance } from '@/domain/ledger';
import { currentRent, ledgerFor, tenancyForUnit, unitById, unitStatus, userById, userName } from '@/mock/selectors';
import type { Payment } from '@/domain/types';
import { consumption } from '@/mock/ops';

export function UnitDetailPanel({ unitId }: { unitId: string }) {
  const d = useD(); const me = useMe();
  const isLandlord = me.role === 'landlord';
  const unit = d.units.find((u) => u.id === unitId)!;
  const ten = tenancyForUnit(d, unitId, ['active', 'reserved', 'pending']);
  const tenant = ten ? userById(d, ten.tenantId) : undefined;
  const [tab, setTab] = React.useState('statement');
  const [receipt, setReceipt] = React.useState<Payment | null>(null);
  const [reverse, setReverse] = React.useState<Payment | null>(null);
  const [adjust, setAdjust] = React.useState(false);
  const [notice, setNotice] = React.useState(false);
  const [noticeDate, setNoticeDate] = React.useState('2027-01-31');
  const [endOpen, setEndOpen] = React.useState(false);
  const [pdf, setPdf] = React.useState<string | null>(null);
  const pastTenancies = d.tenancies.filter((t) => t.unitId === unitId && t.status === 'ended');
  const history = [
    ...unit.rentHistory.map((r) => ({ at: r.at, by: r.by, type: `Rent set to ${fmtKES(r.amount)} from ${fmtDate(r.effectiveFrom)}`, note: r.reason })),
    ...d.tenancies.filter((t) => t.unitId === unitId).flatMap((t) => [
      { at: t.createdAt, by: userName(d, t.createdBy), type: `Tenancy registered: ${userName(d, t.tenantId)}` },
      ...(t.approvedAt ? [{ at: t.approvedAt, by: userName(d, t.approvedBy), type: 'Tenancy approved' }] : []),
      ...(t.settlement ? [{ at: t.settlement.at, by: 'Mary Wanjiku', type: `Tenancy ended · refund ${fmtKES(t.settlement.refund)}` }] : []),
    ]),
    ...d.issues.filter((i) => i.unitId === unitId).map((i) => ({ at: i.createdAt, by: userName(d, i.createdBy), type: `Issue ${i.code}: ${i.title}`, note: i.status })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  const pays = ten ? d.payments.filter((p) => p.tenancyId === ten.id).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)) : [];
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2"><StatusChip status={unitStatus(d, unitId)} /><span className="text-sm text-slate-600">{unit.type} · Floor {unit.floor} · Rent {fmtKES(currentRent(unit))}</span></div>
      {tenant && ten ? (
        <Card className="px-4 py-2">
          <Stat label="Tenant">{tenant.name}</Stat>
          <Stat label="Phone">{fmtPhone(tenant.phone)}</Stat>
          <Stat label="ID number">{isLandlord ? tenant.idNumber : maskId(tenant.idNumber)}</Stat>
          <Stat label="Since">{fmtDate(ten.moveIn)}{ten.status !== 'active' ? ` (${ten.status})` : ''}</Stat>
          {isLandlord && <Stat label="Balance"><MoneyText cents={balance(ledgerFor(d, ten.id))} /></Stat>}
          {isLandlord && <Stat label="Deposit held"><MoneyText cents={ten.deposit} /></Stat>}
          {ten.noticeMoveOut && <Stat label="Notice given">Moving out {fmtDate(ten.noticeMoveOut)}</Stat>}
        </Card>
      ) : <EmptyState icon={DoorOpen} title="Vacant" body="No current tenant. The caretaker can register one." />}
      {isLandlord && ten?.status === 'active' && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Button variant="outline" onClick={() => setAdjust(true)}>Add adjustment</Button>
          <Button variant="outline" onClick={() => setPdf(ten.id)}><FileText />Statement PDF</Button>
          <Button variant="outline" onClick={() => setNotice(true)}>Give notice</Button>
          <Button variant="destructive" onClick={() => setEndOpen(true)}><LogOut />End tenancy</Button>
        </div>
      )}
      <Tabs value={tab} onValueChange={setTab} tabs={[{ value: 'statement', label: 'Statement' }, { value: 'payments', label: 'Payments', count: pays.length }, { value: 'history', label: 'History' }]} />
      {tab === 'statement' && (ten ? <Card className="overflow-x-auto p-3"><StatementTable tenancyId={ten.id} /></Card> : pastTenancies.length ? <Button variant="outline" onClick={() => setPdf(pastTenancies[pastTenancies.length - 1].id)}>Final statement of last tenant</Button> : <p className="text-sm text-slate-600">No statement.</p>)}
      {tab === 'payments' && (
        <div className="flex flex-col gap-2">
          {!isLandlord && <CaretakerLock className="self-start" />}
          {pays.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white p-3">
              <div><MoneyText cents={p.amount} className="font-semibold" /><p className="text-xs text-slate-600">{fmtDateTime(p.paidAt)} · <span className="font-mono">{p.code}</span>{p.receiptNo ? ` · ${p.receiptNo}` : ''}</p></div>
              <div className="flex items-center gap-2"><PaymentStatusBadge p={p} />
                {p.status === 'verified' && <Button size="sm" variant="ghost" onClick={() => setReceipt(p)}>Receipt</Button>}
                {isLandlord && p.status === 'verified' && !p.reversed && <Button size="sm" variant="outline" onClick={() => setReverse(p)}><RotateCcw />Reverse</Button>}
              </div>
            </div>
          ))}
          {pays.length === 0 && <p className="text-sm text-slate-600">No payments yet.</p>}
        </div>
      )}
      {tab === 'history' && <Timeline events={history} nameOf={(x) => x} />}
      {receipt && <Dialog open onOpenChange={() => setReceipt(null)} title="Receipt"><ReceiptView p={receipt} /></Dialog>}
      {reverse && <ReverseDialog p={reverse} open onOpenChange={(v) => !v && setReverse(null)} />}
      {ten && <AdjustmentDialog tenancyId={ten.id} open={adjust} onOpenChange={setAdjust} />}
      {ten && (
        <ConfirmDialog open={notice} onOpenChange={setNotice} title="Give notice" confirmLabel="Record notice" onConfirm={() => { const r = d.giveNotice(ten.id, noticeDate); r.ok ? toast.success('Notice recorded') : toast.error(r.error); setNotice(false); }}>
          <Field label="Move-out date" htmlFor="nd"><Input id="nd" type="date" value={noticeDate} onChange={(e) => setNoticeDate(e.target.value)} /></Field>
        </ConfirmDialog>
      )}
      {ten && endOpen && <EndTenancyWizard tenancyId={ten.id} onClose={(finished) => { setEndOpen(false); if (finished) setPdf(ten.id); }} />}
      <PrintPreview open={!!pdf} onOpenChange={(v) => !v && setPdf(null)} title="Statement PDF">{pdf && <PrintableStatement tenancyId={pdf} />}</PrintPreview>
    </div>
  );
}

export function EndTenancyWizard({ tenancyId, onClose }: { tenancyId: string; onClose: (finished: boolean) => void }) {
  const d = useD(); const pin = usePinGate();
  const t = d.tenancies.find((x) => x.id === tenancyId)!;
  const unit = unitById(d, t.unitId)!;
  const [step, setStep] = React.useState(1);
  const [moveOut, setMoveOut] = React.useState(t.noticeMoveOut ?? d.now.slice(0, 10));
  const lastRd = d.readings.filter((r) => r.unitId === unit.id && !r.superseded).sort((a, b) => b.capturedAt.localeCompare(a.capturedAt))[0];
  const base = lastRd ? (lastRd.status === 'accepted' ? lastRd.current : lastRd.previous) : 0;
  const [reading, setReading] = React.useState(String(lastRd?.current ?? base));
  const [deds, setDeds] = React.useState<{ label: string; amount: string }[]>([{ label: 'Repaint walls', amount: '1500' }]);
  const m3 = Math.max(0, Math.round((Number(reading) - base) * 10) / 10);
  const water = Math.round(m3 * 15000);
  const bal = balance(ledgerFor(d, t.id));
  const outstanding = Math.max(0, bal + water);
  const credit = Math.max(0, -(bal + water));
  const dedTotal = deds.reduce((a, x) => a + kes(Number(x.amount) || 0), 0);
  const refund = t.deposit - dedTotal - outstanding + credit;
  const finish = () => {
    const r = d.endTenancy(t.id, { moveOut, finalReading: Number(reading), deductions: deds.filter((x) => x.label.trim() && Number(x.amount) > 0).map((x) => ({ label: x.label, amount: kes(Number(x.amount)) })) });
    if (r.ok) { toast.success(r.message ?? 'Done'); onClose(true); } else toast.error(r.error);
  };
  return (
    <Dialog open onOpenChange={(v) => !v && onClose(false)} title={`End tenancy · ${unit.code}`} description={`Step ${step} of 4 · ${userName(d, t.tenantId)}`}
      footer={<>{step > 1 && <Button variant="outline" onClick={() => setStep(step - 1)}>Back</Button>}{step < 4 ? <Button onClick={() => setStep(step + 1)}>Next</Button> : <Button variant="destructive" onClick={() => pin.run(finish)}>Finish and end tenancy</Button>}</>}>
      {step === 1 && <Field label="Move-out date" htmlFor="mo"><Input id="mo" type="date" value={moveOut} onChange={(e) => setMoveOut(e.target.value)} /></Field>}
      {step === 2 && (
        <div className="flex flex-col gap-2">
          <Field label="Final meter reading" htmlFor="fr" hint={`Last billed reading ${base} · ${m3.toFixed(1)} m³ = ${fmtKES(water)}`}><Input id="fr" inputMode="decimal" value={reading} onChange={(e) => setReading(e.target.value.replace(/[^\d.]/g, ''))} /></Field>
        </div>
      )}
      {step === 3 && (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-slate-600">Deductions from the deposit, each with a reason.</p>
          {deds.map((x, i) => (
            <div key={i} className="flex gap-2">
              <Input aria-label={`Deduction ${i + 1} reason`} value={x.label} onChange={(e) => setDeds(deds.map((y, j) => (j === i ? { ...y, label: e.target.value } : y)))} />
              <Input aria-label={`Deduction ${i + 1} amount`} className="w-28" inputMode="numeric" value={x.amount} onChange={(e) => setDeds(deds.map((y, j) => (j === i ? { ...y, amount: e.target.value.replace(/\D/g, '') } : y)))} />
              <Button variant="ghost" aria-label="Remove deduction" onClick={() => setDeds(deds.filter((_, j) => j !== i))}><XCircle /></Button>
            </div>
          ))}
          <Button variant="outline" onClick={() => setDeds([...deds, { label: '', amount: '' }])}>Add deduction</Button>
        </div>
      )}
      {step === 4 && (
        <div className="flex flex-col gap-3">
          <Card className="px-4 py-2">
            <Stat label="Deposit held"><MoneyText cents={t.deposit} /></Stat>
            <Stat label="Deductions"><MoneyText cents={-dedTotal} /></Stat>
            <Stat label="Outstanding (incl. final water)"><MoneyText cents={-outstanding} /></Stat>
            <Stat label="Credit"><MoneyText cents={credit} /></Stat>
          </Card>
          <p className="rounded-lg bg-brand-50 p-3 text-sm font-semibold text-brand-dark">Deposit {fmtKES(t.deposit).replace('KES ', '')} − deductions {fmtKES(dedTotal).replace('KES ', '')} − outstanding {fmtKES(outstanding).replace('KES ', '')} + credit {fmtKES(credit).replace('KES ', '')} = {refund >= 0 ? `Refund ${fmtKES(refund)}` : `Tenant owes ${fmtKES(-refund)}`}</p>
          <p className="text-sm text-slate-600">Finishing creates a final statement and marks {unit.code} as Vacant. Nothing is deleted.</p>
        </div>
      )}
      {pin.dialog}
    </Dialog>
  );
}

export function ApprovalsPanel() {
  const d = useD(); const pin = usePinGate();
  const pending = d.tenancies.filter((t) => t.status === 'pending');
  const disputed = d.readings.filter((r) => r.status === 'disputed' && !r.superseded);
  const [edit, setEdit] = React.useState<string | null>(null);
  const [editF, setEditF] = React.useState({ moveIn: '', deposit: '' });
  const [reject, setReject] = React.useState<string | null>(null);
  const [reason, setReason] = React.useState('');
  const [resolve, setResolve] = React.useState<{ id: string; how: 'keep' | 'correct' | 'reread' } | null>(null);
  const [val, setVal] = React.useState('');
  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">Pending tenancies ({pending.length})</h2>
        {pending.length === 0 && <EmptyState icon={CheckCircle2} title="No tenancies waiting" body="When the caretaker registers a tenant, it appears here for approval." />}
        {pending.map((t) => {
          const unit = unitById(d, t.unitId)!; const u = userById(d, t.tenantId)!;
          const rent = currentRent(unit, t.moveIn); const pr = prorate(rent, t.moveIn);
          return (
            <Card key={t.id} className="flex flex-col gap-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-lg font-semibold">{unit.code} · {u.name}</p><StatusChip status="pending" label="Pending landlord approval" /></div>
              <div className="grid gap-x-6 sm:grid-cols-2">
                <Stat label="Phone">{fmtPhone(u.phone)}</Stat><Stat label="ID number">{u.idNumber}</Stat>
                <Stat label="Move-in">{fmtDate(t.moveIn)}</Stat><Stat label="Registered by">{userName(d, t.createdBy)}, {fmtDateTime(t.createdAt)}</Stat>
              </div>
              <p className="rounded-lg bg-brand-50 p-3 text-sm text-brand-dark">Move-in invoice: deposit {fmtKES(t.deposit)} + prorated rent {fmtKES(pr)} = <b>{fmtKES(t.deposit + pr)}</b></p>
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => pin.run(() => { const r = d.approveTenancy(t.id); r.ok ? toast.success(r.message ?? 'Approved') : toast.error(r.error); })}><CheckCircle2 />Approve</Button>
                <Button variant="outline" onClick={() => { setEdit(t.id); setEditF({ moveIn: t.moveIn, deposit: String(t.deposit / 100) }); }}><Pencil />Edit</Button>
                <Button variant="outline" onClick={() => { setReject(t.id); setReason(''); }}><XCircle />Reject</Button>
              </div>
            </Card>
          );
        })}
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">Disputed readings ({disputed.length})</h2>
        {disputed.length === 0 && <EmptyState icon={CheckCircle2} title="No disputed readings" body="Tenants can dispute a reading within 3 days. Disputes appear here." />}
        {disputed.map((r) => {
          const unit = unitById(d, r.unitId)!; const t = tenancyForUnit(d, r.unitId);
          return (
            <Card key={r.id} className="flex flex-col gap-3 p-4">
              <div className="flex items-center justify-between"><p className="text-lg font-semibold">{unit.code} · {t ? userName(d, t.tenantId) : ''}</p><Badge variant="red">Disputed</Badge></div>
              <div className="grid gap-x-6 sm:grid-cols-2"><Stat label="Previous">{r.previous}</Stat><Stat label="New">{r.current}</Stat><Stat label="Consumption">{consumption(r).toFixed(1)} m³</Stat><Stat label="Charge"><MoneyText cents={Math.round(consumption(r) * 15000)} /></Stat></div>
              <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Tenant says: “{r.disputeNote}”</p>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => { setResolve({ id: r.id, how: 'keep' }); setReason(''); }}>Keep reading</Button>
                <Button onClick={() => { setResolve({ id: r.id, how: 'correct' }); setVal(String(r.current)); setReason(''); }}>Correct</Button>
                <Button variant="outline" onClick={() => { setResolve({ id: r.id, how: 'reread' }); setReason(''); }}>Ask for re-read</Button>
              </div>
            </Card>
          );
        })}
      </section>
      {pin.dialog}
      <ConfirmDialog open={!!edit} onOpenChange={(v) => !v && setEdit(null)} title="Edit tenancy" confirmLabel="Save" onConfirm={() => { const r = d.editTenancy(edit!, { moveIn: editF.moveIn, deposit: kes(Number(editF.deposit)) }); r.ok ? toast.success('Saved') : toast.error(r.error); setEdit(null); }}>
        <div className="flex flex-col gap-3">
          <Field label="Move-in date" htmlFor="emi"><Input id="emi" type="date" value={editF.moveIn} onChange={(e) => setEditF({ ...editF, moveIn: e.target.value })} /></Field>
          <Field label="Deposit (KES)" htmlFor="edp"><Input id="edp" inputMode="numeric" value={editF.deposit} onChange={(e) => setEditF({ ...editF, deposit: e.target.value.replace(/\D/g, '') })} /></Field>
        </div>
      </ConfirmDialog>
      <ConfirmDialog open={!!reject} onOpenChange={(v) => !v && setReject(null)} title="Reject tenancy" destructive confirmLabel="Reject" disabled={!reason.trim()} onConfirm={() => { const r = d.rejectTenancy(reject!, reason); r.ok ? toast.success('Rejected. Caretaker notified.') : toast.error(r.error); setReject(null); }}>
        <Field label="Reason (required)" htmlFor="rjr"><Textarea id="rjr" value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
      </ConfirmDialog>
      <ConfirmDialog open={!!resolve} onOpenChange={(v) => !v && setResolve(null)} title={resolve?.how === 'correct' ? 'Correct reading' : resolve?.how === 'keep' ? 'Keep reading' : 'Ask for a re-read'} confirmLabel="Save"
        disabled={resolve?.how === 'correct' && (!reason.trim() || !val)}
        onConfirm={() => { const r = d.resolveReading(resolve!.id, resolve!.how, resolve!.how === 'correct' ? Number(val) : undefined, reason); r.ok ? toast.success('Dispute resolved') : toast.error(r.error); setResolve(null); }}>
        <div className="flex flex-col gap-3">
          {resolve?.how === 'correct' && <Field label="Corrected reading" htmlFor="cv"><Input id="cv" inputMode="decimal" value={val} onChange={(e) => setVal(e.target.value.replace(/[^\d.]/g, ''))} /></Field>}
          <Field label={resolve?.how === 'correct' ? 'Reason (required)' : 'Reason (optional)'} htmlFor="cvr"><Textarea id="cvr" value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        </div>
      </ConfirmDialog>
    </div>
  );
}
void monthLabel;
