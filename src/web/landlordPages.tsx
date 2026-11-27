import * as React from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip as RTooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, Banknote, CheckCircle2, Download, FileText, Percent, Printer, RotateCcw, TrendingUp, Wallet, Keyboard } from 'lucide-react';
import { useD, useMe } from '@/components/hooks';
import { Page } from './common';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox, Field, Input, Select, Textarea } from '@/components/ui/input';
import { Dialog, Sheet } from '@/components/ui/dialog';
import { DataTable, type Column } from '@/components/ui/table';
import { EmptyState, KpiCard, MoneyText, NeverDeletedNote, StatusChip, UnitGrid, CaretakerLock, Stat } from '@/components/domain-ui';
import { AdjustmentDialog, FlagChips, PaymentStatusBadge, RecordPaymentForm, ReverseDialog, VerifyDetail, AllocationPreview } from '@/components/finance';
import { ApprovalsPanel, UnitDetailPanel } from '@/components/landlord-shared';
import { ConfirmDialog, PrintPreview, usePinGate } from '@/components/dialogs';
import { LogoMark } from '@/components/brand';
import { addMonths, fmtDate, fmtDateTime, fmtKES, fmtPhone, kes, maskId, monthKey, monthLabel, relativeAge } from '@/domain/format';
import { balance } from '@/domain/ledger';
import { arrearsList, collectionSeries, currentRent, issueLocation, ledgerFor, openIssues, propertyKpis, sortIssuesEscalatedFirst, tenancyForUnit, unitById, unitStatus, userById, userName, verifyQueue } from '@/mock/selectors';
import { exportXlsx, wholeKes } from '@/lib/excel';
import type { Invoice, Payment } from '@/domain/types';
import { STATUS_META } from '@/components/domain-ui';

export function Dashboard() {
  const d = useD(); const nav = useNavigate();
  const cur = monthKey(d.now);
  const k = propertyKpis(d, cur); const prev = propertyKpis(d, addMonths(cur, -1));
  const delta = (a: number, b: number, money = true) => { const x = a - b; return `${x >= 0 ? '▲' : '▼'} ${money ? fmtKES(Math.abs(x)) : `${Math.abs(Math.round(x * 10) / 10)} pts`} vs ${monthLabel(addMonths(cur, -1), true)}`; };
  const units = d.units.filter((u) => u.propertyId === 'prop-rock').map((u) => ({ id: u.id, code: u.code, status: unitStatus(d, u.id) }));
  const series = collectionSeries(d).map((s) => ({ ...s, label: monthLabel(s.month, true) }));
  const q = verifyQueue(d); const iss = sortIssuesEscalatedFirst(openIssues(d)); const arr = arrearsList(d, cur);
  const [sel, setSel] = React.useState<string | null>(null);
  return (
    <Page title="Dashboard" subtitle={`ROCK Apartments · ${monthLabel(cur)} · as of ${fmtDateTime(d.now)}`}>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="Expected" value={fmtKES(k.expected)} sub={delta(k.expected, prev.expected)} icon={Banknote} />
        <KpiCard label="Collected" value={fmtKES(k.collected)} sub={delta(k.collected, prev.collected)} icon={TrendingUp} tone="green" />
        <KpiCard label="Outstanding" value={fmtKES(k.outstanding)} sub={delta(k.outstanding, prev.outstanding)} icon={AlertTriangle} tone="red" />
        <KpiCard label="Collection rate" value={`${k.rate}%`} sub={delta(k.rate, prev.rate, false)} icon={Percent} />
      </div>
      <div className="grid gap-4 xl:grid-cols-5">
        <Card className="xl:col-span-3"><CardHeader><CardTitle>Units · {monthLabel(cur)}</CardTitle></CardHeader><CardContent><UnitGrid units={units} onSelect={setSel} /></CardContent></Card>
        <Card className="xl:col-span-2"><CardHeader><CardTitle>Collection rate, last 12 months</CardTitle></CardHeader>
          <CardContent>
            <div className="h-64" role="img" aria-label={`Collection rate trend. ${series.map((s) => `${s.label} ${s.rate}%`).join(', ')}`}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={series} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
                  <CartesianGrid stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#475569' }} interval={1} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#475569' }} tickFormatter={(v) => `${v}%`} tickLine={false} axisLine={false} />
                  <RTooltip formatter={(v: number) => [`${v}%`, 'Collection rate']} />
                  <Line type="monotone" dataKey="rate" stroke="#0F766E" strokeWidth={2.5} dot={{ r: 3 }} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-2 text-xs text-slate-500">January–May from the previous system; {monthLabel(cur, true)} is month to date.</p>
          </CardContent>
        </Card>
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <Card><CardHeader><div className="flex items-center justify-between"><CardTitle>Pending verifications ({q.length})</CardTitle><Button size="sm" variant="link" onClick={() => nav('/web/verify')}>Open queue</Button></div></CardHeader>
          <CardContent className="flex flex-col divide-y divide-slate-100">
            {q.map((p) => <button key={p.id} onClick={() => nav(`/web/verify?p=${p.id}`)} className="flex items-center justify-between gap-2 py-2 text-left text-sm hover:bg-slate-50"><span><b>{unitById(d, p.unitId)!.code}</b> · {userName(d, d.tenancies.find((t) => t.id === p.tenancyId)!.tenantId)}<br /><span className="font-mono text-xs text-slate-500">{p.code}</span> <FlagChips p={p} /></span><MoneyText cents={p.amount} className="font-semibold" /></button>)}
            {q.length === 0 && <p className="py-4 text-sm text-slate-600">Nothing waiting. Well done.</p>}
          </CardContent></Card>
        <Card><CardHeader><div className="flex items-center justify-between"><CardTitle>Open issues ({iss.length})</CardTitle><Button size="sm" variant="link" onClick={() => nav('/web/issues')}>Issues board</Button></div></CardHeader>
          <CardContent className="flex flex-col divide-y divide-slate-100">
            {iss.map((i) => <div key={i.id} className="flex items-center justify-between gap-2 py-2 text-sm"><span><b>{issueLocation(d, i)}</b> · {i.title}<br /><span className="text-xs text-slate-500">{i.category} · {relativeAge(i.createdAt, d.now)}</span></span>{i.escalatedAt ? <Badge variant="red">Escalated</Badge> : i.priority === 'Urgent' ? <Badge variant="amber">Urgent</Badge> : null}</div>)}
          </CardContent></Card>
        <Card><CardHeader><CardTitle>Arrears more than 1 month ({arr.length})</CardTitle></CardHeader>
          <CardContent className="flex flex-col divide-y divide-slate-100">
            {arr.map((a) => <button key={a.unit.id} onClick={() => setSel(a.unit.id)} className="flex items-center justify-between py-2 text-left text-sm hover:bg-slate-50"><span><b>{a.unit.code}</b> · {a.user.name}<br /><span className="text-xs text-slate-500">Balance {fmtKES(a.balance)}</span></span><MoneyText cents={a.arrears} className="font-semibold text-red-700" /></button>)}
            {arr.length > 0 && <p className="pt-2 text-right text-sm font-semibold">Total <MoneyText cents={arr.reduce((s, a) => s + a.arrears, 0)} /></p>}
            {arr.length === 0 && <p className="py-4 text-sm text-slate-600">No tenant is more than a month behind.</p>}
          </CardContent></Card>
      </div>
      <Card><CardHeader><CardTitle>Recent activity</CardTitle></CardHeader>
        <CardContent><ul className="divide-y divide-slate-100 text-sm">{d.audit.slice(0, 10).map((a) => <li key={a.id} className="flex flex-wrap justify-between gap-2 py-2"><span><b>{a.actor}</b> · {a.action} · {a.record}{a.after ? ` → ${a.after}` : ''}</span><span className="text-xs text-slate-500">{fmtDateTime(a.at)}</span></li>)}</ul></CardContent></Card>
      <Sheet open={!!sel} onOpenChange={(v) => !v && setSel(null)} title={sel ? `Unit ${unitById(d, sel)!.code}` : ''}>{sel && <UnitDetailPanel unitId={sel} />}</Sheet>
    </Page>
  );
}

export function VerifyQueue() {
  const d = useD(); const pin = usePinGate();
  const [params, setParams] = useSearchParams();
  const q = verifyQueue(d);
  const selId = params.get('p') && q.some((p) => p.id === params.get('p')) ? params.get('p')! : q[0]?.id;
  const sel = q.find((p) => p.id === selId);
  const handlers = React.useRef<{ verify: () => void; reject: () => void } | null>(null);
  const [checked, setChecked] = React.useState<string[]>([]);
  const [bulkOpen, setBulkOpen] = React.useState(false);
  const [bulkSeen, setBulkSeen] = React.useState(false);
  const [recordOpen, setRecordOpen] = React.useState(false);
  const select = (id: string) => setParams({ p: id }, { replace: true });
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) || document.querySelector('[role="dialog"]')) return;
      const idx = q.findIndex((p) => p.id === selId);
      if (e.key === 'j' || e.key === 'J') { if (q[idx + 1]) select(q[idx + 1].id); }
      else if (e.key === 'k' || e.key === 'K') { if (q[idx - 1]) select(q[idx - 1].id); }
      else if (e.key === 'v' || e.key === 'V') handlers.current?.verify();
      else if (e.key === 'r' || e.key === 'R') handlers.current?.reject();
    };
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey);
  });
  const clean = q.filter((p) => p.flags.length === 0);
  const bulkTargets = q.filter((p) => checked.includes(p.id) && p.flags.length === 0);
  const cols: Column<Payment>[] = [
    { key: 'sel', header: 'Select', cell: (p) => <input type="checkbox" aria-label={`Select ${p.code}`} className="h-4 w-4 accent-[#0F766E]" disabled={p.flags.length > 0} checked={checked.includes(p.id)} onClick={(e) => e.stopPropagation()} onChange={(e) => setChecked(e.target.checked ? [...checked, p.id] : checked.filter((x) => x !== p.id))} /> },
    { key: 'unit', header: 'Unit', cell: (p) => <b>{unitById(d, p.unitId)!.code}</b>, sort: (p) => unitById(d, p.unitId)!.code },
    { key: 'tenant', header: 'Tenant', cell: (p) => userName(d, d.tenancies.find((t) => t.id === p.tenancyId)!.tenantId) },
    { key: 'code', header: 'Code', cell: (p) => <span className="font-mono text-xs">{p.code}</span> },
    { key: 'amount', header: 'Amount', align: 'right', cell: (p) => <MoneyText cents={p.amount} />, sort: (p) => p.amount },
    { key: 'paid', header: 'Paid', cell: (p) => fmtDateTime(p.paidAt), sort: (p) => p.paidAt },
    { key: 'sub', header: 'Submitted', cell: (p) => fmtDateTime(p.submittedAt), sort: (p) => p.submittedAt },
    { key: 'flags', header: 'Flags', cell: (p) => <FlagChips p={p} /> },
  ];
  return (
    <Page title="Verification queue" subtitle="Check each payment against the Family Bank paybill statement. Oldest first."
      actions={<>
        <Button variant="outline" onClick={() => exportXlsx(`verification-queue-${monthKey(d.now)}`, 'Queue', ['Unit', 'Tenant', 'Code', 'Amount (KES)', 'Paid', 'Submitted', 'Flags'], q.map((p) => [unitById(d, p.unitId)!.code, userName(d, d.tenancies.find((t) => t.id === p.tenancyId)!.tenantId), p.code, wholeKes(p.amount), fmtDateTime(p.paidAt), fmtDateTime(p.submittedAt), p.flags.join(', ')]), ['Total', '', '', wholeKes(q.reduce((a, p) => a + p.amount, 0)), '', '', ''])}><Download />Export Excel</Button>
        <Button variant="outline" onClick={() => setRecordOpen(true)}><Wallet />Record payment</Button>
        <Button disabled={!bulkTargets.length} onClick={() => pin.run(() => { setBulkSeen(false); setBulkOpen(true); })}><CheckCircle2 />Bulk verify ({bulkTargets.length})</Button>
      </>}>
      <p className="flex items-center gap-2 text-xs text-slate-600"><Keyboard className="h-4 w-4" aria-hidden />Shortcuts: <kbd className="rounded border px-1">V</kbd> verify · <kbd className="rounded border px-1">R</kbd> reject · <kbd className="rounded border px-1">J</kbd>/<kbd className="rounded border px-1">K</kbd> next / previous. {clean.length} of {q.length} rows have no flags and can be bulk verified.</p>
      {q.length === 0 ? <EmptyState icon={CheckCircle2} title="Queue is empty" body="All submitted payments are verified. Record a payment from a statement line if a tenant paid without submitting." action={<Button onClick={() => setRecordOpen(true)}>Record payment</Button>} /> : (
        <div className="grid gap-4 xl:grid-cols-5">
          <div className="xl:col-span-3"><DataTable rows={q} columns={cols} rowKey={(p) => p.id} onRowClick={(p) => select(p.id)} selectedKey={selId} /></div>
          <Card className="p-4 xl:col-span-2 xl:sticky xl:top-20 xl:self-start">{sel ? <VerifyDetail key={sel.id} p={sel} compact registerShortcuts={(h) => (handlers.current = h)} /> : null}</Card>
        </div>
      )}
      {pin.dialog}
      <ConfirmDialog open={bulkOpen} onOpenChange={setBulkOpen} title={`Verify ${bulkTargets.length} payments?`} confirmLabel="Verify all" disabled={!bulkSeen}
        body={`Total ${fmtKES(bulkTargets.reduce((a, p) => a + p.amount, 0))}. Only rows without flags are included.`}
        onConfirm={() => { bulkTargets.forEach((p) => d.verifyPayment(p.id)); toast.success(`Verified ${bulkTargets.length} payments. Receipts sent.`); setChecked([]); setBulkOpen(false); }}>
        <div className="flex flex-col gap-2">
          {bulkTargets.map((p) => <div key={p.id} className="flex justify-between text-sm"><span>{unitById(d, p.unitId)!.code} · <span className="font-mono text-xs">{p.code}</span></span><MoneyText cents={p.amount} /></div>)}
          <Checkbox id="bulkseen" checked={bulkSeen} onChange={setBulkSeen} label={<>I have seen all these payments on the <b>Family Bank</b> statement</>} />
        </div>
      </ConfirmDialog>
      <Dialog open={recordOpen} onOpenChange={setRecordOpen} title="Record payment" description="From a statement line. The payment is created as Verified."><RecordPaymentForm onDone={() => setRecordOpen(false)} /></Dialog>
    </Page>
  );
}

export function UnitsPage() {
  const d = useD(); const me = useMe(); const [params, setParams] = useSearchParams();
  const isLandlord = me.role === 'landlord';
  const sel = params.get('unit');
  const rows = d.units.filter((u) => u.propertyId === 'prop-rock').map((u) => {
    const t = tenancyForUnit(d, u.id, ['active', 'reserved', 'pending']); const tn = t ? userById(d, t.tenantId) : undefined;
    return { u, t, tn, status: unitStatus(d, u.id), rent: currentRent(u), bal: t && t.status === 'active' ? balance(ledgerFor(d, t.id)) : 0 };
  });
  type R = (typeof rows)[number];
  const cols: Column<R>[] = [
    { key: 'code', header: 'Unit', cell: (r) => <b>{r.u.code}</b>, sort: (r) => r.u.code.charCodeAt(0) * 100 + Number(r.u.code.slice(1)) },
    { key: 'type', header: 'Type', cell: (r) => r.u.type, sort: (r) => r.u.type },
    { key: 'floor', header: 'Floor', cell: (r) => r.u.floor, sort: (r) => r.u.floor },
    ...(isLandlord ? [{ key: 'rent', header: 'Rent', align: 'right' as const, cell: (r: R) => <MoneyText cents={r.rent} />, sort: (r: R) => r.rent }] : []),
    { key: 'tenant', header: 'Tenant', cell: (r) => r.tn?.name ?? <span className="text-slate-400">—</span>, sort: (r) => r.tn?.name ?? '' },
    { key: 'phone', header: 'Phone', cell: (r) => r.tn ? fmtPhone(r.tn.phone) : '' },
    ...(!isLandlord ? [{ key: 'id', header: 'ID', cell: (r: R) => maskId(r.tn?.idNumber) }] : []),
    { key: 'status', header: 'Status', cell: (r) => <StatusChip status={r.status} />, sort: (r) => r.status },
    ...(isLandlord ? [{ key: 'bal', header: 'Balance', align: 'right' as const, cell: (r: R) => <MoneyText cents={r.bal} className={r.bal > 0 ? 'text-red-700' : ''} />, sort: (r: R) => r.bal }] : []),
  ];
  const exportIt = () => isLandlord
    ? exportXlsx(`units-${monthKey(d.now)}`, 'Units', ['Unit', 'Type', 'Floor', 'Rent (KES)', 'Tenant', 'Phone', 'Status', 'Balance (KES)'], rows.map((r) => [r.u.code, r.u.type, r.u.floor, wholeKes(r.rent), r.tn?.name ?? '', r.tn ? fmtPhone(r.tn.phone) : '', STATUS_META[r.status].label, wholeKes(r.bal)]), ['Total', '', '', wholeKes(rows.reduce((a, r) => a + r.rent, 0)), '', '', '', wholeKes(rows.reduce((a, r) => a + r.bal, 0))])
    : exportXlsx(`units-${monthKey(d.now)}`, 'Units', ['Unit', 'Type', 'Floor', 'Tenant', 'Phone', 'ID', 'Status'], rows.map((r) => [r.u.code, r.u.type, r.u.floor, r.tn?.name ?? '', r.tn ? fmtPhone(r.tn.phone) : '', maskId(r.tn?.idNumber), STATUS_META[r.status].label]));
  return (
    <Page title={isLandlord ? 'Units and tenants' : 'Units'} subtitle={isLandlord ? '31 units at ROCK Apartments' : <span className="inline-flex items-center gap-2">Payments are view-only for caretakers <CaretakerLock /></span>}>
      <DataTable rows={rows} columns={cols} rowKey={(r) => r.u.id} onRowClick={(r) => setParams({ unit: r.u.id })} filterText={(r) => `${r.u.code} ${r.tn?.name ?? ''} ${r.status}`} filterPlaceholder="Filter by unit, tenant or status"
        toolbar={<Button variant="outline" onClick={exportIt}><Download />Export Excel</Button>} selectedKey={sel ?? undefined} />
      <Sheet open={!!sel} onOpenChange={(v) => !v && setParams({})} title={sel ? `Unit ${unitById(d, sel)?.code}` : ''}>{sel && <UnitDetailPanel unitId={sel} />}</Sheet>
    </Page>
  );
}

export function RentsPage() {
  const d = useD(); const pin = usePinGate();
  const units = d.units.filter((u) => u.propertyId === 'prop-rock');
  const [sel, setSel] = React.useState<string[]>([]);
  const [amount, setAmount] = React.useState('');
  const [from, setFrom] = React.useState('2027-01-01');
  const [reason, setReason] = React.useState('');
  const [confirm, setConfirm] = React.useState(false);
  const [hist, setHist] = React.useState<string | null>(null);
  const [rate, setRate] = React.useState<{ id: string; v: string; from: string; reason: string } | null>(null);
  const histUnit = hist ? unitById(d, hist)! : null;
  return (
    <Page title="Rents and charges" subtitle="Changes apply from an effective date. Past invoices are never changed.">
      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2"><CardHeader><CardTitle>Bulk rent editor</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => setSel(units.filter((u) => u.type === 'Bedsitter').map((u) => u.id))}>Select all bedsitters</Button>
              <Button size="sm" variant="outline" onClick={() => setSel(units.filter((u) => u.type === 'One-bedroom').map((u) => u.id))}>Select all one-bedrooms</Button>
              <Button size="sm" variant="ghost" onClick={() => setSel([])}>Clear</Button>
            </div>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-8">
              {units.map((u) => (
                <label key={u.id} className={`flex cursor-pointer flex-col rounded-lg border-2 p-2 text-sm focus-within:ring-2 focus-within:ring-brand ${sel.includes(u.id) ? 'border-brand bg-brand-50' : 'border-slate-200 bg-white'}`}>
                  <span className="flex items-center gap-1.5"><input type="checkbox" className="h-4 w-4 accent-[#0F766E]" checked={sel.includes(u.id)} onChange={(e) => setSel(e.target.checked ? [...sel, u.id] : sel.filter((x) => x !== u.id))} /><b>{u.code}</b></span>
                  <span className="text-xs tabular-nums text-slate-600">{fmtKES(currentRent(u))}</span>
                  <button type="button" className="mt-1 self-start text-[11px] text-brand underline" onClick={(e) => { e.preventDefault(); setHist(u.id); }}>History</button>
                </label>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="New rent (KES)" htmlFor="nr"><Input id="nr" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))} /></Field>
              <Field label="Effective from" htmlFor="ef"><Input id="ef" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
              <Field label="Reason" htmlFor="rr"><Input id="rr" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Annual review 2027" /></Field>
            </div>
            <Button className="self-start" disabled={!sel.length || !(Number(amount) > 0) || !reason.trim()} onClick={() => pin.run(() => setConfirm(true))}>Apply to {sel.length} unit{sel.length === 1 ? '' : 's'}</Button>
          </CardContent></Card>
        <Card><CardHeader><CardTitle>Charges</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-4">
            {d.chargeTypes.map((c) => (
              <div key={c.id} className="rounded-lg border border-slate-200 p-3">
                <div className="flex items-center justify-between"><p className="font-semibold">{c.name}</p><p className="tabular-nums">{fmtKES(c.rate)} / {c.per}</p></div>
                <ul className="mt-2 text-xs text-slate-600">{[...c.versions].reverse().map((v, i) => <li key={i}>v{c.versions.length - i}: {fmtKES(v.rate)} from {fmtDate(v.effectiveFrom)} · {v.reason} · {v.by}</li>)}</ul>
                <Button size="sm" variant="outline" className="mt-2" onClick={() => setRate({ id: c.id, v: String(c.rate / 100), from: '2027-01-01', reason: '' })}>New version</Button>
              </div>
            ))}
            <NeverDeletedNote />
          </CardContent></Card>
      </div>
      {pin.dialog}
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="Change rent?" confirmLabel="Apply" onConfirm={() => { const r = d.updateRent(sel, kes(Number(amount)), from, reason); r.ok ? toast.success(r.message ?? 'Saved') : toast.error(r.error); setConfirm(false); setSel([]); }}
        body={`${sel.length} unit(s) to ${fmtKES(kes(Number(amount) || 0))} from ${fmtDate(from)}. Past invoices are never changed.`} />
      <Dialog open={!!histUnit} onOpenChange={(v) => !v && setHist(null)} title={`Rate history · ${histUnit?.code ?? ''}`} description="Past invoices are never changed.">
        {histUnit && <ul className="flex flex-col gap-2 text-sm">{[...histUnit.rentHistory].reverse().map((r, i) => <li key={i} className="rounded-lg border border-slate-200 p-3"><b className="tabular-nums">{fmtKES(r.amount)}</b> from {fmtDate(r.effectiveFrom)}<br /><span className="text-slate-600">{r.reason} · {r.by} · {fmtDate(r.at)}</span></li>)}</ul>}
      </Dialog>
      <ConfirmDialog open={!!rate} onOpenChange={(v) => !v && setRate(null)} title="New charge version" confirmLabel="Save version" disabled={!rate?.reason.trim()}
        onConfirm={() => { const r = d.updateChargeRate(rate!.id, kes(Number(rate!.v)), rate!.from, rate!.reason); r.ok ? toast.success('New version saved') : toast.error(r.error); setRate(null); }}>
        {rate && <div className="flex flex-col gap-3">
          <Field label="Rate (KES)" htmlFor="crv"><Input id="crv" inputMode="numeric" value={rate.v} onChange={(e) => setRate({ ...rate, v: e.target.value.replace(/\D/g, '') })} /></Field>
          <Field label="Effective from" htmlFor="crf"><Input id="crf" type="date" value={rate.from} onChange={(e) => setRate({ ...rate, from: e.target.value })} /></Field>
          <Field label="Reason" htmlFor="crr"><Input id="crr" value={rate.reason} onChange={(e) => setRate({ ...rate, reason: e.target.value })} /></Field>
        </div>}
      </ConfirmDialog>
    </Page>
  );
}

const invTotal = (d: ReturnType<typeof useD>, inv: Invoice) => d.charges.filter((c) => c.invoiceId === inv.id).reduce((a, c) => a + c.amount, 0);

export function BillingPage() {
  const d = useD(); const nav = useNavigate();
  const months = Array.from(new Set(d.invoices.map((i) => i.month))).sort().reverse();
  const [month, setMonth] = React.useState(monthKey(d.now) > months[0] ? months[0] : monthKey(d.now));
  const [tab, setTab] = React.useState<'invoices' | 'payments'>('invoices');
  const [rev, setRev] = React.useState<Payment | null>(null);
  const invs = d.invoices.filter((i) => i.month === month);
  type IR = { inv: Invoice; unit: string; tenant: string; total: number };
  const rows: IR[] = invs.map((inv) => ({ inv, unit: unitById(d, inv.unitId)!.code, tenant: userName(d, d.tenancies.find((t) => t.id === inv.tenancyId)!.tenantId), total: invTotal(d, inv) }));
  const pays = d.payments.filter((p) => p.status === 'verified' && p.verifiedAt && monthKey(p.verifiedAt) === month);
  const cols: Column<IR>[] = [
    { key: 'no', header: 'Invoice', cell: (r) => <span className="font-mono text-xs">{r.inv.number}</span>, sort: (r) => r.inv.number },
    { key: 'unit', header: 'Unit', cell: (r) => <b>{r.unit}</b>, sort: (r) => r.unit.charCodeAt(0) * 100 + Number(r.unit.slice(1)) },
    { key: 'tenant', header: 'Tenant', cell: (r) => r.tenant, sort: (r) => r.tenant },
    { key: 'kind', header: 'Type', cell: (r) => <Badge>{r.inv.kind}</Badge> },
    { key: 'issued', header: 'Issued', cell: (r) => fmtDate(r.inv.issuedAt), sort: (r) => r.inv.issuedAt },
    { key: 'total', header: 'Total', align: 'right', cell: (r) => <MoneyText cents={r.total} />, sort: (r) => r.total },
    { key: 'credit', header: 'Credit applied', align: 'right', cell: (r) => r.inv.creditApplied ? <MoneyText cents={r.inv.creditApplied} /> : '' },
  ];
  const pcols: Column<Payment>[] = [
    { key: 'rc', header: 'Receipt', cell: (p) => <span className="font-mono text-xs">{p.receiptNo}</span>, sort: (p) => p.receiptNo ?? '' },
    { key: 'unit', header: 'Unit', cell: (p) => <b>{unitById(d, p.unitId)!.code}</b> },
    { key: 'code', header: 'Code', cell: (p) => <span className="font-mono text-xs">{p.code}</span> },
    { key: 'amt', header: 'Amount', align: 'right', cell: (p) => <MoneyText cents={p.amount} />, sort: (p) => p.amount },
    { key: 'v', header: 'Verified', cell: (p) => fmtDateTime(p.verifiedAt!), sort: (p) => p.verifiedAt! },
    { key: 'st', header: 'Status', cell: (p) => <PaymentStatusBadge p={p} /> },
    { key: 'act', header: 'Action', cell: (p) => p.reversed ? null : <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); setRev(p); }}><RotateCcw />Reverse</Button> },
  ];
  return (
    <Page title="Billing" subtitle="Invoices and verified payments by month. Nothing here can be deleted."
      actions={<Button variant="outline" onClick={() => tab === 'invoices'
        ? exportXlsx(`invoices-${month}`, 'Invoices', ['Invoice', 'Unit', 'Tenant', 'Type', 'Issued', 'Total (KES)'], rows.map((r) => [r.inv.number, r.unit, r.tenant, r.inv.kind, fmtDate(r.inv.issuedAt), wholeKes(r.total)]), ['Total', '', '', '', '', wholeKes(rows.reduce((a, r) => a + r.total, 0))])
        : exportXlsx(`payments-${month}`, 'Payments', ['Receipt', 'Unit', 'Code', 'Amount (KES)', 'Verified', 'Reversed'], pays.map((p) => [p.receiptNo, unitById(d, p.unitId)!.code, p.code, wholeKes(p.amount), fmtDateTime(p.verifiedAt!), p.reversed ? 'Yes' : '']), ['Total', '', '', wholeKes(pays.reduce((a, p) => a + p.amount, 0)), '', ''])}><Download />Export Excel</Button>}>
      <div className="flex flex-wrap items-center gap-3">
        <Select aria-label="Month" className="w-48" value={month} onChange={(e) => setMonth(e.target.value)}>{months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}</Select>
        <div className="inline-flex rounded-lg bg-slate-100 p-1">{(['invoices', 'payments'] as const).map((x) => <button key={x} onClick={() => setTab(x)} className={`rounded-md px-3 py-1.5 text-sm font-medium ${tab === x ? 'bg-white shadow-sm' : 'text-slate-600'}`}>{x === 'invoices' ? `Invoices (${rows.length})` : `Verified payments (${pays.length})`}</button>)}</div>
        <span className="text-sm text-slate-600">Total {fmtKES(tab === 'invoices' ? rows.reduce((a, r) => a + r.total, 0) : pays.reduce((a, p) => a + p.amount, 0))}</span>
      </div>
      {tab === 'invoices' ? <DataTable rows={rows} columns={cols} rowKey={(r) => r.inv.id} onRowClick={(r) => nav(`/web/billing/${r.inv.id}`)} filterText={(r) => `${r.unit} ${r.tenant} ${r.inv.number}`} />
        : <DataTable rows={pays} columns={pcols} rowKey={(p) => p.id} filterText={(p) => `${unitById(d, p.unitId)!.code} ${p.code} ${p.receiptNo}`} />}
      <NeverDeletedNote />
      {rev && <ReverseDialog p={rev} open onOpenChange={(v) => !v && setRev(null)} />}
    </Page>
  );
}

export function InvoiceDetailPage() {
  const { invoiceId } = useParams(); const d = useD(); const nav = useNavigate();
  const inv = d.invoices.find((i) => i.id === invoiceId);
  const [adj, setAdj] = React.useState(false);
  const [print, setPrint] = React.useState(false);
  if (!inv) return <EmptyState title="Invoice not found" body="Go back to billing." action={<Button onClick={() => nav('/web/billing')}>Billing</Button>} />;
  const t = d.tenancies.find((x) => x.id === inv.tenancyId)!; const unit = unitById(d, inv.unitId)!; const tn = userById(d, t.tenantId)!;
  const lines = d.charges.filter((c) => c.invoiceId === inv.id);
  const adjustments = [...d.charges.filter((c) => c.invoiceId === inv.id && c.category === 'other'), ...d.credits.filter((c) => c.invoiceId === inv.id)];
  const body = (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-2"><LogoMark /><div><p className="font-bold">ROCK Apartments</p><p className="text-xs text-slate-600">ROCK Holdings · Nairobi · Paybill 123456, Account {unit.code}</p></div></div>
        <div className="text-right"><p className="text-lg font-bold">Invoice</p><p className="font-mono text-xs">{inv.number}</p><p className="text-xs text-slate-600">Issued {fmtDate(inv.issuedAt)} · Due {fmtDate(inv.dueAt)}</p></div>
      </div>
      <p className="text-sm"><b>{tn.name}</b> · {unit.code} ({unit.type}) · {fmtPhone(tn.phone)}</p>
      <table className="w-full text-sm"><thead><tr className="border-b border-slate-300 text-left"><th className="py-2">Description</th><th className="py-2">Added</th><th className="py-2 text-right">Amount</th></tr></thead>
        <tbody>{lines.map((c) => <tr key={c.id} className="border-b border-slate-100"><td className="py-2">{c.description}</td><td className="py-2 text-xs text-slate-500">{fmtDate(c.date)}</td><td className="py-2 text-right"><MoneyText cents={c.amount} /></td></tr>)}
          {d.credits.filter((c) => c.invoiceId === inv.id).map((c) => <tr key={c.id} className="border-b border-slate-100 text-brand-dark"><td className="py-2">{c.kind === 'waiver' ? 'Waiver' : c.kind === 'deposit-applied' ? 'Deposit applied' : 'Credit note'}: {c.reason}</td><td className="py-2 text-xs">{fmtDate(c.date)}</td><td className="py-2 text-right"><MoneyText cents={-c.amount} /></td></tr>)}
        </tbody>
        <tfoot><tr><td className="py-2 font-semibold" colSpan={2}>Total</td><td className="py-2 text-right font-bold"><MoneyText cents={lines.reduce((a, c) => a + c.amount, 0) - d.credits.filter((c) => c.invoiceId === inv.id).reduce((a, c) => a + c.amount, 0)} /></td></tr>
          {inv.creditApplied ? <tr><td colSpan={2} className="py-1 text-brand-dark">Less credit from overpayment</td><td className="py-1 text-right text-brand-dark"><MoneyText cents={-inv.creditApplied} /></td></tr> : null}</tfoot>
      </table>
      <p className="text-[11px] text-slate-500">Pay by M-Pesa Paybill 123456 (Family Bank), account {unit.code}. No cash. Records are never edited; corrections appear as adjustments.</p>
    </div>
  );
  return (
    <Page title={`Invoice ${inv.number}`} subtitle={`${unit.code} · ${tn.name} · ${monthLabel(inv.month)}`} actions={<><Button variant="outline" onClick={() => nav('/web/billing')}>Back</Button><Button variant="outline" onClick={() => setPrint(true)}><Printer />Print / PDF</Button><Button onClick={() => setAdj(true)}>Add adjustment</Button></>}>
      <Card className="max-w-3xl p-6">{body}</Card>
      {adjustments.length > 0 && <p className="text-sm text-slate-600">{adjustments.length} adjustment(s) recorded against this invoice.</p>}
      <NeverDeletedNote />
      <AdjustmentDialog tenancyId={t.id} invoiceId={inv.id} open={adj} onOpenChange={setAdj} />
      <PrintPreview open={print} onOpenChange={setPrint} title="Invoice PDF">{body}</PrintPreview>
    </Page>
  );
}

export const ApprovalsPage = () => <Page title="Approvals" subtitle="Tenancies registered by the caretaker and readings disputed by tenants."><ApprovalsPanel /></Page>;
void AllocationPreview; void Stat; void Textarea; void FileText;
