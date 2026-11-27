import * as T from '@radix-ui/react-tabs';
export function Tabs({ value, onValueChange, tabs, className }: { value: string; onValueChange: (v: string) => void; tabs: { value: string; label: string; count?: number }[]; className?: string }) {
  return (
    <T.Root value={value} onValueChange={onValueChange} className={className}>
      <T.List className="inline-flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1" aria-label="Tabs">
        {tabs.map((t) => (
          <T.Trigger key={t.value} value={t.value} className="rounded-md px-3 py-1.5 text-sm font-medium text-slate-600 data-[state=active]:bg-white data-[state=active]:text-slate-900 data-[state=active]:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
            {t.label}{t.count !== undefined && <span className="ml-1.5 rounded-full bg-slate-200 px-1.5 text-xs tabular-nums">{t.count}</span>}
          </T.Trigger>
        ))}
      </T.List>
    </T.Root>
  );
}
