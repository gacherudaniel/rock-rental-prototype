import * as React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, BarChart3, CheckSquare, ChevronRight, ClipboardCheck, Grid3x3, Home, LogOut, Megaphone, MoreHorizontal, ScrollText, Settings, ShieldCheck, Tags, Wallet, Wrench, Bell, Clock, TrendingUp, Percent, Banknote } from 'lucide-react';
import { useD } from '@/components/hooks';
import { MobileScreen, ListButton, type TabDef } from './shell';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/input';
import { EmptyState, KpiCard, MoneyText, Stat, UnitGrid } from '@/components/domain-ui';
import { FlagChips, RecordPaymentForm, VerifyDetail } from '@/components/finance';
import { ApprovalsPanel, UnitDetailPanel } from '@/components/landlord-shared';
import { fmtDate, fmtDateTime, fmtKES, addMonths, monthKey, monthLabel } from '@/domain/format';
import { arrearsList, currentRent, openIssues, propertyKpis, unitById, unitStatus, userById, userName, verifyQueue } from '@/mock/selectors';
import { IssuesList, IssueDetail, NotificationsScreen } from './common';
import { TenantAnnouncements } from './tenant';
import { AnnouncementForm } from './caretaker';

export function useLandlordTabs(): TabDef[] {
  const d = useD();
  return [
    { to: '/m/l/home', label: 'Home', icon: Home },
    { to: '/m/l/verify', label: 'Verify', icon: CheckSquare, badge: verifyQueue(d).length },
    { to: '/m/l/units', label: 'Units', icon: Grid3x3 },
    { to: '/m/l/issues', label: 'Issues', icon: Wrench, badge: openIssues(d).filter((i) => i.escalatedAt).length },
    { to: '/m/l/more', label: 'More', icon: MoreHorizontal },
  ];
}

export function LandlordHome() {
  const d = useD(); const nav = useNavigate(); const tabs = useLandlordTabs();
  const cur = monthKey(d.now);
  const [month, setMonth] = React.useState(cur);
  const months = [0, -1, -2, -3, -4, -5, -6].map((n) => addMonths(cur, n)).filter((m) => d.invoices.some((i) => i.month === m));
  const k = propertyKpis(d, month);
  const units = d.units.filter((u) => u.propertyId === 'prop-rock').map((u) => ({ id: u.id, code: u.code, status: unitStatus(d, u.id, month) }));
  const q = verifyQueue(d); const iss = openIssues(d); const arr = arrearsList(d, cur);
  return (
    <MobileScreen title="ROCK Apartments" subtitle="Mary Wanjiku · Landlord" tabs={tabs}>
      <Select aria-label="Month" value={month} onChange={(e) => setMonth(e.target.value)}>{months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}</Select>
      <div className="grid grid-cols-2 gap-2">
        <KpiCard label="Expected" value={fmtKES(k.expected)} icon={Banknote} />
        <KpiCard label="Collected" value={fmtKES(k.collected)} icon={TrendingUp} tone="green" />
        <KpiCard label="Outstanding" value={fmtKES(k.outstanding)} icon={AlertTriangle} tone="red" />
        <KpiCard label="Collection rate" value={`${k.rate}%`} icon={Percent} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button onClick={() => nav('/m/l/verify')} className="rounded-xl bg-blue-50 p-4 text-left ring-1 ring-blue-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"><Clock className="mb-1 h-5 w-5 text-blue-700" aria-hidden /><p className="text-2xl font-bold text-blue-800">{q.length}</p><p className="text-sm text-blue-900">payments to verify</p></button>
        <button onClick={() => nav('/m/l/issues')} className="rounded-xl bg-white p-4 text-left ring-1 ring-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"><Wrench className="mb-1 h-5 w-5 text-brand" aria-hidden /><p className="text-2xl font-bold">{iss.length}</p><p className="text-sm text-slate-700">open issues ({iss.filter((i) => i.escalatedAt).length} escalated)</p></button>
      </div>
      {arr.length > 0 && (
        <Card className="border-red-200 bg-red-50 p-4">
          <p className="font-semibold text-red-900">Arrears more than 1 month: {arr.length} tenant{arr.length === 1 ? '' : 's'} ({arr.map((a) => a.unit.code).join(', ')})</p>
          <p className="text-sm text-red-800">Total {fmtKES(arr.reduce((a, x) => a + x.arrears, 0))} from earlier months</p>
        </Card>
      )}
      <Card className="p-3"><p className="mb-2 font-semibold">Units · {monthLabel(month)}</p><UnitGrid units={units} compact onSelect={(id) => nav(`/m/l/units/${id}`)} /></Card>
    </MobileScreen>
  );
}

export function LandlordVerify() {
  const d = useD(); const nav = useNavigate(); const tabs = useLandlordTabs();
  const q = verifyQueue(d);
  return (
    <MobileScreen title="Verify payments" subtitle="Oldest first · check each against the Family Bank statement" tabs={tabs}>
      {q.length === 0 && <EmptyState icon={ClipboardCheck} title="All payments verified" body="New payments from tenants appear here. You can also record a payment from a statement line." action={<Button onClick={() => nav('/m/l/record')}>Record payment</Button>} />}
      {q.map((p) => { const u = userById(d, d.tenancies.find((t) => t.id === p.tenancyId)!.tenantId)!; return (
        <button key={p.id} onClick={() => nav(`/m/l/verify/${p.id}`)} className="flex flex-col gap-2 rounded-xl bg-white p-4 text-left shadow-sm ring-1 ring-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
          <span className="flex items-center justify-between gap-2"><span className="font-semibold">{u.name} · {unitById(d, p.unitId)!.code}</span><MoneyText cents={p.amount} className="text-lg font-bold" /></span>
          <span className="text-sm text-slate-600"><span className="font-mono">{p.code}</span> · paid {fmtDateTime(p.paidAt)}</span>
          <span className="text-xs text-slate-500">Submitted {fmtDateTime(p.submittedAt)}</span>
          <FlagChips p={p} />
        </button>
      ); })}
      {q.length > 0 && <Button variant="outline" onClick={() => nav('/m/l/record')}>Record a payment instead</Button>}
    </MobileScreen>
  );
}
export function LandlordVerifyDetail() {
  const { id } = useParams(); const d = useD(); const nav = useNavigate();
  const p = d.payments.find((x) => x.id === id);
  const next = () => { const q = verifyQueue(d).filter((x) => x.id !== id); nav(q.length ? `/m/l/verify/${q[0].id}` : '/m/l/verify', { replace: true }); };
  if (!p || p.status !== 'submitted') return <MobileScreen title="Payment" back="/m/l/verify"><EmptyState title="Already handled" body="This payment is no longer waiting." action={<Button onClick={() => nav('/m/l/verify')}>Back to queue</Button>} /></MobileScreen>;
  return <MobileScreen title="Check payment" back="/m/l/verify"><VerifyDetail p={p} compact onDone={next} /></MobileScreen>;
}

export function LandlordUnits() {
  const d = useD(); const nav = useNavigate(); const tabs = useLandlordTabs();
  const units = d.units.filter((u) => u.propertyId === 'prop-rock').map((u) => ({ id: u.id, code: u.code, status: unitStatus(d, u.id) }));
  return <MobileScreen title="Units" subtitle={`${units.length} units · ${monthLabel(monthKey(d.now))}`} tabs={tabs}><UnitGrid units={units} compact onSelect={(id) => nav(`/m/l/units/${id}`)} /></MobileScreen>;
}
export function LandlordUnitDetail() {
  const { unitId } = useParams(); const d = useD();
  const u = d.units.find((x) => x.id === unitId);
  return <MobileScreen title={u ? `Unit ${u.code}` : 'Unit'} back="/m/l/units">{u && <UnitDetailPanel unitId={u.id} />}</MobileScreen>;
}

export function LandlordMore() {
  const d = useD(); const nav = useNavigate(); const tabs = useLandlordTabs();
  const approvals = d.tenancies.filter((t) => t.status === 'pending').length + d.readings.filter((r) => r.status === 'disputed' && !r.superseded).length;
  const items: [typeof Wallet, string, string, string?][] = [
    [Wallet, 'Record payment', '/m/l/record'], [ClipboardCheck, 'Approvals', '/m/l/approvals', approvals ? `${approvals} waiting` : undefined],
    [BarChart3, 'Reports', '/m/l/reports'], [Tags, 'Rents and charges', '/m/l/rents'], [Megaphone, 'Announcements', '/m/l/announcements'],
    [Bell, 'Notifications', '/m/l/notifications'], [Settings, 'Settings', '/m/l/settings'], [ScrollText, 'Audit log', '/m/l/audit'],
  ];
  return (
    <MobileScreen title="More" tabs={tabs}>
      {items.map(([Icon, label, to, sub]) => <ListButton key={to} icon={Icon} label={label} sub={sub} onClick={() => nav(to)} right={<ChevronRight className="h-5 w-5 text-slate-400" />} />)}
      <ListButton icon={LogOut} label="Log out" danger onClick={() => { d.logoutMobile(); nav('/m/login?role=landlord'); }} />
    </MobileScreen>
  );
}
export const LandlordRecord = () => <MobileScreen title="Record payment" subtitle="From a bank statement line" back="/m/l/more"><RecordPaymentForm /></MobileScreen>;
export const LandlordApprovals = () => <MobileScreen title="Approvals" back="/m/l/more"><ApprovalsPanel /></MobileScreen>;
export function LandlordReports() {
  const d = useD(); const cur = monthKey(d.now);
  const months = [0, -1, -2, -3, -4, -5].map((n) => addMonths(cur, n));
  const arr = arrearsList(d, cur);
  return (
    <MobileScreen title="Reports" back="/m/l/more">
      <Card className="p-4"><p className="mb-2 font-semibold">Monthly collection</p>
        <table className="w-full text-sm"><thead><tr className="text-left text-xs text-slate-600"><th className="py-1">Month</th><th className="py-1 text-right">Collected</th><th className="py-1 text-right">Rate</th></tr></thead>
          <tbody>{months.map((m) => { const k = propertyKpis(d, m); return <tr key={m} className="border-t border-slate-100"><td className="py-2">{monthLabel(m, true)}</td><td className="py-2 text-right"><MoneyText cents={k.collected} /></td><td className="py-2 text-right tabular-nums">{k.rate}%</td></tr>; })}</tbody></table>
      </Card>
      <Card className="p-4"><p className="mb-2 font-semibold">Arrears more than 1 month</p>{arr.map((a) => <Stat key={a.unit.id} label={`${a.unit.code} · ${a.user.name}`}><MoneyText cents={a.arrears} /></Stat>)}{arr.length === 0 && <p className="text-sm text-slate-600">None.</p>}</Card>
      <p className="text-sm text-slate-600">Full reports with PDF and Excel downloads are in the web app.</p>
    </MobileScreen>
  );
}
export function LandlordRents() {
  const d = useD();
  return (
    <MobileScreen title="Rents and charges" back="/m/l/more">
      <Card className="p-4"><p className="mb-2 font-semibold">Charges</p>{d.chargeTypes.map((c) => <Stat key={c.id} label={c.name}>{fmtKES(c.rate)} per {c.per}</Stat>)}</Card>
      <Card className="p-4"><p className="mb-2 font-semibold">Rents</p>{d.units.filter((u) => u.propertyId === 'prop-rock').map((u) => <Stat key={u.id} label={`${u.code} · ${u.type}`}><MoneyText cents={currentRent(u)} /></Stat>)}</Card>
      <p className="text-sm text-slate-600">Change rents in bulk from the web app. Past invoices are never changed.</p>
    </MobileScreen>
  );
}
export function LandlordSettings() {
  const d = useD(); const s = d.settings;
  return (
    <MobileScreen title="Settings" back="/m/l/more">
      <Card className="px-4 py-2">
        <Stat label="Paybill">{d.properties[0].paybill} · {d.properties[0].bank}</Stat><Stat label="Rent due day">{s.dueDay}</Stat><Stat label="Grace until day">{s.graceDay}</Stat>
        <Stat label="Late penalty">{s.latePenalty ? 'On' : 'Off'}</Stat><Stat label="Issue SLA (normal / urgent)">{s.slaNormalHours} h / {s.slaUrgentHours} h</Stat><Stat label="Reading confirmation window">{s.readingWindowDays} days</Stat>
      </Card>
      <p className="flex items-center gap-2 text-sm text-slate-600"><ShieldCheck className="h-4 w-4" aria-hidden />Edit settings in the web app.</p>
    </MobileScreen>
  );
}
export function LandlordAudit() {
  const d = useD();
  return (
    <MobileScreen title="Audit log" back="/m/l/more">
      {d.audit.slice(0, 60).map((a) => (
        <Card key={a.id} className="p-3 text-sm">
          <p className="font-semibold">{a.action} · {a.record}</p>
          {(a.before || a.after) && <p className="text-slate-700">{a.before ?? '—'} → {a.after ?? '—'}</p>}
          {a.reason && <p className="text-slate-600">Reason: {a.reason}</p>}
          <p className="text-xs text-slate-500">{fmtDateTime(a.at)} · {a.actor}</p>
        </Card>
      ))}
    </MobileScreen>
  );
}
export const LandlordAnnouncements = () => (
  <MobileScreen title="Announcements" back="/m/l/more"><AnnouncementForm /><h2 className="mt-4 font-semibold">Posted</h2><AnnList /></MobileScreen>
);
function AnnList() { const d = useD(); return <>{d.announcements.map((a) => <Card key={a.id} className="p-3"><p className="font-semibold">{a.title}</p><p className="text-sm text-slate-700">{a.body}</p><p className="text-xs text-slate-500">{fmtDate(a.at)} · {userName(d, a.by)}{a.smsCount ? ` · ${a.smsCount} SMS` : ''}</p></Card>)}</>; }
export const LandlordIssues = () => <IssuesList tabs={useLandlordTabs()} scope="all" basePath="/m/l/issues" />;
export const LandlordIssueDetail = () => <IssueDetail back="/m/l/issues" />;
export const LandlordNotifications = () => <NotificationsScreen back="/m/l/more" />;
void TenantAnnouncements;
