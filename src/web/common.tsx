import * as React from 'react';
import { PageSkeleton, useFakeLoading } from '@/components/ui/skeleton';
export function Page({ title, subtitle, actions, children, loadingKey }: { title: string; subtitle?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; loadingKey?: string }) {
  const loading = useFakeLoading(loadingKey ?? title);
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>{subtitle && <p className="mt-1 text-sm text-slate-600">{subtitle}</p>}</div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      {loading ? <PageSkeleton /> : children}
    </div>
  );
}
