import * as React from 'react';
import { cn } from '@/lib/utils';
const variants = {
  default: 'bg-slate-100 text-slate-700 border-slate-200', brand: 'bg-brand-50 text-brand-dark border-brand-light',
  green: 'bg-green-50 text-green-800 border-green-200', amber: 'bg-amber-50 text-amber-800 border-amber-200',
  red: 'bg-red-50 text-red-800 border-red-200', blue: 'bg-white text-blue-700 border-blue-600', grey: 'bg-slate-100 text-slate-600 border-slate-300',
} as const;
export function Badge({ className, variant = 'default', ...p }: React.HTMLAttributes<HTMLSpanElement> & { variant?: keyof typeof variants }) {
  return <span className={cn('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap [&_svg]:size-3.5', variants[variant], className)} {...p} />;
}
