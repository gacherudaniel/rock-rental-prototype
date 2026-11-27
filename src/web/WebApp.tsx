import * as React from 'react';
import { Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Bell, BarChart3, Building2, CheckSquare, ChevronDown, ClipboardCheck, Droplets, FileText, Grid3x3, HeartPulse, LayoutDashboard, Megaphone, Menu, PanelLeftClose, PanelLeftOpen, ScrollText, Search, Settings, ShieldCheck, Smartphone, Tags, UserPlus, Users, Wrench, KeyRound, Home } from 'lucide-react';
import { useD } from '@/components/hooks';
import { AppKind } from '@/components/hooks';
import { Wordmark, LogoMark } from '@/components/brand';
import { DropdownMenu } from '@/components/ui/dropdown';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { fmtDateTime } from '@/domain/format';
import { openIssues, verifyQueue, userById } from '@/mock/selectors';
import type { Role } from '@/domain/types';
import { t } from '@/strings';
import { homeFor } from '@/components/demo';
import * as LP from './landlordPages';
import * as MP from './morePages';
import * as AP from './adminPages';

type NavItem = { to: string; label: string; icon: typeof Home; badge?: number };
function useMenu(role: Role): NavItem[] {
  const d = useD();
  const approvals = d.tenancies.filter((x) => x.status === 'pending').length + d.readings.filter((r) => r.status === 'disputed' && !r.superseded).length;
  if (role === 'landlord') return [
    { to: '/web/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/web/verify', label: 'Verification queue', icon: CheckSquare, badge: verifyQueue(d).length },
    { to: '/web/units', label: 'Units and tenants', icon: Grid3x3 },
    { to: '/web/rents', label: 'Rents and charges', icon: Tags },
    { to: '/web/billing', label: 'Billing', icon: FileText },
    { to: '/web/approvals', label: 'Approvals', icon: ClipboardCheck, badge: approvals },
    { to: '/web/issues', label: 'Issues', icon: Wrench, badge: openIssues(d).filter((i) => i.escalatedAt).length },
    { to: '/web/reports', label: 'Reports', icon: BarChart3 },
    { to: '/web/announcements', label: 'Announcements', icon: Megaphone },
    { to: '/web/users', label: 'Users and roles', icon: Users },
    { to: '/web/audit', label: 'Audit log', icon: ScrollText },
    { to: '/web/settings', label: 'Settings', icon: Settings },
  ];
  if (role === 'caretaker') return [
    { to: '/web/units', label: 'Units', icon: Grid3x3 },
    { to: '/web/readings', label: 'Readings', icon: Droplets },
    { to: '/web/issues', label: 'Issues', icon: Wrench, badge: openIssues(d).filter((i) => i.escalatedAt).length },
    { to: '/web/register', label: 'Register tenant', icon: UserPlus },
    { to: '/web/announcements', label: 'Announcements', icon: Megaphone },
  ];
  return [
    { to: '/web/orgs', label: 'Organisations', icon: Building2 },
    { to: '/web/onboard', label: 'Onboard property', icon: Home },
    { to: '/web/roles', label: 'Roles and permissions', icon: ShieldCheck },
    { to: '/web/health', label: 'System health', icon: HeartPulse },
  ];
}

function Sidebar({ collapsed, onToggle, mobileOpen, onClose }: { collapsed: boolean; onToggle: () => void; mobileOpen: boolean; onClose: () => void }) {
  const d = useD();
  const menu = useMenu(d.session.role);
  return (
    <>
      {mobileOpen && <div className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden" onClick={onClose} aria-hidden />}
      <aside className={cn('fixed inset-y-0 left-0 z-40 flex flex-col border-r border-slate-200 bg-white transition-all lg:sticky lg:top-0 lg:h-screen lg:translate-x-0', collapsed ? 'lg:w-[72px]' : 'lg:w-64', mobileOpen ? 'w-64 translate-x-0' : '-translate-x-full w-64')} aria-label="Main navigation">
        <div className="flex h-16 items-center justify-between border-b border-slate-100 px-4">{collapsed ? <LogoMark /> : <Wordmark />}</div>
        <nav className="flex-1 overflow-y-auto p-2">
          {menu.map((m) => (
            <NavLink key={m.to} to={m.to} onClick={onClose} title={collapsed ? m.label : undefined}
              className={({ isActive }) => cn('mb-0.5 flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand', isActive ? 'bg-brand-50 text-brand-dark' : 'text-slate-700 hover:bg-slate-100')}>
              <m.icon className="h-5 w-5 shrink-0" aria-hidden />
              <span className={cn('flex-1 truncate', collapsed && 'lg:sr-only')}>{m.label}</span>
              {!!m.badge && <span className={cn('rounded-full bg-red-600 px-1.5 text-xs font-bold text-white', collapsed && 'lg:hidden')}>{m.badge}</span>}
            </NavLink>
          ))}
        </nav>
        <button onClick={onToggle} className="hidden h-12 items-center gap-2 border-t border-slate-100 px-5 text-sm text-slate-600 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand lg:flex" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
          {collapsed ? <PanelLeftOpen className="h-5 w-5" /> : <><PanelLeftClose className="h-5 w-5" />Collapse</>}
        </button>
      </aside>
    </>
  );
}

function TopBar({ onMenu }: { onMenu: () => void }) {
  const d = useD(); const nav = useNavigate();
  const me = userById(d, d.session.userId)!;
  const [q, setQ] = React.useState('');
  const notes = d.notifications.filter((n) => n.userId === d.session.userId).slice(0, 8);
  const unread = notes.filter((n) => !n.read).length;
  const results = q.length >= 1 ? d.units.filter((u) => u.propertyId === 'prop-rock').map((u) => {
    const tn = d.tenancies.find((x) => x.unitId === u.id && ['active', 'pending', 'reserved'].includes(x.status));
    return { u, name: tn ? userById(d, tn.tenantId)?.name ?? '' : '' };
  }).filter((x) => `${x.u.code} ${x.name}`.toLowerCase().includes(q.toLowerCase())).slice(0, 6) : [];
  const unitsPath = d.session.role === 'admin' ? null : '/web/units';
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur">
      <Button variant="ghost" size="icon" className="lg:hidden" onClick={onMenu} aria-label="Open menu"><Menu /></Button>
      <DropdownMenu align="start" trigger={<Button variant="outline" className="gap-2"><Building2 />ROCK Apartments<ChevronDown /></Button>} items={d.properties.map((p) => ({ label: <span className="flex w-full items-center justify-between gap-3">{p.name}{!p.active && <Badge variant="grey">Inactive</Badge>}</span>, disabled: !p.active }))} />
      {unitsPath && (
        <div className="relative hidden max-w-sm flex-1 md:block">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <Input aria-label="Search units and tenants" placeholder="Search unit or tenant…" className="h-10 pl-9" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && results[0]) { nav(`${unitsPath}?unit=${results[0].u.id}`); setQ(''); } }} />
          {results.length > 0 && (
            <ul className="absolute left-0 right-0 top-11 z-30 rounded-lg border border-slate-200 bg-white p-1 shadow-lg" role="listbox">
              {results.map((r) => <li key={r.u.id}><button className="flex w-full justify-between rounded-md px-3 py-2 text-left text-sm hover:bg-slate-100" onClick={() => { nav(`${unitsPath}?unit=${r.u.id}`); setQ(''); }}><b>{r.u.code}</b><span className="text-slate-600">{r.name || 'Vacant'}</span></button></li>)}
            </ul>
          )}
        </div>
      )}
      <div className="ml-auto flex items-center gap-2">
        <span className="hidden text-xs text-slate-500 xl:inline">Demo time {fmtDateTime(d.now)}</span>
        <DropdownMenu trigger={<Button variant="ghost" size="icon" className="relative" aria-label={`Notifications, ${unread} unread`}><Bell />{unread > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">{unread}</span>}</Button>}
          items={notes.length ? [...notes.map((n) => ({ label: <span className="flex max-w-xs flex-col"><span className="font-medium text-slate-900">{n.title}</span><span className="text-xs text-slate-600">{n.body}</span><span className="text-[11px] text-slate-400">{fmtDateTime(n.at)}</span></span> })), 'sep' as const, { label: 'Mark all as read', onSelect: () => d.markNotificationsRead(d.session.userId) }] : [{ label: 'No notifications', disabled: true }]} />
        <Badge variant="brand" className="hidden sm:inline-flex">{t.roles[d.session.role]}</Badge>
        <DropdownMenu trigger={<Button variant="ghost" className="gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-sm font-bold text-white">{me.name[0]}</span><span className="hidden md:inline">{me.name}</span><ChevronDown /></Button>}
          items={[
            { label: <><KeyRound className="h-4 w-4" />Signed in as {me.name}</>, disabled: true }, 'sep',
            ...(d.session.role !== 'admin' ? [{ label: <><Smartphone className="h-4 w-4" />Open mobile app</>, onSelect: () => { d.setSession('mobile', d.session.role); d.acceptPrivacy(d.session.userId); d.markPinOk(); nav(homeFor('mobile', d.session.role)); } }] : []),
            { label: 'Back to launcher', onSelect: () => nav('/') },
          ]} />
      </div>
    </header>
  );
}

const ALLOWED: Record<Role, string[]> = {
  landlord: ['dashboard', 'verify', 'units', 'rents', 'billing', 'approvals', 'issues', 'reports', 'announcements', 'users', 'audit', 'settings'],
  caretaker: ['units', 'readings', 'issues', 'register', 'announcements'],
  admin: ['orgs', 'onboard', 'roles', 'health'],
  tenant: [],
};

export function WebApp() {
  const d = useD(); const loc = useLocation();
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  React.useEffect(() => { document.title = 'ROCK Rental · Web'; }, []);
  React.useEffect(() => { if (d.session.app !== 'web' || d.session.role === 'tenant') d.setSession('web', d.session.role === 'tenant' ? 'landlord' : d.session.role); }, []); // eslint-disable-line
  const role = d.session.role === 'tenant' ? 'landlord' : d.session.role;
  const seg = loc.pathname.split('/')[2] ?? '';
  if (!ALLOWED[role].includes(seg)) return <Navigate to={homeFor('web', role)} replace />;
  return (
    <AppKind.Provider value="web">
      <div className="flex min-h-screen bg-page">
        <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar onMenu={() => setMobileOpen(true)} />
          <main className="mx-auto w-full max-w-[1400px] flex-1 p-4 pb-24 md:p-6">
            <Routes>
              <Route path="dashboard" element={<LP.Dashboard />} />
              <Route path="verify" element={<LP.VerifyQueue />} />
              <Route path="units" element={<LP.UnitsPage />} />
              <Route path="rents" element={<LP.RentsPage />} />
              <Route path="billing" element={<LP.BillingPage />} />
              <Route path="billing/:invoiceId" element={<LP.InvoiceDetailPage />} />
              <Route path="approvals" element={<LP.ApprovalsPage />} />
              <Route path="issues" element={<MP.IssuesBoard />} />
              <Route path="reports" element={<MP.ReportsPage />} />
              <Route path="announcements" element={<MP.AnnouncementsPage />} />
              <Route path="users" element={<MP.UsersPage />} />
              <Route path="audit" element={<MP.AuditPage />} />
              <Route path="settings" element={<MP.SettingsPage />} />
              <Route path="readings" element={<MP.ReadingsPage />} />
              <Route path="register" element={<MP.RegisterPage />} />
              <Route path="orgs" element={<AP.OrgsPage />} />
              <Route path="onboard" element={<AP.OnboardPage />} />
              <Route path="roles" element={<AP.RolesPage />} />
              <Route path="health" element={<AP.HealthPage />} />
            </Routes>
          </main>
        </div>
      </div>
    </AppKind.Provider>
  );
}
