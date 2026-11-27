import * as React from 'react';
import { cn } from '@/lib/utils';
const base = 'flex w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base md:text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-70';
const isoToDmy = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? `${v.slice(8)}/${v.slice(5, 7)}/${v.slice(0, 4)}` : v);
/** Kenyan formats regardless of browser locale: dates as DD/MM/YYYY, times as 24-hour HH:MM. */
function LocalFormatInput({ type, value, onChange, className, ...p }: React.InputHTMLAttributes<HTMLInputElement>) {
  const isDate = type === 'date';
  const toText = (v: unknown) => (isDate ? isoToDmy(String(v ?? '')) : String(v ?? ''));
  const [text, setText] = React.useState(toText(value));
  React.useEffect(() => { setText(toText(value)); }, [value]); // eslint-disable-line
  const handle = (raw: string) => {
    let t = raw.replace(isDate ? /[^\d/]/g : /[^\d:]/g, '');
    if (isDate && /^\d{2}$|^\d{2}\/\d{2}$/.test(t) && raw.length > text.length) t += '/';
    if (!isDate && /^\d{2}$/.test(t) && raw.length > text.length) t += ':';
    t = t.slice(0, isDate ? 10 : 5);
    setText(t);
    const m = isDate ? t.match(/^(\d{2})\/(\d{2})\/(\d{4})$/) : t.match(/^([01]\d|2[0-3]):([0-5]\d)$/);
    if (m && onChange) {
      const v = isDate ? `${m[3]}-${m[2]}-${m[1]}` : t;
      if (isDate && (+m[2] < 1 || +m[2] > 12 || +m[1] < 1 || +m[1] > 31)) return;
      onChange({ target: { value: v } } as React.ChangeEvent<HTMLInputElement>);
    }
  };
  return <input {...p} type="text" inputMode="numeric" placeholder={isDate ? 'DD/MM/YYYY' : 'HH:MM'} value={text} onChange={(e) => handle(e.target.value)} className={cn(base, 'h-11 tabular-nums', className)} />;
}
export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, ref) =>
  p.type === 'date' || p.type === 'time' ? <LocalFormatInput className={className} {...p} /> : <input ref={ref} className={cn(base, 'h-11', className)} {...p} />);
Input.displayName = 'Input';
export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...p }, ref) => <textarea ref={ref} className={cn(base, 'min-h-[96px]', className)} {...p} />);
Textarea.displayName = 'Textarea';
export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(({ className, ...p }, ref) => <select ref={ref} className={cn(base, 'h-11 pr-8', className)} {...p} />);
Select.displayName = 'Select';
export function Label({ className, ...p }: React.LabelHTMLAttributes<HTMLLabelElement>) { return <label className={cn('text-sm font-medium text-slate-700', className)} {...p} />; }
export function Field({ label, hint, error, children, htmlFor }: { label: string; hint?: string; error?: string; children: React.ReactNode; htmlFor?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint && !error && <p className="text-xs text-slate-500">{hint}</p>}
      {error && <p className="text-xs text-red-700" role="alert">{error}</p>}
    </div>
  );
}
export function Checkbox({ label, checked, onChange, id, disabled }: { label: React.ReactNode; checked: boolean; onChange: (v: boolean) => void; id: string; disabled?: boolean }) {
  return (
    <label htmlFor={id} className={cn('flex items-start gap-3 rounded-lg p-1 text-sm text-slate-800', disabled ? 'opacity-60' : 'cursor-pointer')}>
      <input id={id} type="checkbox" className="mt-0.5 h-5 w-5 rounded border-slate-400 accent-[#0F766E]" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}
export function Switch({ checked, onChange, label, id, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; id: string; disabled?: boolean }) {
  return (
    <button id={id} type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)}
      className={cn('relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:opacity-50', checked ? 'bg-brand' : 'bg-slate-300')}>
      <span className={cn('inline-block h-5 w-5 rounded-full bg-white shadow transition-transform', checked ? 'translate-x-6' : 'translate-x-1')} />
    </button>
  );
}
