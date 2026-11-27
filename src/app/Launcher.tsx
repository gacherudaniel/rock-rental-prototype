import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, HardHat, KeyRound, Monitor, ShieldCheck, Smartphone, User } from 'lucide-react';
import { Wordmark } from '@/components/brand';
import { useStore } from '@/mock/store';
import { homeFor } from '@/components/demo';
import type { Role } from '@/domain/types';
import { t } from '@/strings';
import { cn } from '@/lib/utils';
import { fmtDateTime } from '@/domain/format';

const ROLES: Record<'web' | 'mobile', { role: Role; who: string; desc: string; icon: typeof User }[]> = {
  web: [
    { role: 'landlord', who: 'Mary Wanjiku', desc: 'Dashboard, verification queue, billing, reports', icon: KeyRound },
    { role: 'caretaker', who: 'Peter Otieno', desc: 'Units, readings, issues, register tenants', icon: HardHat },
    { role: 'admin', who: 'Daniel', desc: 'Organisations, onboarding, roles, system health', icon: ShieldCheck },
  ],
  mobile: [
    { role: 'tenant', who: 'James Kamau · A12', desc: 'Pay rent, paste M-Pesa SMS, report issues', icon: User },
    { role: 'caretaker', who: 'Peter Otieno', desc: 'Meter round, issues, works offline', icon: HardHat },
    { role: 'landlord', who: 'Mary Wanjiku', desc: 'Verify payments, approvals, units', icon: KeyRound },
  ],
};

export function Launcher() {
  const [app, setApp] = React.useState<'web' | 'mobile'>('mobile');
  const nav = useNavigate();
  const s = useStore();
  const start = (role: Role) => {
    s.setSession(app, role);
    if (app === 'mobile') { s.logoutMobile(); nav(`/m/login?role=${role}`); } else nav(homeFor('web', role));
  };
  return (
    <div className="min-h-screen bg-gradient-to-b from-brand-50 to-page">
      <div className="mx-auto flex max-w-4xl flex-col gap-8 px-4 py-10 md:py-16">
        <header className="flex flex-col gap-3">
          <Wordmark />
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">{t.launcher.title}</h1>
          <p className="max-w-2xl text-lg text-slate-700">{t.launcher.subtitle}</p>
        </header>
        <section aria-labelledby="choose-app" className="flex flex-col gap-3">
          <h2 id="choose-app" className="text-sm font-semibold uppercase tracking-wide text-slate-600">1. {t.launcher.chooseApp}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {([['mobile', Smartphone, t.launcher.mobile, t.launcher.mobileHint], ['web', Monitor, t.launcher.web, t.launcher.webHint]] as const).map(([k, Icon, label, hint]) => (
              <button key={k} onClick={() => setApp(k)} aria-pressed={app === k}
                className={cn('flex items-center gap-4 rounded-2xl border-2 bg-white p-5 text-left shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2', app === k ? 'border-brand ring-1 ring-brand' : 'border-slate-200 hover:border-slate-300')}>
                <span className={cn('flex h-12 w-12 items-center justify-center rounded-xl', app === k ? 'bg-brand text-white' : 'bg-slate-100 text-slate-700')}><Icon className="h-6 w-6" aria-hidden /></span>
                <span><span className="block text-lg font-semibold text-slate-900">{label}</span><span className="text-sm text-slate-600">{hint}</span></span>
              </button>
            ))}
          </div>
        </section>
        <section aria-labelledby="choose-role" className="flex flex-col gap-3">
          <h2 id="choose-role" className="text-sm font-semibold uppercase tracking-wide text-slate-600">2. {t.launcher.chooseRole}</h2>
          <div className="grid gap-3 md:grid-cols-3">
            {ROLES[app].map(({ role, who, desc, icon: Icon }) => (
              <button key={role} onClick={() => start(role)} className="group flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-brand hover:shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2">
                <span className="flex items-center gap-2 text-brand"><Icon className="h-5 w-5" aria-hidden /><span className="font-semibold text-slate-900">{t.roles[role]}</span></span>
                <span className="text-sm font-medium text-slate-800">{who}</span>
                <span className="text-sm text-slate-600">{desc}</span>
                <span className="mt-1 text-sm font-semibold text-brand group-hover:underline">Open →</span>
              </button>
            ))}
          </div>
        </section>
        <footer className="flex flex-col gap-1 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
          <p className="flex items-center gap-2"><Building2 className="h-4 w-4" aria-hidden />ROCK Apartments · 31 units · Paybill 123456 (Family Bank)</p>
          <p>{t.launcher.note} Current demo time: <b className="tabular-nums">{fmtDateTime(s.now)}</b>. Use the <b>Demo</b> button (bottom left) to switch roles, go offline, time travel or reset.</p>
        </footer>
      </div>
    </div>
  );
}
