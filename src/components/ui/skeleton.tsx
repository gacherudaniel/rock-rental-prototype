import * as React from 'react';
import { cn } from '@/lib/utils';
export const Skeleton = ({ className }: { className?: string }) => <div className={cn('animate-pulse rounded-lg bg-slate-200/80', className)} aria-hidden />;
/** Simulates 300–600 ms network latency so skeleton loaders are visible in the demo. */
export function useFakeLoading(dep?: unknown) {
  const [loading, setLoading] = React.useState(true);
  React.useEffect(() => { setLoading(true); const t = setTimeout(() => setLoading(false), 300 + Math.floor(Math.random() * 300)); return () => clearTimeout(t); }, [dep]);
  return loading;
}
export function PageSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-8 w-1/3" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24" />)}</div>
      <Skeleton className="h-48" /><Skeleton className="h-32" />
    </div>
  );
}
