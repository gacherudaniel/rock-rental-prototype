import * as React from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Signal, Wifi, WifiOff, BatteryFull } from 'lucide-react';
import { useStore } from '@/mock/store';
import { AppKind } from '@/components/hooks';
import { PortalTarget } from '@/components/ui/dialog';
import { fmtTime } from '@/domain/format';
import { LoginFlow, PrivacyNotice } from './auth';
import * as T from './tenant';
import * as C from './caretaker';
import * as L from './landlord';
import { IssuesList, IssueDetail, ReportIssue } from './common';

function useIsSmall() {
  const [small, setSmall] = React.useState(() => typeof window !== 'undefined' && window.innerWidth < 500);
  React.useEffect(() => { const f = () => setSmall(window.innerWidth < 500); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, []);
  return small;
}

/** Realistic 390 × 844 phone frame on desktop; full screen on a real phone. */
function PhoneFrame({ children }: { children: React.ReactNode }) {
  const small = useIsSmall();
  const [el, setEl] = React.useState<HTMLDivElement | null>(null);
  const now = useStore((s) => s.now); const online = useStore((s) => s.online);
  const screen = (
    <div ref={setEl} className="relative flex h-full w-full flex-col overflow-hidden bg-page">
      <div className="flex h-8 shrink-0 items-center justify-between bg-white px-6 text-xs font-semibold text-slate-900" aria-hidden>
        <span className="tabular-nums">{fmtTime(now)}</span>
        <span className="flex items-center gap-1"><Signal className="h-3.5 w-3.5" />{online ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5 text-amber-600" />}<BatteryFull className="h-4 w-4" /></span>
      </div>
      <div className="relative min-h-0 flex-1">{el && <PortalTarget.Provider value={el}>{children}</PortalTarget.Provider>}</div>
    </div>
  );
  if (small) return <div className="h-[100dvh] w-full">{screen}</div>;
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-200 to-slate-300 p-6">
      <div className="relative rounded-[3rem] bg-slate-900 p-3 shadow-2xl" style={{ width: 390 + 24, height: 844 + 24 }}>
        <div className="absolute left-1/2 top-3 z-30 h-7 w-32 -translate-x-1/2 rounded-b-2xl bg-slate-900" aria-hidden />
        <div className="h-full w-full overflow-hidden rounded-[2.4rem]">{screen}</div>
      </div>
    </div>
  );
}

function Guard({ role, children }: { role: 'tenant' | 'caretaker' | 'landlord'; children: React.ReactNode }) {
  const ms = useStore((s) => s.mobileSession);
  const accepted = useStore((s) => s.privacyAccepted);
  if (!ms) return <Navigate to={`/m/login?role=${role}`} replace />;
  if (ms.role !== role) return <Navigate to={ms.role === 'tenant' ? '/m/t/home' : ms.role === 'caretaker' ? '/m/c/today' : '/m/l/home'} replace />;
  if (!accepted.includes(ms.userId)) return <PrivacyNotice userId={ms.userId} />;
  return <>{children}</>;
}

export function MobileApp() {
  const loc = useLocation();
  React.useEffect(() => { document.title = 'ROCK Rental · Mobile'; }, []);
  return (
    <AppKind.Provider value="mobile">
      <PhoneFrame>
        <div className="absolute inset-0" key={loc.pathname.split('/').slice(0, 3).join('/')}>
          <Routes>
            <Route path="login" element={<LoginFlow />} />
            <Route path="t/*" element={<Guard role="tenant"><Routes>
              <Route path="home" element={<T.TenantHome />} />
              <Route path="pay" element={<T.TenantPay />} />
              <Route path="issues" element={<TenantIssues />} />
              <Route path="issues/new" element={<ReportIssue back="/m/t/issues" />} />
              <Route path="issues/:id" element={<IssueDetail back="/m/t/issues" />} />
              <Route path="statement" element={<T.TenantStatement />} />
              <Route path="receipts" element={<T.TenantReceipts />} />
              <Route path="receipts/:id" element={<T.TenantReceipt />} />
              <Route path="reading" element={<T.TenantReading />} />
              <Route path="more" element={<T.TenantMore />} />
              <Route path="announcements" element={<T.TenantAnnouncements />} />
              <Route path="profile" element={<T.TenantProfile />} />
              <Route path="notif-settings" element={<T.TenantNotifSettings />} />
              <Route path="privacy" element={<T.TenantPrivacy />} />
              <Route path="help" element={<T.TenantHelp />} />
              <Route path="notifications" element={<T.TenantNotifications />} />
              <Route path="*" element={<Navigate to="home" replace />} />
            </Routes></Guard>} />
            <Route path="c/*" element={<Guard role="caretaker"><Routes>
              <Route path="today" element={<C.CaretakerToday />} />
              <Route path="readings" element={<C.CaretakerReadings />} />
              <Route path="readings/:unitId" element={<C.CaptureReading />} />
              <Route path="issues" element={<C.CaretakerIssues />} />
              <Route path="issues/:id" element={<C.CaretakerIssueDetail />} />
              <Route path="units" element={<C.CaretakerUnits />} />
              <Route path="register" element={<C.CaretakerRegister />} />
              <Route path="announce" element={<C.CaretakerAnnounce />} />
              <Route path="announcements" element={<C.CaretakerAnnouncements />} />
              <Route path="attention" element={<C.CaretakerAttention />} />
              <Route path="notifications" element={<C.CaretakerNotifications />} />
              <Route path="more" element={<C.CaretakerMore />} />
              <Route path="*" element={<Navigate to="today" replace />} />
            </Routes></Guard>} />
            <Route path="l/*" element={<Guard role="landlord"><Routes>
              <Route path="home" element={<L.LandlordHome />} />
              <Route path="verify" element={<L.LandlordVerify />} />
              <Route path="verify/:id" element={<L.LandlordVerifyDetail />} />
              <Route path="units" element={<L.LandlordUnits />} />
              <Route path="units/:unitId" element={<L.LandlordUnitDetail />} />
              <Route path="issues" element={<L.LandlordIssues />} />
              <Route path="issues/:id" element={<L.LandlordIssueDetail />} />
              <Route path="more" element={<L.LandlordMore />} />
              <Route path="record" element={<L.LandlordRecord />} />
              <Route path="approvals" element={<L.LandlordApprovals />} />
              <Route path="reports" element={<L.LandlordReports />} />
              <Route path="rents" element={<L.LandlordRents />} />
              <Route path="announcements" element={<L.LandlordAnnouncements />} />
              <Route path="settings" element={<L.LandlordSettings />} />
              <Route path="audit" element={<L.LandlordAudit />} />
              <Route path="notifications" element={<L.LandlordNotifications />} />
              <Route path="*" element={<Navigate to="home" replace />} />
            </Routes></Guard>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </PhoneFrame>
    </AppKind.Provider>
  );
}
const TenantIssues = () => <IssuesList tabs={T.useTenantTabs()} scope="tenant" basePath="/m/t/issues" newPath="/m/t/issues/new" />;
