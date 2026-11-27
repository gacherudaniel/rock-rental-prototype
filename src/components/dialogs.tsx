import * as React from 'react';
import { Fingerprint, Printer } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog } from './ui/dialog';
import { Button } from './ui/button';
import { useStore } from '@/mock/store';
import { cn } from '@/lib/utils';

export function ConfirmDialog({ open, onOpenChange, title, body, confirmLabel = 'Confirm', onConfirm, destructive, children, disabled }: {
  open: boolean; onOpenChange: (v: boolean) => void; title: string; body?: React.ReactNode; confirmLabel?: string; onConfirm: () => void; destructive?: boolean; children?: React.ReactNode; disabled?: boolean;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={title} description={body}
      footer={<><Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button variant={destructive ? 'destructive' : 'default'} disabled={disabled} onClick={onConfirm}>{confirmLabel}</Button></>}>
      {children}
    </Dialog>
  );
}

/** 4-digit PIN pad. Demo PIN 1234; "Use fingerprint" always succeeds. */
export function PinPad({ onSuccess, title = 'Enter your PIN', hint = 'Demo PIN: 1234' }: { onSuccess: () => void; title?: string; hint?: string }) {
  const [pin, setPin] = React.useState('');
  const [error, setError] = React.useState('');
  const press = (k: string) => {
    setError('');
    const next = (pin + k).slice(0, 4); setPin(next);
    if (next.length === 4) {
      if (next === '1234') { setTimeout(onSuccess, 120); } else { setError('Wrong PIN. Try again.'); setTimeout(() => setPin(''), 300); }
    }
  };
  return (
    <div className="flex flex-col items-center gap-4">
      <p className="font-semibold text-slate-900">{title}</p>
      <div className="flex gap-3" aria-label={`${pin.length} of 4 digits entered`}>
        {[0, 1, 2, 3].map((i) => <span key={i} className={cn('h-4 w-4 rounded-full border-2 border-brand', i < pin.length && 'bg-brand')} />)}
      </div>
      {error ? <p className="text-sm text-red-700" role="alert">{error}</p> : <p className="text-xs text-slate-500">{hint}</p>}
      <div className="grid grid-cols-3 gap-3">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((k) => <Button key={k} variant="outline" className="h-14 w-16 text-xl" onClick={() => press(k)}>{k}</Button>)}
        <Button variant="ghost" className="h-14 w-16" aria-label="Use fingerprint" onClick={onSuccess}><Fingerprint className="!h-6 !w-6" /></Button>
        <Button variant="outline" className="h-14 w-16 text-xl" onClick={() => press('0')}>0</Button>
        <Button variant="ghost" className="h-14 w-16" onClick={() => setPin(pin.slice(0, -1))}>Del</Button>
      </div>
      <Button variant="link" onClick={onSuccess}><Fingerprint />Use fingerprint</Button>
    </div>
  );
}

/** Ask for the PIN at most once every 10 minutes before a financial action. */
export function usePinGate() {
  const pinOkUntil = useStore((s) => s.pinOkUntil);
  const markPinOk = useStore((s) => s.markPinOk);
  const [pending, setPending] = React.useState<null | (() => void)>(null);
  const run = (fn: () => void) => { if (pinOkUntil > Date.now()) fn(); else setPending(() => fn); };
  const dialog = (
    <Dialog open={!!pending} onOpenChange={(v) => !v && setPending(null)} title="Confirm it's you" description="Financial actions need your PIN once every 10 minutes.">
      <PinPad onSuccess={() => { markPinOk(); const fn = pending; setPending(null); fn?.(); }} />
    </Dialog>
  );
  return { run, dialog, needsPin: pinOkUntil <= Date.now() };
}

/** Print-styled preview. "Download PDF" opens the browser print dialog (Save as PDF). */
export function PrintPreview({ open, onOpenChange, title, children }: { open: boolean; onOpenChange: (v: boolean) => void; title: string; children: React.ReactNode }) {
  const doPrint = () => {
    try {
      document.body.classList.add('printing');
      window.print();
      toast.success('PDF downloaded', { description: 'Choose "Save as PDF" in the print dialog.' });
    } catch { toast.error('Printing is blocked in this viewer'); }
    finally { setTimeout(() => document.body.classList.remove('printing'), 500); }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={title} wide description="Printable preview"
      footer={<><Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button><Button onClick={doPrint}><Printer />Print / Save as PDF</Button></>}>
      <div className="print-area mx-auto max-w-2xl rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-900">{children}</div>
    </Dialog>
  );
}
