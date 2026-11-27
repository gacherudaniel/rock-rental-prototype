import * as React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { Wordmark } from '@/components/brand';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PinPad } from '@/components/dialogs';
import { useStore } from '@/mock/store';
import type { Role } from '@/domain/types';
import { homeFor } from '@/components/demo';
import { t } from '@/strings';
import { fmtPhone } from '@/domain/format';

/** Splash → phone → OTP → (landlord) PIN → app. Privacy notice is shown once per user after login. */
export function LoginFlow() {
  const [params] = useSearchParams();
  const role = (params.get('role') as Role) || 'tenant';
  const s = useStore();
  const nav = useNavigate();
  const userId = role === 'tenant' ? s.tenantPersonaId : role === 'landlord' ? 'u-mary' : 'u-peter';
  const user = s.users.find((u) => u.id === userId)!;
  const [step, setStep] = React.useState<'splash' | 'phone' | 'otp' | 'pin'>('splash');
  const [phone, setPhone] = React.useState(user.phone.replace('+254', ''));
  const [otp, setOtp] = React.useState(['', '', '', '', '', '']);
  const [timer, setTimer] = React.useState(60);
  const refs = React.useRef<(HTMLInputElement | null)[]>([]);
  React.useEffect(() => { if (step === 'splash') { const tm = setTimeout(() => setStep('phone'), 1200); return () => clearTimeout(tm); } }, [step]);
  React.useEffect(() => { if (step !== 'otp' || timer <= 0) return; const tm = setTimeout(() => setTimer(timer - 1), 1000); return () => clearTimeout(tm); }, [step, timer]);
  const finish = () => { s.completeMobileLogin(userId, role); nav(homeFor('mobile', role), { replace: true }); };
  const setDigit = (i: number, v: string) => {
    const digits = v.replace(/\D/g, '');
    if (digits.length > 1) { const n = digits.slice(0, 6).split(''); setOtp([...n, ...Array(6 - n.length).fill('')]); refs.current[Math.min(5, n.length)]?.focus(); return; }
    const n = [...otp]; n[i] = digits; setOtp(n);
    if (digits && i < 5) refs.current[i + 1]?.focus();
  };
  const otpFull = otp.every((x) => x);

  if (step === 'splash') return (
    <div className="flex h-full flex-col items-center justify-center gap-3 bg-brand text-white"><Wordmark light className="scale-150" /><p className="mt-6 text-sm text-teal-100">Rent made simple</p></div>
  );
  return (
    <div className="flex h-full flex-col gap-6 overflow-y-auto bg-white px-6 py-10">
      <Wordmark />
      {step === 'phone' && (
        <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); setStep('otp'); setTimer(60); }}>
          <h1 className="text-2xl font-bold">Log in</h1>
          <p className="text-slate-600">Enter your phone number. We will send you a code by SMS.</p>
          <label htmlFor="phone" className="text-sm font-medium">Phone number</label>
          <div className="flex gap-2">
            <span className="flex h-12 items-center rounded-lg border border-slate-300 bg-slate-50 px-3 font-medium" aria-label="Country code">+254</span>
            <Input id="phone" className="h-12 text-lg tracking-wider" inputMode="numeric" maxLength={9} value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 9))} placeholder="7XX XXX XXX" />
          </div>
          <Button size="xl" type="submit" disabled={phone.length !== 9}>Send code</Button>
          <p className="text-xs text-slate-500">Logging in as {t.roles[role].toLowerCase()} {user.name}.</p>
        </form>
      )}
      {step === 'otp' && (
        <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); if (role === 'landlord') setStep('pin'); else finish(); }}>
          <h1 className="text-2xl font-bold">Enter the code</h1>
          <p className="text-slate-600">We sent a 6-digit code to {fmtPhone('+254' + phone)}.</p>
          <div className="flex justify-between gap-2" role="group" aria-label="6-digit code">
            {otp.map((v, i) => (
              <input key={i} ref={(el) => (refs.current[i] = el)} value={v} onChange={(e) => setDigit(i, e.target.value)} inputMode="numeric" autoComplete="one-time-code" aria-label={`Digit ${i + 1}`}
                onKeyDown={(e) => { if (e.key === 'Backspace' && !v && i > 0) refs.current[i - 1]?.focus(); }}
                className="h-14 w-11 rounded-lg border border-slate-300 text-center text-2xl font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand" />
            ))}
          </div>
          <p className="rounded-lg bg-brand-50 p-2 text-center text-sm text-brand-dark">Demo code: 123456 (any 6 digits work)</p>
          <Button size="xl" type="submit" disabled={!otpFull}>Continue</Button>
          <Button variant="link" disabled={timer > 0} onClick={() => setTimer(60)}>{timer > 0 ? `Resend code in ${timer} s` : 'Resend code'}</Button>
        </form>
      )}
      {step === 'pin' && <div className="flex flex-col items-center gap-2"><ShieldCheck className="h-8 w-8 text-brand" aria-hidden /><PinPad title="Enter your 4-digit PIN" onSuccess={finish} /></div>}
    </div>
  );
}

export function PrivacyNotice({ userId }: { userId: string }) {
  const accept = useStore((s) => s.acceptPrivacy);
  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto bg-white px-6 py-10">
      <ShieldCheck className="h-10 w-10 text-brand" aria-hidden />
      <h1 className="text-2xl font-bold">{t.privacy.title}</h1>
      <ul className="flex flex-col gap-3 text-slate-700">{t.privacy.body.map((p) => <li key={p} className="rounded-lg bg-slate-50 p-3">{p}</li>)}</ul>
      <p className="text-xs text-slate-500">Kenya Data Protection Act, 2019. Data controller: ROCK Holdings.</p>
      <Button size="xl" className="mt-auto" onClick={() => accept(userId)}>{t.privacy.accept}</Button>
    </div>
  );
}
