import * as React from 'react';
import * as T from '@radix-ui/react-tooltip';
export const TooltipProvider = T.Provider;
export function Tooltip({ content, children }: { content: React.ReactNode; children: React.ReactNode }) {
  return (
    <T.Root delayDuration={150}>
      <T.Trigger asChild>{children}</T.Trigger>
      <T.Portal>
        <T.Content sideOffset={6} className="z-[100] max-w-xs rounded-md bg-slate-900 px-2.5 py-1.5 text-xs text-white shadow">{content}<T.Arrow className="fill-slate-900" /></T.Content>
      </T.Portal>
    </T.Root>
  );
}
