import * as React from 'react';
import * as D from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Portals into the closest phone frame when inside the mobile app, so dialogs stay inside the phone. */
export const PortalTarget = React.createContext<HTMLElement | null>(null);

export function Dialog({ open, onOpenChange, title, description, children, footer, className, wide }: {
  open: boolean; onOpenChange: (v: boolean) => void; title: string; description?: React.ReactNode; children?: React.ReactNode; footer?: React.ReactNode; className?: string; wide?: boolean;
}) {
  const container = React.useContext(PortalTarget);
  const inPhone = !!container;
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal container={container ?? undefined}>
        <D.Overlay className={cn('z-50 bg-slate-900/50', inPhone ? 'absolute inset-0' : 'fixed inset-0')} />
        <D.Content className={cn('z-50 flex max-h-[90%] flex-col rounded-2xl bg-white shadow-xl focus:outline-none',
          inPhone ? 'absolute inset-x-3 bottom-3 max-h-[85%]' : 'fixed left-1/2 top-1/2 w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2', !inPhone && (wide ? 'max-w-3xl' : 'max-w-lg'), className)}>
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 p-4">
            <div>
              <D.Title className="text-lg font-semibold text-slate-900">{title}</D.Title>
              {description ? <D.Description className="mt-1 text-sm text-slate-600">{description}</D.Description> : <D.Description className="sr-only">{title}</D.Description>}
            </div>
            <D.Close className="rounded-md p-1 text-slate-500 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand" aria-label="Close"><X className="h-5 w-5" /></D.Close>
          </div>
          <div className="overflow-y-auto p-4">{children}</div>
          {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 p-4">{footer}</div>}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

export function Sheet({ open, onOpenChange, title, children, side = 'right', description }: { open: boolean; onOpenChange: (v: boolean) => void; title: string; children: React.ReactNode; side?: 'right' | 'bottom'; description?: string }) {
  const container = React.useContext(PortalTarget);
  const pos = container ? 'absolute' : 'fixed';
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal container={container ?? undefined}>
        <D.Overlay className={cn(pos, 'inset-0 z-50 bg-slate-900/40')} />
        <D.Content className={cn(pos, 'z-50 flex flex-col bg-white shadow-xl focus:outline-none', side === 'right' ? 'inset-y-0 right-0 w-full max-w-xl' : 'inset-x-0 bottom-0 max-h-[85%] rounded-t-2xl')}>
          <div className="flex items-center justify-between border-b border-slate-100 p-4">
            <D.Title className="text-lg font-semibold">{title}</D.Title>
            <D.Description className="sr-only">{description ?? title}</D.Description>
            <D.Close className="rounded-md p-1 text-slate-500 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand" aria-label="Close"><X className="h-5 w-5" /></D.Close>
          </div>
          <div className="flex-1 overflow-y-auto p-4">{children}</div>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
