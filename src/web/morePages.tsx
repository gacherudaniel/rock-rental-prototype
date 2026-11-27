import * as React from 'react';
import { toast } from 'sonner';
import { AlertTriangle, Download, FileText, Megaphone, ThumbsUp, UserPlus } from 'lucide-react';
import { useD, useMe } from '@/components/hooks';
import { Page } from './common';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Field, Input, Select, Switch, Textarea } from '@/components/ui/input';
import { Dialog, Sheet } from '@/components/ui/dialog';
import { Tabs } from '@/components/ui/tabs';
import { DataTable, type Column } from '@/components/ui/table';
import { EmptyState, MeterPhoto, MoneyText, Stat, Timeline } from '@/components/domain-ui';
import { ConfirmDialog, PrintPreview } from '@/components/dialogs';
import { PrintableStatement } from '@/components/finance';
import { LogoMark } from '@/components/brand';
import { addMonths, durationText, fmtDate, fmtDateTime, fmtKES, fmtPhone, monthKey, monthLabel, relativeAge } from '@/domain/format';
import { balance, settle as require_settle } from '@/domain/ledger';
import { statementRows as statementFor, arrearsList, currentRound, issueLocation, issueSlaDue, ledgerFor, propertyKpis, readingFor, readingRowStatus, tenancyForUnit, unitById, userById, userName } from '@/mock/selectors';
import { exportXlsx, wholeKes } from '@/lib/excel';
import type { Issue, Role } from '@/domain/types';
import type { IssueAction } from '@/mock/store';
import { CATEGORY_ICONS, IssueStatusChip } from '@/mobile/common';
import { AnnouncementForm, RegisterTenantForm } from '@/mobile/caretaker';
import { cn } from '@/lib/utils';
import { consumption } from '@/mock/ops';
import { t } from '@/strings';

const COLUMNS: { key: string; label: string; statuses: Issue['status'][] }[] = [
  { key: 'open', label: 'Open', statuses: ['open', 'reopened', 'acknowledged'] },
  { key: 'progress', label: 'In progress', statuses: ['in_progress'] },
  { key: 'waiting', label: 'Waiting', statuses: ['waiting'] },
  { key: 'resolved', label: 'Resolved', statuses: ['resolved'] },
  { key: 'closed', label: 'Closed', statuses: ['closed'] },
];

function IssuePanel({ i }: { i: Issue }) {
  const d = useD(); const me = useMe();
  const [dlg, setDlg] = React.useState<null | { action: IssueAction; title: string; required: boolean }>(null);
  const [note, setNote] = React.useState('');
  const run = (a: IssueAction, n?: string) => { const r = d.issueAction(i.id, a, n); r.ok ? toast.success(r.message ?? 'Updated') : toast.error(r.error); setDlg(null); setNote(''); };
  const open = !['resolved', 'closed'].includes(i.status);
  const left = new Date(issueSlaDue(d, i)).getTime() - new Date(d.now).getTime();
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-1"><IssueStatusChip i={i} /><Badge>{i.category}</Badge>{i.priority === 'Urgent' && <Badge variant="red"><AlertTriangle />Urgent</Badge>}{i.escalatedAt && open && <Badge variant="red">Escalated</Badge>}</div>
      <p className="text-lg font-semibold">{i.title}</p><p className="text-slate-700">{i.description}</p>
      {i.photos.length > 0 && <div className="flex gap-2">{i.photos.map((p, k) => <img key={k} src={p} alt={`Photo ${k + 1}`} className="h-24 w-24 rounded-lg object-cover" />)}</div>}
      <p className="text-sm text-slate-600">{issueLocation(d, i)} · reported {fmtDateTime(i.createdAt)} by {userName(d, i.createdBy)}{i.plusOnes.length ? ` · +${i.plusOnes.length}` : ''}</p>
      {open && <p className={cn('text-sm font-medium', left <= 0 ? 'text-red-700' : '')}>{left <= 0 ? `SLA passed ${durationText(-left)} ago` : `SLA ${durationText(left)} left`}</p>}
      {me.role === 'caretaker' && open && (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => run('acknowledge')}>Acknowledge</Button><Button variant="outline" onClick={() => run('in_progress')}>In progress</Button>
          <Button variant="outline" onClick={() => run('waiting')}>Waiting for parts</Button><Button variant="outline" onClick={() => setDlg({ action: 'note', title: 'Add note', required: true })}>Add note</Button>
          <Button variant="outline" disabled={!!i.escalatedAt} onClick={() => run('escalate')}>Escalate to landlord</Button><Button onClick={() => setDlg({ action: 'resolve', title: 'Mark resolved', required: true })}>Mark resolved</Button>
        </div>
      )}
      {me.role === 'landlord' && i.status !== 'closed' && <div className="flex gap-2"><Button variant="outline" onClick={() => setDlg({ action: 'note', title: 'Add note', required: true })}>Add note</Button><Button onClick={() => setDlg({ action: 'close', title: 'Close issue', required: false })}>Close issue</Button></div>}
      <Timeline events={i.events} nameOf={(x) => userName(d, x)} />
      <ConfirmDialog open={!!dlg} onOpenChange={(v) => !v && setDlg(null)} title={dlg?.title ?? ''} confirmLabel="Save" disabled={!!dlg?.required && !note.trim()} onConfirm={() => dlg && run(dlg.action, note || undefined)}>
        <Field label={dlg?.required ? 'Note (required)' : 'Note (optional)'} htmlFor="wn"><Textarea id="wn" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      </ConfirmDialog>
    </div>
  );
}

export function IssuesBoard() {
  const d = useD();
  const [sel, setSel] = React.useState<string | null>(null);
  const issue = d.issues.find((i) => i.id === sel);
  return (
    <Page title="Issues board" subtitle={`SLA: ${d.settings.slaUrgentHours} h for urgent water or security, ${d.settings.slaNormalHours} h otherwise. Escalated cards are red.`}
      actions={<Button variant="outline" onClick={() => exportXlsx(`issues-${monthKey(d.now)}`, 'Issues', ['Code', 'Location', 'Category', 'Priority', 'Status', 'Created', 'Escalated'], d.issues.map((i) => [i.code, issueLocation(d, i), i.category, i.priority, i.status, fmtDateTime(i.createdAt), i.escalatedAt ? fmtDateTime(i.escalatedAt) : '']))}><Download />Export Excel</Button>}>
      <div className="grid gap-3 overflow-x-auto pb-2 md:grid-cols-5" style={{ minWidth: 0 }}>
        {COLUMNS.map((c) => {
          const items = d.issues.filter((i) => c.statuses.includes(i.status)).sort((a, b) => Number(!!b.escalatedAt) - Number(!!a.escalatedAt) || b.createdAt.localeCompare(a.createdAt));
          const shown = c.key === 'closed' ? items.slice(0, 8) : items;
          return (
            <section key={c.key} className="flex min-w-[220px] flex-col gap-2 rounded-xl bg-slate-100 p-2" aria-label={c.label}>
              <h2 className="flex items-center justify-between px-1 text-sm font-semibold text-slate-700">{c.label}<span className="rounded-full bg-white px-2 text-xs">{items.length}</span></h2>
              {shown.map((i) => {
                const Icon = CATEGORY_ICONS[i.category]; const open = !['resolved', 'closed'].includes(i.status);
                const left = new Date(issueSlaDue(d, i)).getTime() - new Date(d.now).getTime();
                const esc = !!i.escalatedAt && open;
                return (
                  <button key={i.id} onClick={() => setSel(i.id)} className={cn('flex flex-col gap-1.5 rounded-lg border bg-white p-3 text-left text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand', esc ? 'border-red-500 bg-red-50' : 'border-slate-200')}>
                    <span className="flex items-center gap-1.5 font-semibold"><Icon className="h-4 w-4 text-brand" aria-hidden />{issueLocation(d, i)}<span className="ml-auto font-mono text-[10px] text-slate-600">{i.code}</span></span>
                    <span className="text-slate-800">{i.title}</span>
                    <span className="flex flex-wrap gap-1">{i.priority === 'Urgent' && <Badge variant="red">Urgent</Badge>}{esc && <Badge variant="red">Escalated</Badge>}{i.plusOnes.length > 0 && <Badge><ThumbsUp />{i.plusOnes.length}</Badge>}</span>
                    <span className="text-xs text-slate-600">{relativeAge(i.createdAt, d.now)}{open ? ` · ${left <= 0 ? 'SLA passed' : `SLA ${durationText(left)}`}` : ''}</span>
                  </button>
                );
              })}
              {items.length === 0 && <p className="px-1 py-4 text-center text-xs text-slate-600">None</p>}
            </section>
          );
        })}
      </div>
      <Sheet open={!!issue} onOpenChange={(v) => !v && setSel(null)} title={issue ? `${issue.code} · ${issueLocation(d, issue)}` : ''}>{issue && <IssuePanel i={issue} />}</Sheet>
    </Page>
  );
}

export function ReportsPage() {
  const d = useD();
  const cur = monthKey(d.now);
  const [tab, setTab] = React.useState('collection');
  const [from, setFrom] = React.useState(addMonths(cur, -5));
  const [to, setTo] = React.useState(cur);
  const [tenancyId, setTenancyId] = React.useState('ten-A12');
  const [pdf, setPdf] = React.useState(false);
  const allMonths = Array.from(new Set(d.invoices.map((i) => i.month))).sort();
  const months = allMonths.filter((m) => m >= from && m <= to);
  const coll = months.map((m) => ({ m, ...propertyKpis(d, m) }));
  const sumK = coll.reduce((a, k) => ({ expected: a.expected + k.expected, collected: a.collected + k.collected, outstanding: a.outstanding + k.outstanding }), { expected: 0, collected: 0, outstanding: 0 });
  const ageing = d.tenancies.filter((tt) => tt.status === 'active').map((tt) => {
    const L = ledgerFor(d, tt.id); const unit = unitById(d, tt.unitId)!;
    const lines = require_settle(L).lines;
    const b = { current: 0, d30: 0, d60: 0, d90: 0 };
    for (const l of lines) { if (l.outstanding <= 0) continue; const inv = L.invoices.find((i) => i.id === l.charge.invoiceId); const age = inv ? monthsBetween(inv.month, cur) : 0; if (age <= 0) b.current += l.outstanding; else if (age === 1) b.d30 += l.outstanding; else if (age === 2) b.d60 += l.outstanding; else b.d90 += l.outstanding; }
    return { unit: unit.code, tenant: userName(d, tt.tenantId), ...b, total: b.current + b.d30 + b.d60 + b.d90 };
  }).filter((r) => r.total > 0).sort((a, b) => b.total - a.total);
  const pays = d.payments.filter((p) => p.status === 'verified' && p.verifiedAt && monthKey(p.verifiedAt) >= from && monthKey(p.verifiedAt) <= to).sort((a, b) => b.verifiedAt!.localeCompare(a.verifiedAt!));
  const tenancies = d.tenancies.filter((x) => x.status === 'active' || x.status === 'ended').map((x) => ({ x, code: unitById(d, x.unitId)!.code, name: userName(d, x.tenantId) })).sort((a, b) => a.code.localeCompare(b.code, 'en', { numeric: true }));
  const exportExcel = () => {
    if (tab === 'collection') exportXlsx(`monthly-collection-${from}-${to}`, 'Collection', ['Month', 'Expected (KES)', 'Collected (KES)', 'Outstanding (KES)', 'Rate %'], coll.map((k) => [monthLabel(k.m), wholeKes(k.expected), wholeKes(k.collected), wholeKes(k.outstanding), k.rate]), ['Total', wholeKes(sumK.expected), wholeKes(sumK.collected), wholeKes(sumK.outstanding), sumK.expected ? Math.round((sumK.collected / sumK.expected) * 1000) / 10 : 0]);
    if (tab === 'ageing') exportXlsx(`arrears-ageing-${cur}`, 'Ageing', ['Unit', 'Tenant', 'Current (KES)', '1 month (KES)', '2 months (KES)', '3+ months (KES)', 'Total (KES)'], ageing.map((r) => [r.unit, r.tenant, wholeKes(r.current), wholeKes(r.d30), wholeKes(r.d60), wholeKes(r.d90), wholeKes(r.total)]), ['Total', '', ...(['current', 'd30', 'd60', 'd90', 'total'] as const).map((k) => wholeKes(ageing.reduce((a, r) => a + r[k], 0)))]);
    if (tab === 'statement') { const rows = statementFor(d, tenancyId); exportXlsx(`statement-${tenancies.find((x) => x.x.id === tenancyId)?.code}`, 'Statement', ['Date', 'Description', 'Charge (KES)', 'Paid (KES)', 'Balance (KES)'], rows.map((r) => [fmtDate(r.date), r.description, wholeKes(r.charge), wholeKes(r.paid), wholeKes(r.balance)])); }
    if (tab === 'payments') exportXlsx(`payment-history-${from}-${to}`, 'Payments', ['Receipt', 'Unit', 'Tenant', 'Code', 'Amount (KES)', 'Paid', 'Verified', 'Reversed'], pays.map((p) => [p.receiptNo, unitById(d, p.unitId)!.code, userName(d, d.tenancies.find((x) => x.id === p.tenancyId)!.tenantId), p.code, wholeKes(p.amount), fmtDateTime(p.paidAt), fmtDateTime(p.verifiedAt!), p.reversed ? 'Yes' : '']), ['Total', '', '', '', wholeKes(pays.reduce((a, p) => a + p.amount, 0)), '', '', '']);
  };
  const preview = (
    <>
      {tab === 'collection' && (
        <table className="w-full text-sm"><thead><tr className="border-b text-left"><th className="py-2">Month</th><th className="py-2 text-right">Expected</th><th className="py-2 text-right">Collected</th><th className="py-2 text-right">Outstanding</th><th className="py-2 text-right">Rate</th></tr></thead>
          <tbody>{coll.map((k) => <tr key={k.m} className="border-b border-slate-100"><td className="py-2">{monthLabel(k.m)}</td><td className="py-2 text-right"><MoneyText cents={k.expected} /></td><td className="py-2 text-right"><MoneyText cents={k.collected} /></td><td className="py-2 text-right"><MoneyText cents={k.outstanding} /></td><td className="py-2 text-right tabular-nums">{k.rate}%</td></tr>)}</tbody>
          <tfoot><tr className="font-semibold"><td className="py-2">Total</td><td className="py-2 text-right"><MoneyText cents={sumK.expected} /></td><td className="py-2 text-right"><MoneyText cents={sumK.collected} /></td><td className="py-2 text-right"><MoneyText cents={sumK.outstanding} /></td><td className="py-2 text-right">{sumK.expected ? Math.round((sumK.collected / sumK.expected) * 1000) / 10 : 0}%</td></tr></tfoot></table>
      )}
      {tab === 'ageing' && (
        <table className="w-full text-sm"><thead><tr className="border-b text-left"><th className="py-2">Unit</th><th className="py-2">Tenant</th><th className="py-2 text-right">Current</th><th className="py-2 text-right">1 month</th><th className="py-2 text-right">2 months</th><th className="py-2 text-right">3+ months</th><th className="py-2 text-right">Total</th></tr></thead>
          <tbody>{ageing.map((r) => <tr key={r.unit} className="border-b border-slate-100"><td className="py-2 font-semibold">{r.unit}</td><td className="py-2">{r.tenant}</td>{(['current', 'd30', 'd60', 'd90', 'total'] as const).map((k) => <td key={k} className={cn('py-2 text-right', k === 'total' && 'font-semibold')}>{r[k] ? <MoneyText cents={r[k]} /> : '—'}</td>)}</tr>)}</tbody>
          <tfoot><tr className="font-semibold"><td className="py-2" colSpan={2}>Total</td>{(['current', 'd30', 'd60', 'd90', 'total'] as const).map((k) => <td key={k} className="py-2 text-right"><MoneyText cents={ageing.reduce((a, r) => a + r[k], 0)} /></td>)}</tr></tfoot></table>
      )}
      {tab === 'statement' && <PrintableStatement tenancyId={tenancyId} />}
      {tab === 'payments' && (
        <table className="w-full text-sm"><thead><tr className="border-b text-left"><th className="py-2">Receipt</th><th className="py-2">Unit</th><th className="py-2">Code</th><th className="py-2 text-right">Amount</th><th className="py-2">Verified</th></tr></thead>
          <tbody>{pays.slice(0, 200).map((p) => <tr key={p.id} className="border-b border-slate-100"><td className="py-1.5 font-mono text-xs">{p.receiptNo}</td><td className="py-1.5">{unitById(d, p.unitId)!.code}</td><td className="py-1.5 font-mono text-xs">{p.code}</td><td className="py-1.5 text-right"><MoneyText cents={p.amount} /></td><td className="py-1.5">{fmtDate(p.verifiedAt!)}{p.reversed && <Badge variant="red" className="ml-1">Reversed</Badge>}</td></tr>)}</tbody>
          <tfoot><tr className="font-semibold"><td className="py-2" colSpan={3}>Total ({pays.length})</td><td className="py-2 text-right"><MoneyText cents={pays.reduce((a, p) => a + p.amount, 0)} /></td><td /></tr></tfoot></table>
      )}
    </>
  );
  const titles: Record<string, string> = { collection: 'Monthly collection', ageing: 'Arrears and ageing', statement: 'Tenant statement', payments: 'Payment history' };
  return (
    <Page title="Reports" subtitle="Figures come from the same calculation as the dashboard.">
      <Tabs value={tab} onValueChange={setTab} tabs={Object.entries(titles).map(([value, label]) => ({ value, label }))} />
      <Card className="flex flex-wrap items-end gap-3 p-4">
        {(tab === 'collection' || tab === 'payments') && <>
          <Field label="From" htmlFor="rf"><Select id="rf" className="w-44" value={from} onChange={(e) => setFrom(e.target.value)}>{allMonths.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}</Select></Field>
          <Field label="To" htmlFor="rt"><Select id="rt" className="w-44" value={to} onChange={(e) => setTo(e.target.value)}>{allMonths.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}</Select></Field>
        </>}
        {tab === 'statement' && <Field label="Tenant" htmlFor="rtn"><Select id="rtn" className="w-72" value={tenancyId} onChange={(e) => setTenancyId(e.target.value)}>{tenancies.map((x) => <option key={x.x.id} value={x.x.id}>{x.code} · {x.name}{x.x.status === 'ended' ? ' (ended)' : ''}</option>)}</Select></Field>}
        {tab === 'ageing' && <p className="text-sm text-slate-600">As of {fmtDateTime(d.now)}. Buckets by invoice month.</p>}
        <div className="ml-auto flex gap-2"><Button variant="outline" onClick={() => setPdf(true)}><FileText />Download PDF</Button><Button variant="outline" onClick={exportExcel}><Download />Download Excel</Button></div>
      </Card>
      <Card className="overflow-x-auto p-4">{preview}</Card>
      <PrintPreview open={pdf} onOpenChange={setPdf} title={`${titles[tab]} PDF`}>
        <div className="mb-4 flex items-center gap-2"><LogoMark /><div><p className="font-bold">ROCK Apartments · {titles[tab]}</p><p className="text-xs text-slate-600">{tab === 'collection' || tab === 'payments' ? `${monthLabel(from)} – ${monthLabel(to)}` : fmtDate(d.now)} · printed {fmtDateTime(d.now)}</p></div></div>
        {preview}
      </PrintPreview>
    </Page>
  );
}
const monthsBetween = (a: string, b: string) => { const [y1, m1] = a.split('-').map(Number); const [y2, m2] = b.split('-').map(Number); return (y2 - y1) * 12 + (m2 - m1); };

export function AnnouncementsPage() {
  const d = useD();
  return (
    <Page title="Announcements" subtitle="Tenants see these in the app. Urgent ones are also sent by SMS.">
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>New announcement</CardTitle></CardHeader><CardContent><AnnouncementForm /></CardContent></Card>
        <div className="flex flex-col gap-3">
          {d.announcements.map((a) => (
            <Card key={a.id} className="p-4"><div className="flex flex-wrap items-center gap-2">{a.urgent ? <Badge variant="red"><AlertTriangle />Urgent</Badge> : <Megaphone className="h-4 w-4 text-brand" aria-hidden />}<p className="font-semibold">{a.title}</p></div>
              <p className="mt-1 text-sm text-slate-700">{a.body}</p><p className="mt-2 text-xs text-slate-500">{fmtDateTime(a.at)} · {userName(d, a.by)} · {a.audience}{a.smsCount ? ` · ${a.smsCount} SMS` : ''}</p></Card>
          ))}
        </div>
      </div>
    </Page>
  );
}

export function UsersPage() {
  const d = useD();
  const [open, setOpen] = React.useState(false);
  const [f, setF] = React.useState({ name: '', phone: '', role: 'caretaker' as Role });
  const rows = d.memberships.filter((m) => m.propertyId === 'prop-rock').map((m) => ({ m, u: userById(d, m.userId)! })).filter((x) => x.u);
  type R = (typeof rows)[number];
  const cols: Column<R>[] = [
    { key: 'name', header: 'Name', cell: (r) => r.u.name, sort: (r) => r.u.name },
    { key: 'phone', header: 'Phone', cell: (r) => fmtPhone(r.u.phone) },
    { key: 'role', header: 'Role', cell: (r) => <Badge variant={r.m.role === 'tenant' ? 'default' : 'brand'}>{t.roles[r.m.role]}</Badge>, sort: (r) => r.m.role },
    { key: 'unit', header: 'Unit', cell: (r) => { const tt = d.tenancies.find((x) => x.tenantId === r.u.id && x.status !== 'ended'); return tt ? unitById(d, tt.unitId)!.code : ''; } },
  ];
  return (
    <Page title="Users and roles" subtitle="Members of ROCK Apartments" actions={<Button onClick={() => setOpen(true)}><UserPlus />Invite by phone</Button>}>
      <DataTable rows={rows} columns={cols} rowKey={(r) => r.m.userId + r.m.role} filterText={(r) => `${r.u.name} ${r.m.role} ${r.u.phone}`} initialSort={{ key: 'role', dir: 'asc' }} />
      <ConfirmDialog open={open} onOpenChange={setOpen} title="Invite a member" confirmLabel="Send invite" disabled={!f.name.trim() || f.phone.length !== 9}
        onConfirm={() => { const r = d.inviteUser(f.phone, f.name, f.role); r.ok ? toast.success('Invite sent by SMS') : toast.error(r.error); setOpen(false); setF({ name: '', phone: '', role: 'caretaker' }); }}>
        <div className="flex flex-col gap-3">
          <Field label="Name" htmlFor="iv-n"><Input id="iv-n" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Phone" htmlFor="iv-p"><div className="flex gap-2"><span className="flex h-11 items-center rounded-lg border bg-slate-50 px-3">+254</span><Input id="iv-p" inputMode="numeric" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, '').slice(0, 9) })} /></div></Field>
          <Field label="Role" htmlFor="iv-r"><Select id="iv-r" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as Role })}><option value="caretaker">Caretaker</option><option value="landlord">Landlord</option><option value="tenant">Tenant</option></Select></Field>
        </div>
      </ConfirmDialog>
    </Page>
  );
}

export function AuditPage() {
  const d = useD();
  const cols: Column<(typeof d.audit)[number]>[] = [
    { key: 'at', header: 'Time', cell: (a) => <span className="whitespace-nowrap tabular-nums">{fmtDateTime(a.at)}</span>, sort: (a) => a.at },
    { key: 'who', header: 'Who', cell: (a) => a.actor, sort: (a) => a.actor },
    { key: 'action', header: 'Action', cell: (a) => a.action, sort: (a) => a.action },
    { key: 'record', header: 'Record', cell: (a) => a.record },
    { key: 'ba', header: 'Before → after', cell: (a) => (a.before || a.after) ? <span className="text-xs">{a.before ?? '—'} → {a.after ?? '—'}</span> : '' },
    { key: 'reason', header: 'Reason', cell: (a) => <span className="text-xs">{a.reason}</span> },
  ];
  return (
    <Page title="Audit log" subtitle="Every change, who made it and why. Entries cannot be edited or deleted."
      actions={<Button variant="outline" onClick={() => exportXlsx(`audit-log-${monthKey(d.now)}`, 'Audit', ['Time', 'Who', 'Action', 'Record', 'Before', 'After', 'Reason'], d.audit.map((a) => [fmtDateTime(a.at), a.actor, a.action, a.record, a.before, a.after, a.reason]))}><Download />Export Excel</Button>}>
      <DataTable rows={d.audit} columns={cols} rowKey={(a) => a.id} filterText={(a) => `${a.actor} ${a.action} ${a.record} ${a.reason ?? ''} ${a.after ?? ''}`} filterPlaceholder="Search the audit log" initialSort={{ key: 'at', dir: 'desc' }} />
    </Page>
  );
}

export function SettingsPage() {
  const d = useD(); const p = d.properties[0];
  const [s, setS] = React.useState(d.settings);
  const [reason, setReason] = React.useState('');
  const dirty = JSON.stringify(s) !== JSON.stringify(d.settings);
  const num = (k: keyof typeof s, label: string, hint?: string) => <Field label={label} htmlFor={`s-${k}`} hint={hint}><Input id={`s-${k}`} inputMode="numeric" value={String(s[k])} onChange={(e) => setS({ ...s, [k]: Number(e.target.value.replace(/\D/g, '')) || 0 })} /></Field>;
  return (
    <Page title="Settings" subtitle="ROCK Apartments">
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Payments</CardTitle></CardHeader><CardContent className="flex flex-col gap-1">
          <Stat label="Paybill">{p.paybill}</Stat><Stat label="Bank">{p.bank}</Stat><Stat label="Account name">{p.accountName}</Stat><Stat label="Account number">Tenant's unit (for example A12)</Stat>
          <p className="mt-2 text-xs text-slate-500">Paybill changes go through the platform admin because tenants must be told.</p>
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Rent and operations</CardTitle></CardHeader><CardContent className="grid gap-3 sm:grid-cols-2">
          {num('dueDay', 'Rent due day')}{num('graceDay', 'Grace until day', 'Arrears start the day after')}
          {num('slaNormalHours', 'Issue SLA, normal (hours)')}{num('slaUrgentHours', 'Issue SLA, urgent water or security (hours)')}
          {num('readingWindowDays', 'Reading confirmation window (days)')}
          <div className="flex items-center justify-between rounded-lg border border-slate-200 p-3"><span className="text-sm font-medium">Late penalty</span><Switch id="lp" label="Late penalty" checked={s.latePenalty} onChange={(v) => setS({ ...s, latePenalty: v })} /></div>
        </CardContent></Card>
      </div>
      <Card className="flex flex-wrap items-end gap-3 p-4"><div className="min-w-[280px] flex-1"><Field label="Reason for change" htmlFor="sr"><Input id="sr" value={reason} onChange={(e) => setReason(e.target.value)} /></Field></div>
        <Button disabled={!dirty || !reason.trim()} onClick={() => { const r = d.updateSettings(s, reason); r.ok ? toast.success('Settings saved') : toast.error(r.error); setReason(''); }}>Save settings</Button></Card>
    </Page>
  );
}

export function ReadingsPage() {
  const d = useD();
  const round = currentRound(d);
  const [sel, setSel] = React.useState<string | null>(null);
  const [val, setVal] = React.useState('');
  const [replaced, setReplaced] = React.useState(false);
  const rows = d.units.filter((u) => u.propertyId === 'prop-rock').map((u) => { const r = readingFor(d, u.id, round); const tt = tenancyForUnit(d, u.id); return { u, r, st: readingRowStatus(r), tenant: tt ? userName(d, tt.tenantId) : 'Vacant' }; });
  type R = (typeof rows)[number];
  const cols: Column<R>[] = [
    { key: 'u', header: 'Unit', cell: (r) => <b>{r.u.code}</b>, sort: (r) => r.u.code.charCodeAt(0) * 100 + Number(r.u.code.slice(1)) },
    { key: 't', header: 'Tenant', cell: (r) => r.tenant },
    { key: 'p', header: 'Previous', align: 'right', cell: (r) => r.r?.previous.toFixed(1) ?? '' },
    { key: 'c', header: 'New', align: 'right', cell: (r) => r.r?.current.toFixed(1) ?? '' },
    { key: 'm', header: 'm³', align: 'right', cell: (r) => r.r ? consumption(r.r).toFixed(1) : '' },
    { key: 's', header: 'Status', cell: (r) => <Badge variant={({ 'Not done': 'grey', 'Pending tenant': 'blue', Accepted: 'green', Disputed: 'red', 'Re-read requested': 'amber' } as const)[r.st]}>{r.st}</Badge>, sort: (r) => r.st },
    { key: 'a', header: 'Action', cell: (r) => r.st !== 'Accepted' ? <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); setSel(r.u.id); setVal(''); setReplaced(false); }}>Capture</Button> : null },
  ];
  const unit = sel ? unitById(d, sel)! : null;
  const prev = sel ? (readingFor(d, sel, round)?.previous ?? rows.find((r) => r.u.id === sel)?.r?.previous ?? 0) : 0;
  return (
    <Page title="Readings" subtitle={`${monthLabel(round)} round · ${rows.filter((r) => r.st !== 'Not done').length} of ${rows.length} done · use the mobile app for photos and offline capture`}>
      <DataTable rows={rows} columns={cols} rowKey={(r) => r.u.id} filterText={(r) => `${r.u.code} ${r.tenant} ${r.st}`} />
      <Dialog open={!!unit} onOpenChange={(v) => !v && setSel(null)} title={`Capture reading · ${unit?.code ?? ''}`}
        footer={<Button disabled={!val} onClick={() => { const r = d.captureReading({ unitId: sel!, current: Number(val), meterReplaced: replaced }); r.ok ? (toast.success(r.message ?? 'Saved · tenant asked to confirm'), setSel(null)) : toast.error(r.error); }}>Save</Button>}>
        <div className="flex flex-col gap-3">
          <MeterPhoto value={Number(val) || prev} className="h-32 w-full" />
          <Stat label="Previous">{prev ? prev.toFixed(1) : 'From last accepted reading'}</Stat>
          <Field label="New reading" htmlFor="nrv"><Input id="nrv" inputMode="decimal" value={val} onChange={(e) => setVal(e.target.value.replace(/[^\d.]/g, ''))} /></Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-[#0F766E]" checked={replaced} onChange={(e) => setReplaced(e.target.checked)} />Meter replaced</label>
        </div>
      </Dialog>
    </Page>
  );
}

export const RegisterPage = () => (
  <Page title="Register tenant" subtitle="The tenancy stays Pending landlord approval until Mary approves it."><Card className="max-w-xl p-5"><RegisterTenantForm /></Card></Page>
);
void EmptyState; void balance; void arrearsList; void fmtKES;
