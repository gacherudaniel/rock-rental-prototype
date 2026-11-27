import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { toast, Toaster } from 'sonner';
import { Clock, FlaskConical, MessageSquareText, RotateCcw, Wifi, WifiOff } from 'lucide-react';
import { useStore } from '@/mock/store';
import { fmtDateTime, fmtPhone } from '@/domain/format';
import { Dialog, Sheet } from './ui/dialog';
import { Button } from './ui/button';
import { Select, Switch, Label } from './ui/input';
import { Badge } from './ui/badge';
import { ConfirmDialog } from './dialogs';
import type { Role } from '@/domain/types';
import { t } from '@/strings';
import type { ToastItem } from '@/mock/ops';

const HOME: Record<string, string> = { 'web:landlord': '/web/dashboard', 'web:caretaker': '/web/units', 'web:admin': '/web/orgs', 'mobile:tenant': '/m/t/home', 'mobile:caretaker': '/m/c/today', 'mobile:landlord': '/m/l/home' };
export const homeFor = (app: 'web' | 'mobile', role: Role) => HOME[`${app}:${role}`] ?? '/';

/** Floating "Demo" button on every screen. */
export function DemoButton() {
  const [open, setOpen] = React.useState(false);
  const [resetOpen, setResetOpen] = React.useState(false);
  const s = useStore();
  const nav = useNavigate();
  const tenants = s.tenancies.filter((x) => x.status === 'active').map((x) => ({ id: x.tenantId, unit: s.units.find((u) => u.id === x.unitId)!.code, name: s.users.find((u) => u.id === x.tenantId)!.name }))
    .sort((a, b) => a.unit.localeCompare(b.unit, 'en', { numeric: true }));
  const go = (app: 'web' | 'mobile', role: Role) => {
    s.setSession(app, role);
    if (app === 'mobile') { const uid = role === 'tenant' ? s.tenantPersonaId : role === 'landlord' ? 'u-mary' : 'u-peter'; s.acceptPrivacy(uid); s.markPinOk(); }
    nav(homeFor(app, role)); setOpen(false);
  };
  const combos: { app: 'web' | 'mobile'; role: Role; label: string }[] = [
    { app: 'mobile', role: 'tenant', label: 'Tenant · mobile' }, { app: 'mobile', role: 'caretaker', label: 'Caretaker · mobile' }, { app: 'mobile', role: 'landlord', label: 'Landlord · mobile' },
    { app: 'web', role: 'landlord', label: 'Landlord · web' }, { app: 'web', role: 'caretaker', label: 'Caretaker · web' }, { app: 'web', role: 'admin', label: 'Platform admin · web' },
  ];
  return (
    <>
      <button onClick={() => setOpen(true)} className="fixed bottom-4 left-4 z-[70] flex h-12 items-center gap-2 rounded-full bg-slate-900 px-4 text-sm font-semibold text-white shadow-lg hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 print:hidden" aria-label="Open demo controls">
        <FlaskConical className="h-4 w-4" aria-hidden />{t.demo.button}
        {!s.online && <WifiOff className="h-4 w-4 text-amber-300" aria-label="Offline" />}
      </button>
      <Sheet open={open} onOpenChange={setOpen} title={t.demo.title}>
        <div className="flex flex-col gap-6">
          <div className="rounded-lg bg-slate-50 p-3 text-sm"><span className="text-slate-600">{t.demo.now}: </span><b className="tabular-nums">{fmtDateTime(s.now)}</b> EAT</div>
          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold text-slate-900">{t.demo.switchRole}</h3>
            <div className="grid grid-cols-2 gap-2">
              {combos.map((c) => (
                <Button key={c.label} variant={s.session.app === c.app && s.session.role === c.role ? 'default' : 'outline'} onClick={() => go(c.app, c.role)} className="justify-start">{c.label}</Button>
              ))}
            </div>
            <div className="mt-2 flex flex-col gap-1">
              <Label htmlFor="persona">{t.demo.tenantAs}</Label>
              <Select id="persona" value={s.tenantPersonaId} onChange={(e) => { s.setTenantPersona(e.target.value); s.acceptPrivacy(e.target.value); }}>
                {tenants.map((x) => <option key={x.id} value={x.id}>{x.unit} · {x.name}</option>)}
              </Select>
            </div>
            <Button variant="ghost" onClick={() => { nav('/'); setOpen(false); }}>Back to launcher</Button>
          </section>
          <section className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3">
            <div><p className="text-sm font-semibold">{t.demo.offline}</p><p className="text-xs text-slate-600">Affects the mobile caretaker and tenant.</p></div>
            <div className="flex items-center gap-2">{s.online ? <Wifi className="h-4 w-4 text-green-600" aria-hidden /> : <WifiOff className="h-4 w-4 text-amber-600" aria-hidden />}
              <Switch id="offline" label={t.demo.offline} checked={!s.online} onChange={(v) => s.setOnline(!v)} /></div>
          </section>
          <section className="flex flex-col gap-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900"><Clock className="h-4 w-4" aria-hidden />{t.demo.timeTravel}</h3>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={() => s.timeTravel('+5h')}>{t.demo.plus5h}</Button>
              <Button variant="outline" onClick={() => s.timeTravel('+3d')}>{t.demo.plus3d}</Button>
              <Button variant="outline" onClick={() => s.timeTravel('jan1')}>{t.demo.jan1}</Button>
              <Button variant="outline" onClick={() => s.timeTravel('jan6')}>{t.demo.jan6}</Button>
            </div>
          </section>
          <section className="flex flex-col gap-2">
            <Button variant="secondary" onClick={() => { s.setSmsPanel(true); setOpen(false); }}><MessageSquareText />{t.demo.smsOutbox} ({s.sms.length})</Button>
            <Button variant="destructive" onClick={() => setResetOpen(true)}><RotateCcw />{t.demo.reset}</Button>
          </section>
        </div>
      </Sheet>
      <ConfirmDialog open={resetOpen} onOpenChange={setResetOpen} title={t.demo.reset} body={t.demo.resetConfirm} destructive confirmLabel="Reset"
        onConfirm={() => { s.reset(); setResetOpen(false); setOpen(false); nav('/'); }} />
      <SmsOutbox />
    </>
  );
}

function SmsOutbox() {
  const s = useStore();
  const [kind, setKind] = React.useState('All');
  const kinds = ['All', ...Array.from(new Set(s.sms.map((m) => m.kind)))];
  const list = s.sms.filter((m) => kind === 'All' || m.kind === kind);
  return (
    <Sheet open={s.smsPanelOpen} onOpenChange={s.setSmsPanel} title={`SMS outbox (${s.sms.length})`}>
      <div className="flex flex-col gap-3">
        <Select aria-label="Filter by type" value={kind} onChange={(e) => setKind(e.target.value)}>{kinds.map((k) => <option key={k}>{k}</option>)}</Select>
        {list.map((m) => (
          <div key={m.id} className="rounded-xl border border-slate-200 p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span><b className="text-slate-800">{m.to}</b> · {fmtPhone(m.phone)}</span>
              <span className="flex items-center gap-2"><Badge>{m.kind}</Badge>{fmtDateTime(m.at)}</span>
            </div>
            <div className="max-w-[85%] rounded-2xl rounded-tl-sm bg-slate-100 px-3 py-2 text-sm text-slate-900">{m.text}</div>
            <p className={`mt-1 text-right text-[11px] ${m.text.length > 160 ? 'text-red-700' : 'text-slate-500'}`}>{m.text.length}/160 characters</p>
          </div>
        ))}
      </div>
    </Sheet>
  );
}

/** Moves store toasts (from scheduled jobs) into sonner, and shows the monthly-summary preview dialog. */
export function ToastBridge() {
  const queue = useStore((s) => s.toastQueue);
  const consume = useStore((s) => s.consumeToasts);
  const [preview, setPreview] = React.useState<ToastItem['preview'] | null>(null);
  React.useEffect(() => {
    if (!queue.length) return;
    for (const item of consume()) {
      const opts = { description: item.description, duration: 6000, action: item.preview ? { label: 'Preview', onClick: () => setPreview(item.preview!) } : undefined };
      if (item.kind === 'success') toast.success(item.title, opts); else if (item.kind === 'warning') toast.warning(item.title, opts); else if (item.kind === 'error') toast.error(item.title, opts); else toast(item.title, opts);
      if (item.preview) setPreview(item.preview);
    }
  }, [queue, consume]);
  return (
    <>
      <Toaster position="top-center" richColors closeButton toastOptions={{ className: 'text-sm' }} />
      <Dialog open={!!preview} onOpenChange={(v) => !v && setPreview(null)} title={preview?.title ?? 'Preview'} wide>
        <div className="grid gap-4 md:grid-cols-2">
          {preview?.sms && <div><p className="mb-2 text-xs font-semibold uppercase text-slate-600">SMS preview (tenant)</p><div className="rounded-2xl rounded-tl-sm bg-slate-100 px-3 py-2 text-sm">{preview.sms}</div><p className="mt-1 text-right text-[11px] text-slate-500">{preview.sms.length}/160</p></div>}
          {preview?.email && <div><p className="mb-2 text-xs font-semibold uppercase text-slate-600">Email summary (landlord)</p><pre className="whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-3 font-sans text-sm">{preview.email}</pre></div>}
        </div>
      </Dialog>
    </>
  );
}

/** When the caretaker comes back online, sync the outbox one item at a time with progress. */
export function OutboxSync() {
  const online = useStore((s) => s.online);
  const outbox = useStore((s) => s.outbox);
  const syncing = useStore((s) => s.syncing);
  const setSyncing = useStore((s) => s.setSyncing);
  const syncNext = useStore((s) => s.syncNext);
  const total = React.useRef(0);
  React.useEffect(() => {
    if (!online || !outbox.length || syncing) return;
    setSyncing(true); total.current = outbox.length;
    const id = 'sync';
    const step = () => {
      const done = total.current - useStore.getState().outbox.length;
      toast.loading(`Syncing ${done + 1} of ${total.current}…`, { id });
      setTimeout(() => {
        const r = syncNext();
        if (r.remaining > 0) step();
        else {
          setSyncing(false);
          const conflicts = useStore.getState().conflicts.length;
          toast.success(`Synced ${total.current} item${total.current === 1 ? '' : 's'}`, { id, description: conflicts ? `${conflicts} need attention` : undefined });
        }
      }, 700);
    };
    step();
  }, [online, outbox.length, syncing, setSyncing, syncNext]);
  return null;
}
