import * as React from 'react';
import * as M from '@radix-ui/react-dropdown-menu';
import { cn } from '@/lib/utils';
export function DropdownMenu({ trigger, items, align = 'end' }: { trigger: React.ReactNode; items: ({ label: React.ReactNode; onSelect?: () => void; disabled?: boolean } | 'sep')[]; align?: 'start' | 'end' }) {
  return (
    <M.Root>
      <M.Trigger asChild>{trigger}</M.Trigger>
      <M.Portal>
        <M.Content align={align} sideOffset={6} className="z-[60] min-w-[200px] rounded-lg border border-slate-200 bg-white p-1 shadow-lg">
          {items.map((it, i) => it === 'sep' ? <M.Separator key={i} className="my-1 h-px bg-slate-100" /> : (
            <M.Item key={i} disabled={it.disabled} onSelect={it.onSelect} className={cn('flex cursor-pointer select-none items-center gap-2 rounded-md px-2.5 py-2 text-sm text-slate-700 outline-none data-[highlighted]:bg-slate-100 data-[disabled]:cursor-default data-[disabled]:opacity-50')}>{it.label}</M.Item>
          ))}
        </M.Content>
      </M.Portal>
    </M.Root>
  );
}
