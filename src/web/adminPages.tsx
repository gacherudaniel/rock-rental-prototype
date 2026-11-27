import * as React from 'react';
import { toast } from 'sonner';
import { CheckCircle2, Lock, Plus, XCircle } from 'lucide-react';
import { useD } from '@/components/hooks';
import { Page } from './common';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Field, Input, Select } from '@/components/ui/input';
import { Tooltip } from '@/components/ui/tooltip';
import { KpiCard, MoneyText, Stat } from '@/components/domain-ui';
import { ConfirmDialog } from '@/components/dialogs';
import { fmtDateTime, fmtKES, kes, monthKey } from '@/domain/format';
import { PERMISSIONS } from '@/mock/store';
import { cn } from '@/lib/utils';

export function OrgsPage() {
  const d = useD();
  return (
    <Page title="Organisations" subtitle="Every landlord business on the platform">
      <div className="grid gap-3 md:grid-cols-2">
        {d.orgs.map((o) => {
          const props = d.properties.filter((p) => p.orgId === o.id);
          return (
            <Card key={o.id} className="p-4">
              <div className="flex items-center justify-between"><p className="text-lg font-semibold">{o.name}</p><Badge variant={o.active ? 'green' : 'grey'}>{o.active ? 'Active' : 'Inactive'}</Badge></div>
              {props.map((p) => <div key={p.id} className="mt-2 rounded-lg bg-slate-50 p-3 text-sm"><p className="font-medium">{p.name} · {p.city}</p><p className="text-slate-600">{d.units.filter((u) => u.propertyId === p.id).length} units · Paybill {p.paybill} ({p.bank})</p></div>)}
              {props.length === 0 && <p className="mt-2 text-sm text-slate-600">No properties.</p>}
            </Card>
          );
        })}
      </div>
    </Page>
  );
}

export function OnboardPage() {
  const d = useD();
  const [step, setStep] = React.useState(1);
  const [f, setF] = React.useState({ name: 'Kilimani Heights', city: 'Nairobi', paybill: '', bank: 'Equity Bank', accountName: 'KILIMANI HEIGHTS', type: 'Bedsitter' as 'Bedsitter' | 'One-bedroom', prefix: 'A', from: '1', to: '26', rent: '9000', landlordName: '', caretakerName: '' });
  const [confirm, setConfirm] = React.useState(false);
  const n = Math.max(0, Number(f.to) - Number(f.from) + 1);
  const steps = ['Property details', 'Paybill', 'Unit types', 'Bulk create units', 'Rents', 'Assign landlord and caretaker'];
  const ok = [f.name && f.city, /^\d{5,7}$/.test(f.paybill) && f.bank && f.accountName, f.type, n > 0 && n <= 200 && f.prefix, Number(f.rent) > 0, f.landlordName && f.caretakerName][step - 1];
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <Page title="Onboard property" subtitle={`Step ${step} of 6 · ${steps[step - 1]}`}>
      <ol className="flex flex-wrap gap-2" aria-label="Steps">{steps.map((s, i) => <li key={s} className={cn('rounded-full px-3 py-1 text-xs font-medium', i + 1 === step ? 'bg-brand text-white' : i + 1 < step ? 'bg-brand-50 text-brand-dark' : 'bg-slate-100 text-slate-600')}>{i + 1}. {s}</li>)}</ol>
      <Card className="max-w-2xl p-5">
        <div className="flex flex-col gap-3">
          {step === 1 && <><Field label="Property name" htmlFor="o-n"><Input id="o-n" value={f.name} onChange={set('name')} /></Field><Field label="Town" htmlFor="o-c"><Input id="o-c" value={f.city} onChange={set('city')} /></Field></>}
          {step === 2 && <><Field label="Paybill number" htmlFor="o-p" hint="5–7 digits"><Input id="o-p" inputMode="numeric" value={f.paybill} onChange={(e) => setF({ ...f, paybill: e.target.value.replace(/\D/g, '') })} /></Field><Field label="Bank" htmlFor="o-b"><Input id="o-b" value={f.bank} onChange={set('bank')} /></Field><Field label="Account name on M-Pesa" htmlFor="o-a"><Input id="o-a" value={f.accountName} onChange={set('accountName')} /></Field><p className="text-sm text-slate-600">Tenants use their unit number as the account. The platform never holds money.</p></>}
          {step === 3 && <Field label="Unit type for this range" htmlFor="o-t"><Select id="o-t" value={f.type} onChange={set('type')}><option>Bedsitter</option><option>One-bedroom</option></Select></Field>}
          {step === 4 && <><div className="grid grid-cols-3 gap-2"><Field label="Prefix" htmlFor="o-x"><Input id="o-x" value={f.prefix} onChange={(e) => setF({ ...f, prefix: e.target.value.toUpperCase().slice(0, 2) })} /></Field><Field label="From" htmlFor="o-f"><Input id="o-f" inputMode="numeric" value={f.from} onChange={set('from')} /></Field><Field label="To" htmlFor="o-to"><Input id="o-to" inputMode="numeric" value={f.to} onChange={set('to')} /></Field></div>
            <p className="rounded-lg bg-brand-50 p-3 text-sm text-brand-dark">Creates {n} units: {f.prefix}{f.from} to {f.prefix}{f.to}</p></>}
          {step === 5 && <Field label={`Rent per ${f.type.toLowerCase()} (KES)`} htmlFor="o-r"><Input id="o-r" inputMode="numeric" value={f.rent} onChange={(e) => setF({ ...f, rent: e.target.value.replace(/\D/g, '') })} /></Field>}
          {step === 6 && <><Field label="Landlord name" htmlFor="o-l"><Input id="o-l" value={f.landlordName} onChange={set('landlordName')} /></Field><Field label="Caretaker name" htmlFor="o-ct"><Input id="o-ct" value={f.caretakerName} onChange={set('caretakerName')} /></Field>
            <Card className="mt-2 bg-slate-50 px-4 py-2"><Stat label="Property">{f.name}, {f.city}</Stat><Stat label="Paybill">{f.paybill} · {f.bank}</Stat><Stat label="Units">{n} × {f.type} ({f.prefix}{f.from}–{f.prefix}{f.to})</Stat><Stat label="Rent">{fmtKES(kes(Number(f.rent)))}</Stat></Card></>}
        </div>
        <div className="mt-5 flex justify-between">
          <Button variant="outline" disabled={step === 1} onClick={() => setStep(step - 1)}>Back</Button>
          {step < 6 ? <Button disabled={!ok} onClick={() => setStep(step + 1)}>Next</Button> : <Button disabled={!ok} onClick={() => setConfirm(true)}>Create property</Button>}
        </div>
      </Card>
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title={`Create ${f.name}?`} confirmLabel="Create" body={`${n} units will be created. Invites go to the landlord and caretaker.`}
        onConfirm={() => { const r = d.onboardProperty({ ...f, from: Number(f.from), to: Number(f.to), rent: kes(Number(f.rent)) }); r.ok ? toast.success(r.message ?? 'Created') : toast.error(r.error); setConfirm(false); setStep(1); }} />
    </Page>
  );
}

export function RolesPage() {
  const d = useD();
  const [name, setName] = React.useState('');
  return (
    <Page title="Roles and permissions" subtitle="Tick a box to grant a permission. Some permissions are never allowed for anyone.">
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-slate-50"><tr><th scope="col" className="px-3 py-2 text-left">Permission</th>{d.roles.map((r) => <th key={r.id} scope="col" className="px-3 py-2 text-center">{r.name}{!r.builtIn && <Badge className="ml-1">Custom</Badge>}</th>)}</tr></thead>
          <tbody>
            {PERMISSIONS.map((p) => (
              <tr key={p.code} className={cn('border-t border-slate-100', p.never && 'bg-slate-50')}>
                <th scope="row" className="px-3 py-2 text-left font-normal"><span className="font-medium">{p.label}</span> <span className="font-mono text-xs text-slate-500">{p.code}</span>{p.never && <span className="ml-2 inline-flex items-center gap-1 text-xs font-semibold text-red-700"><Lock className="h-3.5 w-3.5" aria-hidden />Never allowed</span>}</th>
                {d.roles.map((r) => (
                  <td key={r.id} className="px-3 py-2 text-center">
                    {p.never ? (
                      <Tooltip content="Financial records are never deleted, and verified payments are never edited. Use a reversal or credit note."><span tabIndex={0} className="inline-flex"><Lock className="h-4 w-4 text-slate-400" aria-label="Never allowed" /></span></Tooltip>
                    ) : <input type="checkbox" className="h-4 w-4 accent-[#0F766E]" aria-label={`${r.name}: ${p.label}`} checked={r.perms.includes(p.code)} disabled={r.id === 'tenant'} onChange={() => d.togglePerm(r.id, p.code)} />}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Card className="flex max-w-xl items-end gap-2 p-4"><div className="flex-1"><Field label="Create custom role" htmlFor="cr"><Input id="cr" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Accountant" /></Field></div><Button disabled={!name.trim()} onClick={() => { d.createRole(name.trim()); toast.success(`Role "${name}" created`); setName(''); }}><Plus />Create role</Button></Card>
    </Page>
  );
}

export function HealthPage() {
  const d = useD(); const h = d.health;
  const smsThisMonth = d.sms.filter((s) => monthKey(s.at) === monthKey(d.now)).length;
  return (
    <Page title="System health" subtitle={`As of ${fmtDateTime(d.now)}`}>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="Last invoice run" value={fmtDateTime(h.lastInvoiceRun)} sub={`${h.lastInvoiceCount} invoices`} />
        <KpiCard label="Failed SMS" value={h.failedSms} sub="Retrying every 15 min" tone="red" />
        <KpiCard label="SMS spend this month" value={<MoneyText cents={h.smsSpend} />} sub={`${smsThisMonth} messages logged in the demo outbox`} />
        <KpiCard label="Properties live" value={d.properties.filter((p) => p.active).length} sub={`${d.units.length} units`} />
      </div>
      <Card><CardHeader><CardTitle>Jobs</CardTitle></CardHeader><CardContent>
        <ul className="divide-y divide-slate-100">{h.jobs.map((j) => <li key={j.name} className="flex items-center justify-between py-2 text-sm"><span>{j.name}</span><span className="flex items-center gap-3"><span className="text-xs text-slate-500">{fmtDateTime(j.lastRun)}</span>{j.status === 'OK' ? <Badge variant="green"><CheckCircle2 />OK</Badge> : <Badge variant="red"><XCircle />{j.status}</Badge>}</span></li>)}</ul>
      </CardContent></Card>
    </Page>
  );
}
