import * as React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { AlertTriangle, Bell, Camera, Droplets, Flame, Hammer, HelpCircle, ShieldAlert, ThumbsUp, Trash2, Wrench, Zap, type LucideIcon } from 'lucide-react';
import { useD, useMe } from '@/components/hooks';
import { MobileScreen, type TabDef } from './shell';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Field, Textarea } from '@/components/ui/input';
import { Tabs } from '@/components/ui/tabs';
import { EmptyState, Timeline } from '@/components/domain-ui';
import { ConfirmDialog } from '@/components/dialogs';
import { durationText, fmtDateTime, relativeAge } from '@/domain/format';
import type { Issue, IssueCategory } from '@/domain/types';
import { issueLocation, issueSlaDue, sortIssuesEscalatedFirst, tenancyForUser, userName } from '@/mock/selectors';
import type { IssueAction } from '@/mock/store';
import { shrinkImage } from '@/lib/utils';
import { cn } from '@/lib/utils';
import { t } from '@/strings';

export function NotificationsScreen({ back }: { back: string }) {
  const d = useD(); const me = useMe(); const nav = useNavigate();
  const list = d.notifications.filter((n) => n.userId === me.userId);
  React.useEffect(() => { const tm = setTimeout(() => d.markNotificationsRead(me.userId), 1500); return () => clearTimeout(tm); }, [me.userId]); // eslint-disable-line
  return (
    <MobileScreen title="Notifications" back={back}>
      {list.length === 0 && <EmptyState icon={Bell} title="No notifications" body="We'll let you know about payments, readings and issues here." />}
      {list.map((n) => (
        <button key={n.id} onClick={() => n.link && nav(n.link)} className={cn('flex flex-col gap-1 rounded-xl bg-white p-4 text-left shadow-sm ring-1 ring-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand', !n.read && 'ring-2 ring-brand/40')}>
          <span className="flex items-center justify-between gap-2"><span className="font-semibold text-slate-900">{n.title}</span>{!n.read && <Badge variant="brand">New</Badge>}</span>
          <span className="text-sm text-slate-700">{n.body}</span>
          <span className="text-xs text-slate-500">{fmtDateTime(n.at)}</span>
        </button>
      ))}
    </MobileScreen>
  );
}

export const CATEGORY_ICONS: Record<IssueCategory, LucideIcon> = { Water: Droplets, Electricity: Zap, Plumbing: Wrench, Security: ShieldAlert, Garbage: Trash2, Repairs: Hammer, Other: HelpCircle };
const STATUS_LABEL: Record<Issue['status'], string> = { open: 'Open', acknowledged: 'Acknowledged', in_progress: 'In progress', waiting: 'Waiting for parts', resolved: 'Resolved', closed: 'Closed', reopened: 'Reopened' };
export function IssueStatusChip({ i }: { i: Issue }) {
  const v = i.status === 'closed' ? 'grey' : i.status === 'resolved' ? 'green' : i.status === 'reopened' ? 'red' : i.status === 'waiting' ? 'amber' : 'brand';
  return <Badge variant={v as any}>{STATUS_LABEL[i.status]}</Badge>;
}
export { STATUS_LABEL as ISSUE_STATUS_LABEL };

export function IssueCard({ i, onClick }: { i: Issue; onClick: () => void }) {
  const d = useD();
  const Icon = CATEGORY_ICONS[i.category];
  return (
    <button onClick={onClick} className={cn('flex gap-3 rounded-xl bg-white p-4 text-left shadow-sm ring-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand', i.escalatedAt && !['resolved', 'closed'].includes(i.status) ? 'ring-2 ring-red-500' : 'ring-slate-200')}>
      <Icon className="mt-0.5 h-6 w-6 shrink-0 text-brand" aria-hidden />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="font-semibold text-slate-900">{i.title}</span>
        <span className="text-sm text-slate-600">{issueLocation(d, i)} · {i.category} · {relativeAge(i.createdAt, d.now)}</span>
        <span className="flex flex-wrap gap-1">
          <IssueStatusChip i={i} />
          {i.priority === 'Urgent' && <Badge variant="red"><AlertTriangle />Urgent</Badge>}
          {i.escalatedAt && !['resolved', 'closed'].includes(i.status) && <Badge variant="red">Escalated</Badge>}
          {i.plusOnes.length > 0 && <Badge><ThumbsUp />{i.plusOnes.length}</Badge>}
        </span>
      </span>
    </button>
  );
}

export function IssuesList({ tabs, scope, basePath, newPath }: { tabs: TabDef[]; scope: 'tenant' | 'all'; basePath: string; newPath?: string }) {
  const d = useD(); const me = useMe(); const nav = useNavigate();
  const [tab, setTab] = React.useState('open');
  const myUnit = scope === 'tenant' ? tenancyForUser(d, me.userId)?.unitId : undefined;
  let list = d.issues.filter((i) => scope === 'all' || i.createdBy === me.userId || i.unitId === myUnit || (i.unitId === null && i.status !== 'closed'));
  list = tab === 'open' ? sortIssuesEscalatedFirst(list.filter((i) => i.status !== 'closed')) : list.filter((i) => i.status === 'closed').sort((a, b) => (b.closedAt ?? '').localeCompare(a.closedAt ?? ''));
  return (
    <MobileScreen title="Issues" tabs={tabs} actions={newPath ? <Button size="sm" onClick={() => nav(newPath)}>Report</Button> : undefined}>
      <Tabs value={tab} onValueChange={setTab} tabs={[{ value: 'open', label: 'Open' }, { value: 'closed', label: 'Closed' }]} />
      {list.length === 0 && <EmptyState title={tab === 'open' ? 'No open issues' : 'No closed issues'} body="Report a problem and the caretaker will be notified." action={newPath && <Button onClick={() => nav(newPath)}>Report issue</Button>} />}
      {list.map((i) => <IssueCard key={i.id} i={i} onClick={() => nav(`${basePath}/${i.id}`)} />)}
    </MobileScreen>
  );
}

export function ReportIssue({ back }: { back: string }) {
  const d = useD(); const me = useMe(); const nav = useNavigate();
  const [category, setCategory] = React.useState<IssueCategory | null>(null);
  const [priority, setPriority] = React.useState<'Urgent' | 'Normal'>('Normal');
  const [desc, setDesc] = React.useState('');
  const [photos, setPhotos] = React.useState<string[]>([]);
  const [common, setCommon] = React.useState(false);
  const ten = tenancyForUser(d, me.userId);
  const cats = Object.keys(CATEGORY_ICONS) as IssueCategory[];
  if (!d.online) return <MobileScreen title="Report issue" back={back}><EmptyState icon={AlertTriangle} title={t.offline.blocked} body="Your issue has not been sent. Try again when you have signal." /></MobileScreen>;
  const submit = () => {
    const r = d.reportIssue({ unitId: common ? null : ten?.unitId ?? null, category: category!, priority, description: desc, photos });
    if (r.ok) { toast.success('Issue reported', { description: 'Peter (caretaker) has been notified.' }); nav(`${back}/${r.id}`, { replace: true }); } else toast.error(r.error);
  };
  return (
    <MobileScreen title="Report issue" back={back}>
      <p className="font-semibold">What is the problem?</p>
      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Category">
        {cats.map((c) => { const Icon = CATEGORY_ICONS[c]; return (
          <button key={c} role="radio" aria-checked={category === c} onClick={() => setCategory(c)} className={cn('flex min-h-[84px] flex-col items-center justify-center gap-1 rounded-xl border-2 bg-white text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand', category === c ? 'border-brand bg-brand-50 text-brand-dark' : 'border-slate-200 text-slate-700')}>
            <Icon className="h-7 w-7" aria-hidden />{c}
          </button>); })}
      </div>
      <p className="font-semibold">How urgent?</p>
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Priority">
        {(['Normal', 'Urgent'] as const).map((p) => (
          <button key={p} role="radio" aria-checked={priority === p} onClick={() => setPriority(p)} className={cn('flex min-h-[56px] items-center justify-center gap-2 rounded-xl border-2 bg-white font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand', priority === p ? (p === 'Urgent' ? 'border-red-600 bg-red-50 text-red-800' : 'border-brand bg-brand-50 text-brand-dark') : 'border-slate-200')}>
            {p === 'Urgent' && <Flame className="h-5 w-5" aria-hidden />}{p}
          </button>
        ))}
      </div>
      {priority === 'Urgent' && (category === 'Water' || category === 'Security') && <p className="text-sm text-red-800">Urgent water and security issues go to the landlord if not handled within 4 hours.</p>}
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={common} onChange={(e) => setCommon(e.target.checked)} className="h-5 w-5 accent-[#0F766E]" />This is in a common area (not my unit)</label>
      <Field label="Describe it" htmlFor="idesc"><Textarea id="idesc" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="e.g. No water from the kitchen tap since morning" /></Field>
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">Photos (up to 3)</span>
        <div className="flex gap-2">
          {photos.map((p, i) => <div key={i} className="relative"><img src={p} alt={`Photo ${i + 1}`} className="h-20 w-20 rounded-lg object-cover" /><button aria-label={`Remove photo ${i + 1}`} onClick={() => setPhotos(photos.filter((_, j) => j !== i))} className="absolute -right-2 -top-2 h-6 w-6 rounded-full bg-slate-900 text-xs text-white">×</button></div>)}
          {photos.length < 3 && (
            <label className="flex h-20 w-20 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-300 text-xs text-slate-600 focus-within:ring-2 focus-within:ring-brand">
              <Camera className="h-6 w-6" aria-hidden />Add
              <input type="file" accept="image/*" className="sr-only" aria-label="Add photo" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setPhotos([...photos, await shrinkImage(f)]); e.target.value = ''; }} />
            </label>
          )}
        </div>
      </div>
      <Button size="xl" disabled={!category || desc.trim().length < 3} onClick={submit}>Submit</Button>
    </MobileScreen>
  );
}

/** Issue detail with role-specific actions. */
export function IssueDetail({ back }: { back: string }) {
  const { id } = useParams(); const d = useD(); const me = useMe();
  const i = d.issues.find((x) => x.id === id);
  const [dlg, setDlg] = React.useState<null | { action: IssueAction; title: string; required: boolean; label: string }>(null);
  const [note, setNote] = React.useState('');
  const [photo, setPhoto] = React.useState<string | undefined>();
  if (!i) return <MobileScreen title="Issue" back={back}><EmptyState title="Issue not found" body="It may have been removed from this demo." /></MobileScreen>;
  const run = (action: IssueAction, n?: string, ph?: string) => {
    const r = d.issueAction(i.id, action, n, ph);
    if (r.ok) toast.success(r.message ?? 'Updated'); else toast.error(r.error);
    setDlg(null); setNote(''); setPhoto(undefined);
  };
  const due = issueSlaDue(d, i);
  const left = new Date(due).getTime() - new Date(d.now).getTime();
  const open = !['resolved', 'closed'].includes(i.status);
  const isTenant = me.role === 'tenant';
  const resolvedLeft = i.resolvedAt ? new Date(i.resolvedAt).getTime() + 3 * 86400000 - new Date(d.now).getTime() : 0;
  return (
    <MobileScreen title={i.code} subtitle={`${issueLocation(d, i)} · ${i.category}`} back={back}>
      <Card className="flex flex-col gap-2 p-4">
        <div className="flex flex-wrap gap-1"><IssueStatusChip i={i} />{i.priority === 'Urgent' && <Badge variant="red"><AlertTriangle />Urgent</Badge>}{i.escalatedAt && open && <Badge variant="red">Escalated to landlord</Badge>}</div>
        <p className="text-lg font-semibold">{i.title}</p>
        <p className="text-slate-700">{i.description}</p>
        {i.photos.length > 0 && <div className="flex gap-2">{i.photos.map((p, k) => <img key={k} src={p} alt={`Issue photo ${k + 1}`} className="h-20 w-20 rounded-lg object-cover" />)}</div>}
        <p className="text-xs text-slate-500">Reported {fmtDateTime(i.createdAt)} by {userName(d, i.createdBy)}{i.plusOnes.length ? ` · ${i.plusOnes.length} others have the same problem` : ''}</p>
        {open && <p className={cn('text-sm font-medium', left <= 0 ? 'text-red-700' : 'text-slate-700')}>{left <= 0 ? `SLA passed ${durationText(-left)} ago` : `SLA: ${durationText(left)} left`}</p>}
      </Card>
      {isTenant && i.status === 'resolved' && (
        <Card className="flex flex-col gap-3 border-green-300 bg-green-50 p-4">
          <p className="text-lg font-semibold text-green-900">Is it fixed?</p>
          <p className="text-sm text-green-900">If you don't answer, it closes automatically in {durationText(resolvedLeft)}.</p>
          <div className="grid grid-cols-2 gap-2">
            <Button size="lg" onClick={() => run('confirm')}>Yes, it's fixed</Button>
            <Button size="lg" variant="outline" onClick={() => setDlg({ action: 'reopen', title: 'Reopen issue', required: true, label: 'What is still wrong? (required)' })}>Reopen</Button>
          </div>
        </Card>
      )}
      {isTenant && i.unitId === null && open && !i.plusOnes.includes(me.userId) && i.createdBy !== me.userId && <Button variant="outline" size="lg" onClick={() => run('plusone')}><ThumbsUp />I have this problem too</Button>}
      {me.role === 'caretaker' && open && (
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" size="lg" disabled={i.status !== 'open' && i.status !== 'reopened'} onClick={() => run('acknowledge')}>Acknowledge</Button>
          <Button variant="outline" size="lg" onClick={() => run('in_progress')}>In progress</Button>
          <Button variant="outline" size="lg" onClick={() => run('waiting')}>Waiting for parts</Button>
          <Button variant="outline" size="lg" onClick={() => setDlg({ action: 'note', title: 'Add note or photo', required: false, label: 'Note' })}>Add note / photo</Button>
          <Button variant="outline" size="lg" disabled={!!i.escalatedAt} onClick={() => run('escalate')}>Escalate to landlord</Button>
          <Button size="lg" onClick={() => setDlg({ action: 'resolve', title: 'Mark resolved', required: true, label: 'What did you do? (required)' })}>Mark resolved</Button>
        </div>
      )}
      {me.role === 'landlord' && i.status !== 'closed' && (
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" size="lg" onClick={() => setDlg({ action: 'note', title: 'Add note', required: false, label: 'Note' })}>Add note</Button>
          <Button size="lg" onClick={() => setDlg({ action: 'close', title: 'Close issue', required: false, label: 'Note (optional)' })}>Close issue</Button>
        </div>
      )}
      <Card className="p-4"><p className="mb-3 font-semibold">Timeline</p><Timeline events={i.events} nameOf={(x) => userName(d, x)} /></Card>
      <ConfirmDialog open={!!dlg} onOpenChange={(v) => !v && setDlg(null)} title={dlg?.title ?? ''} confirmLabel="Save" disabled={!!dlg?.required && !note.trim()} onConfirm={() => dlg && run(dlg.action, note || undefined, photo)}>
        <div className="flex flex-col gap-3">
          <Field label={dlg?.label ?? 'Note'} htmlFor="inote"><Textarea id="inote" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          {me.role === 'caretaker' && (
            <label className="flex cursor-pointer items-center gap-2 text-sm text-brand"><Camera className="h-5 w-5" aria-hidden />{photo ? 'Photo added' : 'Add photo'}
              <input type="file" accept="image/*" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setPhoto(await shrinkImage(f)); }} /></label>
          )}
          {photo && <img src={photo} alt="Attached" className="h-20 w-20 rounded-lg object-cover" />}
        </div>
      </ConfirmDialog>
    </MobileScreen>
  );
}
