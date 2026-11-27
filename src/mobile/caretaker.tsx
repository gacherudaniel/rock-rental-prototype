import * as React from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { AlertTriangle, Camera, CheckCircle2, ChevronRight, ClipboardList, CloudOff, Droplets, Grid3x3, Home, LogOut, Megaphone, MoreHorizontal, Phone, RefreshCw, UserPlus, Wrench, Bell } from 'lucide-react';
import { useD } from '@/components/hooks';
import { MobileScreen, ListButton, type TabDef } from './shell';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox, Field, Input, Select, Switch, Textarea } from '@/components/ui/input';
import { Sheet } from '@/components/ui/dialog';
import { CaretakerLock, EmptyState, MeterPhoto, Stat, StatusChip, UnitGrid } from '@/components/domain-ui';
import { ConfirmDialog } from '@/components/dialogs';
import { PaymentStatusBadge } from '@/components/finance';
import { fmtDate, fmtDateTime, fmtKES, fmtPhone, kes, maskId, monthLabel, telHref } from '@/domain/format';
import { prorate } from '@/domain/proration';
import { avgConsumption, currentRent, currentRound, lastReadingValue, openIssues, readingFor, readingRowStatus, tenancyForUnit, unitStatus, userById, type ReadingRowStatus } from '@/mock/selectors';
import { shrinkImage, cn } from '@/lib/utils';
import { IssuesList, IssueDetail, NotificationsScreen } from './common';
import { TenantAnnouncements } from './tenant';

export function useCaretakerTabs(): TabDef[] {
  const d = useD();
  return [
    { to: '/m/c/today', label: 'Today', icon: Home },
    { to: '/m/c/readings', label: 'Readings', icon: Droplets },
    { to: '/m/c/issues', label: 'Issues', icon: Wrench, badge: openIssues(d).filter((i) => i.escalatedAt).length },
    { to: '/m/c/units', label: 'Units', icon: Grid3x3 },
    { to: '/m/c/more', label: 'More', icon: MoreHorizontal },
  ];
}

export function CaretakerToday() {
  const d = useD(); const nav = useNavigate(); const tabs = useCaretakerTabs();
  const round = currentRound(d);
  const pendingReads = d.readings.filter((r) => r.round === round && r.status === 'pending' && !r.superseded).length;
  const issues = openIssues(d);
  const pendingT = d.tenancies.filter((t) => t.status === 'pending').length;
  const rereads = d.readings.filter((r) => r.status === 'reread' && !r.superseded).length;
  return (
    <MobileScreen title="Today" subtitle="Peter Otieno · ROCK Apartments" tabs={tabs}>
      <div className="flex items-center justify-between">
        <span className={cn('inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium', d.online ? 'bg-green-50 text-green-800' : 'bg-amber-100 text-amber-900')} role="status">
          {d.online ? <CheckCircle2 className="h-4 w-4" aria-hidden /> : <CloudOff className="h-4 w-4" aria-hidden />}
          {d.online ? (d.syncing ? 'Syncing…' : 'All synced') : `Offline · ${d.outbox.length} waiting`}
        </span>
        {d.conflicts.length > 0 && <Button variant="link" onClick={() => nav('/m/c/attention')}>{d.conflicts.length} need attention</Button>}
      </div>
      <ListButton icon={Droplets} label={`${pendingReads} readings pending tenant confirmation`} sub={`${monthLabel(round)} round`} onClick={() => nav('/m/c/readings')} right={<ChevronRight className="h-5 w-5 text-slate-400" />} />
      {rereads > 0 && <ListButton icon={RefreshCw} label={`${rereads} re-read requested by landlord`} onClick={() => nav('/m/c/readings')} />}
      <ListButton icon={Wrench} label={`${issues.length} open issues, ${issues.filter((i) => i.escalatedAt).length} escalated`} onClick={() => nav('/m/c/issues')} right={<ChevronRight className="h-5 w-5 text-slate-400" />} />
      <ListButton icon={UserPlus} label={`${pendingT} tenant${pendingT === 1 ? '' : 's'} awaiting landlord approval`} onClick={() => nav('/m/c/units')} right={<ChevronRight className="h-5 w-5 text-slate-400" />} />
      <h2 className="mt-2 font-semibold">Quick actions</h2>
      <div className="grid grid-cols-2 gap-2">
        <Button size="lg" variant="soft" className="h-20 flex-col" onClick={() => nav('/m/c/readings')}><Droplets />Capture reading</Button>
        <Button size="lg" variant="soft" className="h-20 flex-col" onClick={() => nav('/m/c/register')}><UserPlus />Register tenant</Button>
        <Button size="lg" variant="soft" className="h-20 flex-col" onClick={() => nav('/m/c/announce')}><Megaphone />Post announcement</Button>
        <Button size="lg" variant="soft" className="h-20 flex-col" onClick={() => nav('/m/c/issues')}><Wrench />Issues</Button>
      </div>
    </MobileScreen>
  );
}

const READ_CHIP: Record<ReadingRowStatus, string> = { 'Not done': 'grey', 'Pending tenant': 'blue', Accepted: 'green', Disputed: 'red', 'Re-read requested': 'amber' };

export function CaretakerReadings() {
  const d = useD(); const nav = useNavigate(); const tabs = useCaretakerTabs();
  const round = currentRound(d);
  const queued = new Set(d.outbox.filter((o) => o.kind === 'reading').map((o) => o.payload.unitId));
  const rows = d.units.filter((u) => u.propertyId === 'prop-rock').map((u) => ({ u, st: readingRowStatus(readingFor(d, u.id, round)), occupied: !!tenancyForUnit(d, u.id) }));
  const done = rows.filter((r) => r.st !== 'Not done').length;
  return (
    <MobileScreen title="Readings" subtitle={`${monthLabel(round)} round · ${done} of ${rows.length} done`} tabs={tabs}>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuenow={done} aria-valuemax={rows.length} aria-label="Round progress"><div className="h-full bg-brand" style={{ width: `${(done / rows.length) * 100}%` }} /></div>
      <ul className="flex flex-col gap-2">
        {rows.map(({ u, st, occupied }) => (
          <li key={u.id}>
            <button onClick={() => nav(`/m/c/readings/${u.id}`)} className="flex min-h-[56px] w-full items-center justify-between gap-2 rounded-xl bg-white px-4 py-2 shadow-sm ring-1 ring-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
              <span className="text-left"><span className="block font-semibold">{u.code}</span><span className="text-xs text-slate-600">{occupied ? userById(d, tenancyForUnit(d, u.id)!.tenantId)?.name : 'Vacant'}</span></span>
              <span className="flex items-center gap-2">{queued.has(u.id) && <Badge variant="amber"><CloudOff />Waiting to sync</Badge>}<Badge variant={READ_CHIP[st] as any}>{st}</Badge></span>
            </button>
          </li>
        ))}
      </ul>
    </MobileScreen>
  );
}

export function CaptureReading() {
  const { unitId } = useParams(); const d = useD(); const nav = useNavigate();
  const unit = d.units.find((u) => u.id === unitId)!;
  const round = currentRound(d);
  const existing = readingFor(d, unit.id, round);
  const prev = existing ? existing.previous : lastReadingValue(d, unit.id, round);
  const [value, setValue] = React.useState('');
  const [replaced, setReplaced] = React.useState(false);
  const [photo, setPhoto] = React.useState<string | undefined>();
  const v = Number(value);
  const m3 = replaced ? v : v - prev;
  const avg = avgConsumption(d, unit.id);
  const low = value !== '' && v < prev && !replaced;
  const high = value !== '' && !low && m3 > avg * 3;
  const key = (k: string) => setValue((s) => (k === 'del' ? s.slice(0, -1) : k === '.' ? (s.includes('.') ? s : s + '.') : (s + k).slice(0, 8)));
  const save = () => {
    const r = d.captureReading({ unitId: unit.id, current: Math.round(v * 10) / 10, photo, meterReplaced: replaced });
    if (r.ok) { toast.success(r.message ?? 'Reading saved', { description: r.message ? undefined : 'Tenant asked to confirm within 3 days.' }); nav('/m/c/readings'); } else toast.error(r.error);
  };
  if (existing?.status === 'accepted') return (
    <MobileScreen title={`Reading · ${unit.code}`} back="/m/c/readings">
      <Card className="px-4 py-2"><Stat label="Previous">{existing.previous}</Stat><Stat label="Current">{existing.current}</Stat><Stat label="Status">Accepted {existing.acceptedAt ? fmtDate(existing.acceptedAt) : ''}</Stat></Card>
      <MeterPhoto value={existing.current} src={existing.photo} className="w-full" />
      <p className="text-sm text-slate-600">This reading is accepted for the {monthLabel(round)} bill. Ask the landlord if it needs a correction.</p>
    </MobileScreen>
  );
  return (
    <MobileScreen title={`Capture reading · ${unit.code}`} subtitle={`${monthLabel(round)} round`} back="/m/c/readings">
      {existing && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{existing.status === 'reread' ? 'Landlord asked for a re-read.' : `A reading of ${existing.current} is ${existing.status}.`} Saving replaces it.</p>}
      <Card className="flex items-center justify-between p-4"><span className="text-slate-600">Previous reading</span><span className="text-2xl font-bold tabular-nums">{prev.toFixed(1)}</span></Card>
      <div className={cn('rounded-xl border-2 bg-white p-4 text-right text-4xl font-bold tabular-nums', low ? 'border-red-500' : high ? 'border-amber-500' : 'border-brand')} aria-live="polite" aria-label="New reading">{value || <span className="text-slate-300">0.0</span>}</div>
      {value && !low && <p className="text-center text-sm text-slate-700">{m3.toFixed(1)} m³ · {fmtKES(Math.round(m3 * 15000))}</p>}
      {low && <p role="alert" className="flex gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-800"><AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />Lower than the previous reading. Tick "Meter replaced" if the meter was changed.</p>}
      {high && <p role="note" className="flex gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900"><AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />{m3.toFixed(1)} m³ is more than 3× this unit's average ({avg.toFixed(1)} m³). Check for a leak or a misread.</p>}
      <div className="grid grid-cols-3 gap-2">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'del'].map((k) => <Button key={k} variant="outline" className="h-14 text-xl" aria-label={k === 'del' ? 'Delete' : k} onClick={() => key(k)}>{k === 'del' ? '⌫' : k}</Button>)}
      </div>
      <Checkbox id="mr" checked={replaced} onChange={setReplaced} label="Meter replaced (new meter started from zero)" />
      <label className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-white font-medium text-brand focus-within:ring-2 focus-within:ring-brand">
        <Camera className="h-5 w-5" aria-hidden />{photo ? 'Retake photo' : 'Take photo'}
        <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setPhoto(await shrinkImage(f)); }} />
      </label>
      {photo && <img src={photo} alt="Meter" className="h-32 w-full rounded-xl object-cover" />}
      <Button size="xl" disabled={!value || low || Number.isNaN(v)} onClick={save}>{d.online ? 'Save' : 'Save offline'}</Button>
    </MobileScreen>
  );
}

export function CaretakerUnits() {
  const d = useD(); const tabs = useCaretakerTabs(); const nav = useNavigate();
  const [sel, setSel] = React.useState<string | null>(null);
  const units = d.units.filter((u) => u.propertyId === 'prop-rock').map((u) => ({ id: u.id, code: u.code, status: unitStatus(d, u.id) }));
  const unit = sel ? d.units.find((u) => u.id === sel)! : null;
  const ten = unit ? tenancyForUnit(d, unit.id, ['active', 'reserved', 'pending']) : undefined;
  const tenant = ten ? userById(d, ten.tenantId) : undefined;
  const pays = ten ? d.payments.filter((p) => p.tenancyId === ten.id).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)).slice(0, 4) : [];
  return (
    <MobileScreen title="Units" subtitle="31 units · ROCK Apartments" tabs={tabs} actions={<Button size="sm" variant="outline" onClick={() => nav('/m/c/register')}><UserPlus />Register</Button>}>
      <UnitGrid units={units} onSelect={setSel} compact />
      <Sheet open={!!unit} onOpenChange={(v) => !v && setSel(null)} side="bottom" title={unit ? `${unit.code} · ${unit.type}` : ''}>
        {unit && (
          <div className="flex flex-col gap-3">
            <StatusChip status={unitStatus(d, unit.id)} />
            {tenant ? (
              <>
                <Card className="px-4 py-2">
                  <Stat label="Tenant">{tenant.name}</Stat>
                  <Stat label="Phone">{fmtPhone(tenant.phone)}</Stat>
                  <Stat label="ID number">{maskId(tenant.idNumber)}</Stat>
                  <Stat label="Tenancy">{ten!.status === 'pending' ? 'Pending landlord approval' : ten!.status === 'reserved' ? `Reserved, moves in ${fmtDate(ten!.moveIn)}` : `Since ${fmtDate(ten!.moveIn)}`}</Stat>
                </Card>
                <Button size="lg" variant="outline" onClick={() => { window.location.href = telHref(tenant.phone); }}><Phone />Call {tenant.name.split(' ')[0]}</Button>
                <div className="flex items-center justify-between"><p className="font-semibold">Recent payments</p><CaretakerLock /></div>
                <ul className="flex flex-col gap-1 text-sm">{pays.map((p) => <li key={p.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2"><span>{fmtDate(p.paidAt)} · <span className="font-mono text-xs">{p.code}</span></span><PaymentStatusBadge p={p} /></li>)}</ul>
              </>
            ) : <EmptyState title="Vacant" body="Register a new tenant for this unit." action={<Button onClick={() => nav(`/m/c/register?unit=${unit.id}`)}>Register tenant</Button>} />}
          </div>
        )}
      </Sheet>
    </MobileScreen>
  );
}

export function RegisterTenantForm({ onDone, presetUnit }: { onDone?: () => void; presetUnit?: string }) {
  const d = useD();
  const vacant = d.units.filter((u) => u.propertyId === 'prop-rock' && !d.tenancies.some((t) => t.unitId === u.id && ['active', 'pending', 'reserved'].includes(t.status)));
  const [f, setF] = React.useState({ name: '', phone: '', idNumber: '', unitId: presetUnit && vacant.some((v) => v.id === presetUnit) ? presetUnit : vacant[0]?.id ?? '', moveIn: '2026-12-18', deposit: '' });
  const [done, setDone] = React.useState<string | null>(null);
  const [confirm, setConfirm] = React.useState(false);
  const unit = vacant.find((u) => u.id === f.unitId);
  const rent = unit ? currentRent(unit, f.moveIn) : 0;
  const deposit = f.deposit ? kes(Number(f.deposit)) : rent;
  const pr = unit && /^\d{4}-\d{2}-\d{2}$/.test(f.moveIn) ? prorate(rent, f.moveIn) : 0;
  const [y, m] = f.moveIn.split('-').map(Number);
  const dim = y ? new Date(Date.UTC(y, m, 0)).getUTCDate() : 30;
  if (done) return (
    <div className="flex flex-col items-center gap-3 py-6 text-center">
      <StatusChip status="pending" label="Pending landlord approval" className="text-sm" />
      <p className="text-lg font-semibold">{done} registered</p>
      <p className="text-slate-600">Mary has been notified. The tenancy starts once she approves it.</p>
      <Button onClick={() => { setDone(null); setF({ ...f, name: '', phone: '', idNumber: '' }); onDone?.(); }}>Done</Button>
    </div>
  );
  if (!vacant.length) return <EmptyState title="No vacant units" body="All units are occupied or pending." />;
  const submit = () => { const r = d.registerTenant({ name: f.name, phone: f.phone, idNumber: f.idNumber, unitId: f.unitId, moveIn: f.moveIn, deposit }); setConfirm(false); if (r.ok) { setDone(f.name); toast.success('Registered · Pending landlord approval'); } else toast.error(r.error); };
  return (
    <div className="flex flex-col gap-3">
      <Field label="Full name" htmlFor="rn"><Input id="rn" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="name" /></Field>
      <Field label="Phone" htmlFor="rp"><div className="flex gap-2"><span className="flex h-11 items-center rounded-lg border border-slate-300 bg-slate-50 px-3">+254</span><Input id="rp" inputMode="numeric" maxLength={9} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, '').slice(0, 9) })} placeholder="7XX XXX XXX" /></div></Field>
      <Field label="ID number" htmlFor="ri" hint="Only the landlord sees the full number."><Input id="ri" inputMode="numeric" value={f.idNumber} onChange={(e) => setF({ ...f, idNumber: e.target.value.replace(/\D/g, '').slice(0, 10) })} /></Field>
      <Field label="Unit (vacant only)" htmlFor="ru"><Select id="ru" value={f.unitId} onChange={(e) => setF({ ...f, unitId: e.target.value })}>{vacant.map((u) => <option key={u.id} value={u.id}>{u.code} · {u.type} · {fmtKES(currentRent(u))}</option>)}</Select></Field>
      <Field label="Move-in date" htmlFor="rd"><Input id="rd" type="date" value={f.moveIn} onChange={(e) => setF({ ...f, moveIn: e.target.value })} /></Field>
      <Field label="Deposit (KES)" htmlFor="rdep" hint="Defaults to one month's rent"><Input id="rdep" inputMode="numeric" value={f.deposit} placeholder={String(rent / 100)} onChange={(e) => setF({ ...f, deposit: e.target.value.replace(/\D/g, '') })} /></Field>
      {unit && <p className="rounded-lg bg-brand-50 p-3 text-sm font-medium text-brand-dark">Deposit {fmtKES(deposit)} + prorated rent {fmtKES(pr)} ({Number(f.moveIn.slice(8))}–{dim} {monthLabel(f.moveIn.slice(0, 7), true).slice(0, 3)}) = {fmtKES(deposit + pr)}</p>}
      <Button size="xl" disabled={!f.name.trim() || f.phone.length !== 9 || f.idNumber.length < 6} onClick={() => setConfirm(true)}>Register tenant</Button>
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="Register this tenant?" confirmLabel="Register" onConfirm={submit} body={`${f.name} for ${unit?.code}. The tenancy stays "Pending landlord approval" until Mary approves it.`} />
    </div>
  );
}
export function CaretakerRegister() {
  const [params] = useSearchParams();
  return <MobileScreen title="Register tenant" back="/m/c/today"><RegisterTenantForm presetUnit={params.get('unit') ?? undefined} /></MobileScreen>;
}

export function AnnouncementForm({ onDone }: { onDone?: () => void }) {
  const d = useD();
  const [f, setF] = React.useState({ title: '', body: '', audience: 'All tenants', urgent: false });
  const [confirm, setConfirm] = React.useState(false);
  const count = d.tenancies.filter((t) => t.status === 'active').length;
  const submit = () => { const r = d.postAnnouncement({ ...f, smsCount: count }); setConfirm(false); if (r.ok) { toast.success('Announcement posted', { description: f.urgent ? `${count} SMS sent` : 'Tenants notified in the app' }); setF({ title: '', body: '', audience: 'All tenants', urgent: false }); onDone?.(); } else toast.error(r.error); };
  return (
    <div className="flex flex-col gap-3">
      <Field label="Title" htmlFor="at"><Input id="at" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
      <Field label="Message" htmlFor="ab" hint={`${f.body.length} characters`}><Textarea id="ab" value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></Field>
      <Field label="Audience" htmlFor="aa"><Select id="aa" value={f.audience} onChange={(e) => setF({ ...f, audience: e.target.value })}><option>All tenants</option><option>Floor: Ground</option><option>Floor: 1</option><option>Floor: 2</option><option>Floor: 3</option><option>Floor: 4</option><option>Units: B1–B5</option></Select></Field>
      <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3">
        <div><p className="font-medium">Urgent (also send SMS)</p><p className="text-sm text-slate-600">{count} SMS ≈ {fmtKES(count * 100)}</p></div>
        <Switch id="au" label="Urgent (also send SMS)" checked={f.urgent} onChange={(v) => setF({ ...f, urgent: v })} />
      </div>
      <Button size="xl" disabled={!f.title.trim() || !f.body.trim()} onClick={() => setConfirm(true)}><Megaphone />Post announcement</Button>
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="Post this announcement?" confirmLabel="Post" onConfirm={submit} body={f.urgent ? `This also sends ${count} SMS (about ${fmtKES(count * 100)}).` : 'Tenants will see it in the app.'} />
    </div>
  );
}
export const CaretakerAnnounce = () => <MobileScreen title="Post announcement" back="/m/c/today"><AnnouncementForm /></MobileScreen>;

export function CaretakerMore() {
  const d = useD(); const nav = useNavigate(); const tabs = useCaretakerTabs();
  return (
    <MobileScreen title="More" tabs={tabs}>
      <ListButton icon={UserPlus} label="Register tenant" onClick={() => nav('/m/c/register')} />
      <ListButton icon={Megaphone} label="Post announcement" onClick={() => nav('/m/c/announce')} />
      <ListButton icon={Megaphone} label="Announcements" onClick={() => nav('/m/c/announcements')} />
      <ListButton icon={ClipboardList} label="Needs attention" sub={`${d.conflicts.length} item${d.conflicts.length === 1 ? '' : 's'}`} onClick={() => nav('/m/c/attention')} />
      <ListButton icon={Bell} label="Notifications" onClick={() => nav('/m/c/notifications')} />
      <ListButton icon={LogOut} label="Log out" danger onClick={() => { d.logoutMobile(); nav('/m/login?role=caretaker'); }} />
    </MobileScreen>
  );
}
export function CaretakerAttention() {
  const d = useD();
  return (
    <MobileScreen title="Needs attention" back="/m/c/today">
      {d.outbox.length > 0 && <Card className="p-4"><p className="mb-2 font-semibold">Waiting to sync ({d.outbox.length})</p><ul className="flex flex-col gap-1 text-sm">{d.outbox.map((o) => <li key={o.id} className="flex items-center gap-2"><CloudOff className="h-4 w-4 text-amber-600" aria-hidden />{o.label}</li>)}</ul></Card>}
      {d.conflicts.length === 0 && d.outbox.length === 0 && <EmptyState icon={CheckCircle2} title="All clear" body="Nothing needs your attention. Items that could not sync cleanly will appear here." />}
      {d.conflicts.map((c) => <Card key={c.id} className="flex gap-3 border-amber-300 bg-amber-50 p-4"><AlertTriangle className="h-5 w-5 shrink-0 text-amber-700" aria-hidden /><div><p className="text-sm font-medium text-amber-900">{c.text}</p><p className="text-xs text-amber-800">{fmtDateTime(c.at)}</p></div></Card>)}
    </MobileScreen>
  );
}
export const CaretakerIssues = () => <IssuesList tabs={useCaretakerTabs()} scope="all" basePath="/m/c/issues" />;
export const CaretakerIssueDetail = () => <IssueDetail back="/m/c/issues" />;
export const CaretakerNotifications = () => <NotificationsScreen back="/m/c/more" />;
export const CaretakerAnnouncements = () => <TenantAnnouncements back="/m/c/more" />;
