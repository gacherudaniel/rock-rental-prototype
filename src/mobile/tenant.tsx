import * as React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { AlertTriangle, ArrowRight, Bell, CheckCircle2, ChevronRight, ClipboardPaste, Clock, Copy, Droplets, FileText, HelpCircle, Home, Info, LogOut, Megaphone, Phone, Receipt, ShieldCheck, User, Wallet, Wrench, Lock } from 'lucide-react';
import { useD, useMe } from '@/components/hooks';
import { MobileScreen, ListButton, type TabDef } from './shell';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Field, Input, Select, Textarea, Switch } from '@/components/ui/input';
import { Tooltip } from '@/components/ui/tooltip';
import { MeterPhoto, MoneyText, StatusChip, Stat, EmptyState } from '@/components/domain-ui';
import { PaymentStatusBadge, PrintableStatement, ReceiptView, StatementTable } from '@/components/finance';
import { PrintPreview, ConfirmDialog } from '@/components/dialogs';
import { durationText, fmtDate, fmtDateTime, fmtKES, fmtPhone, kes, maskId, monthKey, monthLabel, relativeAge, telHref, eat } from '@/domain/format';
import { findDuplicate, isValidCode, normaliseRef, parseMpesaSms } from '@/domain/mpesa';
import { pendingReadingForUnit, tenantSummary, userById, unitById, openIssues } from '@/mock/selectors';
import { consumption } from '@/mock/ops';
import { EXAMPLE_SMS } from '@/mock/seed';
import { copyText } from '@/lib/utils';
import { t } from '@/strings';
import { NotificationsScreen } from './common';

export function useTenantTabs(): TabDef[] {
  const d = useD(); const me = useMe();
  const myIssues = d.issues.filter((i) => i.createdBy === me.userId && i.status === 'resolved').length;
  return [
    { to: '/m/t/home', label: 'Home', icon: Home },
    { to: '/m/t/pay', label: 'Pay', icon: Wallet },
    { to: '/m/t/issues', label: 'Issues', icon: Wrench, badge: myIssues },
    { to: '/m/t/more', label: 'More', icon: User },
  ];
}

function useTenant() {
  const d = useD(); const me = useMe();
  return { d, me, sum: tenantSummary(d, me.userId) };
}

export function TenantHome() {
  const { d, sum } = useTenant();
  const nav = useNavigate(); const tabs = useTenantTabs();
  if (!sum) return <MobileScreen title="Home" tabs={tabs}><EmptyState title="No tenancy yet" body="Your tenancy is waiting for landlord approval." /></MobileScreen>;
  const reading = pendingReadingForUnit(d, sum.unit.id);
  const anns = d.announcements.slice(0, 2);
  const dueDate = sum.latestInvoice ? fmtDate(sum.latestInvoice.dueAt) : '—';
  const first = sum.user.name.split(' ')[0];
  const hour = Number(new Date(new Date(d.now).getTime() + 3 * 3600000).toISOString().slice(11, 13));
  return (
    <MobileScreen title={`${hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'}, ${first}`} subtitle="ROCK Apartments" tabs={tabs}>
      <Card className="flex items-center gap-3 bg-brand p-4 text-white">
        <Home className="h-8 w-8 shrink-0 opacity-90" aria-hidden />
        <div><p className="text-lg font-bold">{sum.unit.code} · {sum.unit.type}</p><p className="text-sm text-teal-100">ROCK Apartments, Nairobi</p></div>
      </Card>
      <Card className="flex flex-col gap-3 p-4">
        <div className="flex items-center justify-between"><p className="text-sm text-slate-600">Amount due</p><StatusChip status={sum.status} /></div>
        <MoneyText cents={Math.max(0, sum.balance)} className="text-3xl font-bold text-slate-900" />
        {sum.credit > 0 && <p className="text-sm text-brand-dark">You have {fmtKES(sum.credit)} credit for your next bill.</p>}
        {sum.awaiting > 0 && <p className="flex items-center gap-2 rounded-lg border border-blue-600 bg-white p-2 text-sm text-blue-700"><Clock className="h-4 w-4" aria-hidden />{fmtKES(sum.awaiting)} {t.awaitingTenant.toLowerCase()}</p>}
        <p className="text-sm text-slate-600">Due {dueDate} · grace to the {d.settings.graceDay}th</p>
        <Button size="xl" onClick={() => nav('/m/t/pay')} disabled={sum.toPay <= 0 && sum.awaiting > 0}>{sum.toPay > 0 ? `Pay now · ${fmtKES(sum.toPay)}` : 'Pay now'}</Button>
      </Card>
      {reading && (
        <button onClick={() => nav('/m/t/reading')} className="flex items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
          <Droplets className="h-6 w-6 shrink-0 text-amber-700" aria-hidden />
          <span className="flex-1"><span className="block font-semibold text-amber-900">Confirm your water reading</span><span className="text-sm text-amber-800">{consumption(reading).toFixed(1)} m³ = {fmtKES(Math.round(consumption(reading) * 15000))}</span></span>
          <ChevronRight className="h-5 w-5 text-amber-700" aria-hidden />
        </button>
      )}
      {sum.lastPayment && (
        <Card className="p-4">
          <p className="mb-2 text-sm font-semibold text-slate-700">Last payment</p>
          <div className="flex items-center justify-between"><div><MoneyText cents={sum.lastPayment.amount} className="text-lg font-bold" /><p className="text-xs text-slate-600">{fmtDateTime(sum.lastPayment.paidAt)} · <span className="font-mono">{sum.lastPayment.code}</span></p></div><PaymentStatusBadge p={sum.lastPayment} /></div>
          {sum.lastPayment.status === 'submitted' && <p className="mt-2 text-sm font-medium text-blue-700">{t.awaitingTenant}</p>}
          {sum.lastPayment.status === 'verified' && <Button variant="link" className="px-0" onClick={() => nav(`/m/t/receipts/${sum.lastPayment!.id}`)}>View receipt</Button>}
        </Card>
      )}
      <div className="flex items-center justify-between"><h2 className="font-semibold">Announcements</h2><Button variant="link" onClick={() => nav('/m/t/announcements')}>See all</Button></div>
      {anns.map((a) => (
        <Card key={a.id} className="p-4">
          <div className="flex items-start gap-2">{a.urgent ? <Badge variant="red"><AlertTriangle />Urgent</Badge> : <Megaphone className="h-4 w-4 text-brand" aria-hidden />}<p className="font-semibold">{a.title}</p></div>
          <p className="mt-1 text-sm text-slate-700">{a.body}</p><p className="mt-1 text-xs text-slate-500">{fmtDate(a.at)}</p>
        </Card>
      ))}
    </MobileScreen>
  );
}

function CopyRow({ label, value, display }: { label: string; value: string; display?: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3">
      <div><p className="text-xs text-slate-600">{label}</p><p className="text-2xl font-bold tabular-nums text-slate-900">{display ?? value}</p></div>
      <Button size="lg" variant="soft" aria-label={`Copy ${label}`} onClick={async () => { (await copyText(value)) ? toast.success(t.pay.copied, { description: `${label}: ${display ?? value}` }) : toast.error('Copy failed'); }}><Copy />{t.pay.copy}</Button>
    </div>
  );
}

type Parsed = { code: string; amount: string; date: string; time: string; receiver: string; account: string };

export function TenantPay() {
  const { d, sum } = useTenant();
  const nav = useNavigate(); const tabs = useTenantTabs();
  const [step, setStep] = React.useState<'how' | 'paste' | 'review' | 'done'>('how');
  const [text, setText] = React.useState('');
  const [manual, setManual] = React.useState(false);
  const [f, setF] = React.useState<Parsed>({ code: '', amount: '', date: '', time: '', receiver: '', account: '' });
  const [blockErr, setBlockErr] = React.useState('');
  const [confirm, setConfirm] = React.useState(false);
  if (!sum) return <MobileScreen title="Pay" tabs={tabs}><EmptyState title="Nothing to pay" body="You have no active tenancy." /></MobileScreen>;
  const prop = d.properties[0];
  const amountDue = sum.toPay;

  if (!d.online) return (
    <MobileScreen title={t.pay.title} tabs={tabs}>
      <EmptyState icon={AlertTriangle} title={t.offline.blocked} body="You can still see the paybill details below." />
      <CopyRow label={t.pay.paybill} value={prop.paybill} /><CopyRow label={t.pay.account} value={sum.unit.code} />
    </MobileScreen>
  );

  const readMessage = () => {
    setBlockErr('');
    const p = parseMpesaSms(text);
    if (p.confidence === 0) {
      setManual(true);
      setF({ code: '', amount: amountDue ? String(amountDue / 100) : '', date: d.now.slice(0, 10), time: '', receiver: prop.accountName, account: sum.unit.code });
      setStep('review'); return;
    }
    const dup = findDuplicate(p.code!, d.payments);
    if (dup) { setBlockErr(`This transaction code has already been submitted (${unitById(d, dup.unitId)!.code} on ${fmtDate(dup.submittedAt)}).`); return; }
    const local = p.paidAt ? new Date(new Date(p.paidAt).getTime() + 3 * 3600000).toISOString() : '';
    setManual(false);
    setF({ code: p.code!, amount: String((p.amountCents ?? 0) / 100), date: local.slice(0, 10), time: local.slice(11, 16), receiver: p.receiver ?? '', account: p.account ?? '' });
    setStep('review');
  };
  const pasteFromClipboard = async () => {
    try { const v = await navigator.clipboard.readText(); if (v) { setText(v); toast.success('Pasted'); } else toast.info('Clipboard is empty'); }
    catch { toast.info('Paste was blocked', { description: 'Long-press the box and choose Paste, or use an example SMS.' }); }
  };
  const warnings: string[] = [];
  if (step === 'review') {
    if (f.account && normaliseRef(f.account) !== sum.unit.code) warnings.push(t.pay.accountMismatch(normaliseRef(f.account), sum.unit.code));
    if (f.receiver && f.receiver.toUpperCase() !== prop.accountName) warnings.push(t.pay.otherBusiness);
    if (Number(f.amount) > 0 && amountDue > 0 && kes(Number(f.amount)) !== amountDue) warnings.push(`Amount differs from what is due (${fmtKES(amountDue)}). That's fine for part payments.`);
  }
  const valid = isValidCode(f.code) && Number(f.amount) > 0 && /^\d{4}-\d{2}-\d{2}$/.test(f.date) && /^\d{2}:\d{2}$/.test(f.time);
  const submit = () => {
    const [y, m, dd] = f.date.split('-').map(Number); const [h, mi] = f.time.split(':').map(Number);
    const r = d.submitPayment({ tenancyId: sum.tenancy.id, code: f.code.toUpperCase(), amount: kes(Number(f.amount)), paidAt: eat(y, m, dd, h, mi), receiver: f.receiver, account: f.account, smsText: manual ? undefined : text, manual });
    setConfirm(false);
    if (r.ok) setStep('done'); else { setBlockErr(r.error); toast.error(r.error); }
  };
  const stepNo = { how: 1, paste: 2, review: 3, done: 4 }[step];
  return (
    <MobileScreen title={t.pay.title} subtitle={`Step ${stepNo} of 4`} tabs={tabs} back={step === 'how' ? undefined : true} loadingKey="pay">
      <div className="flex gap-1" aria-hidden>{[1, 2, 3, 4].map((i) => <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= stepNo ? 'bg-brand' : 'bg-slate-200'}`} />)}</div>
      {step === 'how' && (
        <>
          <Card className="flex flex-col gap-3 p-4">
            <h2 className="text-lg font-semibold">{t.pay.howTo}</h2>
            <CopyRow label={t.pay.paybill} value={prop.paybill} />
            <CopyRow label={t.pay.account} value={sum.unit.code} />
            <CopyRow label={t.pay.amount} value={String(amountDue / 100)} display={fmtKES(amountDue)} />
            {sum.awaiting > 0 && <p className="text-sm text-blue-700">{fmtKES(sum.awaiting)} is already awaiting confirmation and is not included.</p>}
          </Card>
          <Card className="p-4">
            <ol className="flex flex-col gap-2">{t.pay.steps.map((s, i) => <li key={s} className="flex gap-3 text-base"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-bold text-brand-dark">{i + 1}</span>{s.replace('A12', sum.unit.code)}</li>)}</ol>
          </Card>
          <p className="flex gap-2 text-sm text-slate-600"><Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />No cash. Money goes straight to {prop.accountName} at {prop.bank}. ROCK Rental never holds your money.</p>
          <Button size="xl" onClick={() => setStep('paste')}>{t.pay.iHavePaid}<ArrowRight /></Button>
        </>
      )}
      {step === 'paste' && (
        <>
          <h2 className="text-lg font-semibold">{t.pay.pasteTitle}</h2>
          <p className="text-slate-600">{t.pay.pasteHint}</p>
          <Textarea aria-label="M-Pesa confirmation message" className="min-h-[160px] font-mono text-sm" value={text} onChange={(e) => { setText(e.target.value); setBlockErr(''); }} placeholder="SL3XK7QW2D Confirmed. Ksh9,000.00 sent to ROCK HOLDINGS for account A12…" />
          <div className="grid grid-cols-2 gap-2">
            <Button size="lg" variant="outline" onClick={pasteFromClipboard}><ClipboardPaste />{t.pay.paste}</Button>
            <Select aria-label={t.pay.useExample} value="" onChange={(e) => { const ex = EXAMPLE_SMS.find((x) => x.id === e.target.value); if (ex) { setText(ex.text); setBlockErr(''); } }}>
              <option value="">{t.pay.useExample}…</option>
              {EXAMPLE_SMS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
            </Select>
          </div>
          {blockErr && <div role="alert" className="flex gap-2 rounded-xl border border-red-300 bg-red-50 p-3 text-sm font-medium text-red-800"><AlertTriangle className="h-5 w-5 shrink-0" aria-hidden />{blockErr}</div>}
          <Button size="xl" disabled={!text.trim()} onClick={readMessage}>{t.pay.read}</Button>
          <Button variant="link" onClick={() => { setManual(true); setF({ code: '', amount: String(amountDue / 100), date: d.now.slice(0, 10), time: '', receiver: prop.accountName, account: sum.unit.code }); setStep('review'); }}>Type the details instead</Button>
        </>
      )}
      {step === 'review' && (
        <>
          {manual ? (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3"><p className="font-semibold text-amber-900">{t.pay.manualTitle}</p><p className="text-sm text-amber-800">{t.pay.manualHint}</p></div>
          ) : <h2 className="text-lg font-semibold">{t.pay.review}</h2>}
          {warnings.map((w) => <p key={w} className="flex gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900" role="note"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />{w}</p>)}
          <Card className="flex flex-col gap-3 p-4">
            <Field label="Transaction code" htmlFor="pc" error={f.code && !isValidCode(f.code) ? '10 letters and numbers' : undefined}><Input id="pc" className="font-mono uppercase" maxLength={10} value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} /></Field>
            <Field label="Amount (KES)" htmlFor="pa"><Input id="pa" inputMode="numeric" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value.replace(/[^\d]/g, '') })} /></Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Date" htmlFor="pd"><Input id="pd" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
              <Field label="Time (24 h)" htmlFor="pt"><Input id="pt" type="time" value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} /></Field>
            </div>
            <Field label="Paid to" htmlFor="pr"><Input id="pr" value={f.receiver} onChange={(e) => setF({ ...f, receiver: e.target.value })} /></Field>
            <Field label="Account" htmlFor="pac"><Input id="pac" value={f.account} onChange={(e) => setF({ ...f, account: e.target.value })} /></Field>
          </Card>
          {blockErr && <div role="alert" className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm font-medium text-red-800">{blockErr}</div>}
          <Button size="xl" disabled={!valid} onClick={() => setConfirm(true)}>{t.pay.submit}</Button>
          <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="Submit this payment?" confirmLabel="Submit" onConfirm={submit}
            body={`${fmtKES(kes(Number(f.amount) || 0))} · code ${f.code}. Your balance changes only after the landlord confirms it.`} />
        </>
      )}
      {step === 'done' && (
        <div className="flex flex-col items-center gap-4 py-6 text-center">
          <span className="flex h-24 w-24 items-center justify-center rounded-full bg-blue-50 ring-2 ring-blue-600"><Clock className="h-12 w-12 text-blue-700" aria-hidden /></span>
          <h2 className="text-2xl font-bold">{t.pay.submittedTitle}</h2>
          <p className="text-lg text-slate-700">{t.pay.submittedBody}</p>
          <p className="text-sm text-slate-600">Your balance is still {fmtKES(Math.max(0, sum.balance))} until then.</p>
          <Button size="xl" onClick={() => nav('/m/t/statement')}>{t.pay.viewStatement}</Button>
          <Button variant="outline" size="xl" onClick={() => nav('/m/t/home')}>Back to home</Button>
        </div>
      )}
    </MobileScreen>
  );
}

export function TenantStatement() {
  const { d, sum } = useTenant();
  const [month, setMonth] = React.useState('');
  const [preview, setPreview] = React.useState(false);
  if (!sum) return null;
  const months = Array.from(new Set(d.invoices.filter((i) => i.tenancyId === sum.tenancy.id).map((i) => i.month))).sort().reverse();
  return (
    <MobileScreen title="Statement" back="/m/t/more">
      <Card className="flex items-center justify-between p-4"><span className="text-slate-600">Balance</span><MoneyText cents={sum.balance} className="text-xl font-bold" /></Card>
      {sum.awaiting > 0 && <p className="text-sm text-blue-700">{fmtKES(sum.awaiting)} {t.awaitingTenant.toLowerCase()} (not yet in the balance).</p>}
      <div className="flex gap-2">
        <Select aria-label="Month" value={month} onChange={(e) => setMonth(e.target.value)}><option value="">All months</option>{months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}</Select>
        <Button variant="outline" className="h-11 shrink-0" onClick={() => { setPreview(true); toast.success('PDF downloaded', { description: 'Preview opened.' }); }}><FileText />Download PDF</Button>
      </div>
      <Card className="overflow-x-auto p-3"><StatementTable tenancyId={sum.tenancy.id} month={month || undefined} /></Card>
      <PrintPreview open={preview} onOpenChange={setPreview} title="Statement PDF"><PrintableStatement tenancyId={sum.tenancy.id} /></PrintPreview>
    </MobileScreen>
  );
}

export function TenantReceipts() {
  const { d, sum } = useTenant(); const nav = useNavigate();
  if (!sum) return null;
  const pays = d.payments.filter((p) => p.tenancyId === sum.tenancy.id).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  return (
    <MobileScreen title="Receipts and payments" back="/m/t/more">
      {pays.map((p) => (
        <ListButton key={p.id} icon={Receipt} onClick={() => p.status === 'verified' ? nav(`/m/t/receipts/${p.id}`) : undefined}
          label={<span className="flex items-center justify-between gap-2"><MoneyText cents={p.amount} /><PaymentStatusBadge p={p} /></span>}
          sub={<>{fmtDate(p.paidAt)} · <span className="font-mono">{p.code}</span>{p.receiptNo ? ` · ${p.receiptNo}` : ''}{p.status === 'rejected' ? ` · ${p.rejectReason}` : ''}</>} />
      ))}
    </MobileScreen>
  );
}
export function TenantReceipt() {
  const { id } = useParams(); const d = useD();
  const p = d.payments.find((x) => x.id === id);
  return <MobileScreen title="Receipt" back="/m/t/receipts">{p ? <ReceiptView p={p} /> : <EmptyState title="Receipt not found" body="It may not be verified yet." />}</MobileScreen>;
}

export function TenantReading() {
  const { d, sum } = useTenant(); const nav = useNavigate();
  const [dispute, setDispute] = React.useState(false);
  const [note, setNote] = React.useState('');
  if (!sum) return null;
  const r = pendingReadingForUnit(d, sum.unit.id) ?? d.readings.filter((x) => x.unitId === sum.unit.id && !x.superseded).sort((a, b) => b.capturedAt.localeCompare(a.capturedAt))[0];
  if (!r) return <MobileScreen title="Water reading" back="/m/t/home"><EmptyState title="No reading yet" body="The caretaker takes readings at the end of each month." /></MobileScreen>;
  const m3 = consumption(r);
  const left = new Date(r.autoAcceptAt).getTime() - new Date(d.now).getTime();
  return (
    <MobileScreen title="Water reading" subtitle={`${sum.unit.code} · ${monthLabel(r.round)} bill`} back="/m/t/home">
      <MeterPhoto value={r.current} src={r.photo} className="w-full" />
      <Card className="px-4 py-2">
        <Stat label="Previous reading">{r.previous.toFixed(1)}</Stat>
        <Stat label="New reading">{r.current.toFixed(1)}</Stat>
        <Stat label="Consumption">{m3.toFixed(1)} m³</Stat>
        <Stat label="Charge (KES 150 per m³)"><MoneyText cents={Math.round(m3 * 15000)} /></Stat>
        <Stat label="Taken">{fmtDateTime(r.capturedAt)} by {userById(d, r.capturedBy)?.name}</Stat>
      </Card>
      {r.status === 'pending' ? (
        <>
          <p className="flex items-center gap-2 rounded-lg bg-blue-50 p-3 text-sm text-blue-800"><Clock className="h-4 w-4" aria-hidden />Auto-accepted in {durationText(left)}</p>
          <Button size="xl" onClick={() => { const res = d.confirmReading(r.id); res.ok ? (toast.success('Reading confirmed'), nav('/m/t/home')) : toast.error(res.error); }}><CheckCircle2 />Confirm</Button>
          <Button size="xl" variant="outline" onClick={() => setDispute(true)}>Dispute</Button>
        </>
      ) : <p className="rounded-lg bg-slate-50 p-3 text-sm">Status: <b>{r.status === 'accepted' ? `Accepted${r.acceptedHow === 'auto' ? ' (automatically)' : ''}` : r.status === 'disputed' ? 'Disputed, waiting for the landlord' : 'Re-read requested'}</b>{r.resolution ? ` · ${r.resolution}` : ''}</p>}
      <ConfirmDialog open={dispute} onOpenChange={setDispute} title="Dispute this reading" confirmLabel="Send dispute" disabled={!note.trim()}
        onConfirm={() => { const res = d.disputeReading(r.id, note); if (res.ok) { toast.success('Dispute sent to the landlord'); setDispute(false); } else toast.error(res.error); }}>
        <Field label="What looks wrong? (required)" htmlFor="dn"><Textarea id="dn" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. My meter shows 316.2 today" /></Field>
      </ConfirmDialog>
    </MobileScreen>
  );
}

export function TenantMore() {
  const d = useD(); const me = useMe(); const nav = useNavigate(); const tabs = useTenantTabs();
  return (
    <MobileScreen title="More" tabs={tabs}>
      <ListButton icon={FileText} label="Statement" onClick={() => nav('/m/t/statement')} right={<ChevronRight className="h-5 w-5 text-slate-400" />} />
      <ListButton icon={Receipt} label="Receipts" onClick={() => nav('/m/t/receipts')} right={<ChevronRight className="h-5 w-5 text-slate-400" />} />
      <ListButton icon={Droplets} label="Water reading" onClick={() => nav('/m/t/reading')} right={<ChevronRight className="h-5 w-5 text-slate-400" />} />
      <ListButton icon={Megaphone} label="Announcements" onClick={() => nav('/m/t/announcements')} right={<ChevronRight className="h-5 w-5 text-slate-400" />} />
      <ListButton icon={Bell} label="Notifications" sub={`${d.notifications.filter((n) => n.userId === me.userId && !n.read).length} unread`} onClick={() => nav('/m/t/notifications')} />
      <ListButton icon={User} label="Profile" onClick={() => nav('/m/t/profile')} />
      <ListButton icon={Bell} label="Notification settings" onClick={() => nav('/m/t/notif-settings')} />
      <ListButton icon={ShieldCheck} label="Privacy notice" onClick={() => nav('/m/t/privacy')} />
      <ListButton icon={HelpCircle} label="Help" onClick={() => nav('/m/t/help')} />
      <ListButton icon={LogOut} label="Log out" danger onClick={() => { d.logoutMobile(); nav('/m/login?role=tenant'); }} />
    </MobileScreen>
  );
}

export function TenantAnnouncements({ back = '/m/t/more' }: { back?: string }) {
  const d = useD();
  return (
    <MobileScreen title="Announcements" back={back}>
      {d.announcements.map((a) => (
        <Card key={a.id} className="p-4">
          <div className="flex flex-wrap items-center gap-2">{a.urgent && <Badge variant="red"><AlertTriangle />Urgent</Badge>}<p className="font-semibold">{a.title}</p></div>
          <p className="mt-1 text-sm text-slate-700">{a.body}</p><p className="mt-2 text-xs text-slate-500">{fmtDateTime(a.at)} · {userById(d, a.by)?.name} · {a.audience}</p>
        </Card>
      ))}
    </MobileScreen>
  );
}
export function TenantProfile() {
  const { sum } = useTenant();
  if (!sum) return null;
  return (
    <MobileScreen title="Profile" back="/m/t/more">
      <Card className="px-4 py-2">
        <Stat label="Name">{sum.user.name}</Stat><Stat label="Phone">{fmtPhone(sum.user.phone)}</Stat>
        <Stat label="Unit">{sum.unit.code} · {sum.unit.type}</Stat><Stat label="ID number">{maskId(sum.user.idNumber).replace(' ', '')}</Stat>
        <Stat label="Tenant since">{fmtDate(sum.tenancy.moveIn)}</Stat><Stat label="Deposit held"><MoneyText cents={sum.tenancy.deposit} /></Stat>
      </Card>
      <p className="text-sm text-slate-600">To change these details, contact the landlord.</p>
    </MobileScreen>
  );
}
export function TenantNotifSettings() {
  const [prefs, setPrefs] = React.useState({ announcements: true, issues: true, reminders: true });
  const locked = ['Login codes (OTP)', 'Payment confirmations and rejections', 'Statutory and overdue notices'];
  return (
    <MobileScreen title="Notification settings" back="/m/t/more">
      <Card className="divide-y divide-slate-100">
        {([['announcements', 'Announcements'], ['issues', 'Issue updates'], ['reminders', 'Rent reminders before the 1st']] as const).map(([k, label]) => (
          <div key={k} className="flex min-h-[56px] items-center justify-between px-4"><span>{label}</span><Switch id={`np-${k}`} label={label} checked={prefs[k]} onChange={(v) => setPrefs({ ...prefs, [k]: v })} /></div>
        ))}
        {locked.map((l) => (
          <div key={l} className="flex min-h-[56px] items-center justify-between px-4 text-slate-500">
            <span className="flex items-center gap-2"><Lock className="h-4 w-4" aria-hidden />{l}</span>
            <Tooltip content="These messages cannot be muted. They protect your account and money."><span tabIndex={0}><Switch id={`lk-${l}`} label={`${l} (cannot be muted)`} checked onChange={() => {}} disabled /></span></Tooltip>
          </div>
        ))}
      </Card>
    </MobileScreen>
  );
}
export function TenantPrivacy() {
  return <MobileScreen title="Privacy notice" back="/m/t/more"><Card className="flex flex-col gap-3 p-4">{t.privacy.body.map((p) => <p key={p}>{p}</p>)}</Card></MobileScreen>;
}
export function TenantHelp() {
  const d = useD();
  const ct = d.users.find((u) => u.id === 'u-peter')!; const ll = d.users.find((u) => u.id === 'u-mary')!;
  return (
    <MobileScreen title="Help" back="/m/t/more">
      <Card className="flex flex-col gap-3 p-4">
        <p className="font-semibold">Caretaker</p><p>{ct.name} · {fmtPhone(ct.phone)}</p>
        <Button size="xl" onClick={() => { window.location.href = telHref(ct.phone); }}><Phone />Call {ct.name.split(' ')[0]}</Button>
        <p className="text-xs text-slate-500">If calling does not open, dial {fmtPhone(ct.phone)}.</p>
      </Card>
      <Card className="p-4"><p className="font-semibold">Landlord</p><p>{ll.name} · {fmtPhone(ll.phone)}</p><p className="mt-2 text-sm text-slate-600">For payment questions. For repairs, report an issue in the app.</p></Card>
      <Card className="p-4 text-sm text-slate-700"><p className="font-semibold">How do I pay?</p><p>Use M-Pesa Paybill 123456 with your unit number as the account, then paste the confirmation SMS in the Pay tab.</p></Card>
    </MobileScreen>
  );
}
export const TenantNotifications = () => <NotificationsScreen back="/m/t/more" />;
void monthKey; void relativeAge; void openIssues;
