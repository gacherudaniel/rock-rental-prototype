import * as React from 'react';
import { ChevronDown, ChevronUp, ChevronsUpDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from './button';
import { Input } from './input';

export interface Column<T> { key: string; header: string; cell: (row: T) => React.ReactNode; sort?: (row: T) => string | number; className?: string; align?: 'right' }

/** Sortable, filterable, paginated table (25 per page) with a sticky header. */
export function DataTable<T>({ rows, columns, rowKey, onRowClick, filterText, pageSize = 25, empty, toolbar, selectedKey, initialSort, filterPlaceholder = 'Filter…' }: {
  rows: T[]; columns: Column<T>[]; rowKey: (r: T) => string; onRowClick?: (r: T) => void; filterText?: (r: T) => string; pageSize?: number;
  empty?: React.ReactNode; toolbar?: React.ReactNode; selectedKey?: string; initialSort?: { key: string; dir: 'asc' | 'desc' }; filterPlaceholder?: string;
}) {
  const [q, setQ] = React.useState('');
  const [sort, setSort] = React.useState(initialSort ?? null);
  const [page, setPage] = React.useState(0);
  const filtered = React.useMemo(() => {
    let xs = rows;
    if (q && filterText) { const s = q.toLowerCase(); xs = xs.filter((r) => filterText(r).toLowerCase().includes(s)); }
    if (sort) {
      const col = columns.find((c) => c.key === sort.key);
      if (col?.sort) xs = [...xs].sort((a, b) => { const x = col.sort!(a), y = col.sort!(b); const r = x < y ? -1 : x > y ? 1 : 0; return sort.dir === 'asc' ? r : -r; });
    }
    return xs;
  }, [rows, q, sort, columns, filterText]);
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const p = Math.min(page, pages - 1);
  const shown = filtered.slice(p * pageSize, (p + 1) * pageSize);
  return (
    <div className="flex flex-col gap-3">
      {(filterText || toolbar) && (
        <div className="flex flex-wrap items-center gap-2">
          {filterText && <Input aria-label="Filter rows" placeholder={filterPlaceholder} value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} className="h-9 max-w-xs" />}
          <div className="ml-auto flex flex-wrap gap-2">{toolbar}</div>
        </div>
      )}
      <div className="max-h-[70vh] overflow-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full border-collapse text-sm">
          <thead className="sticky top-0 z-10 bg-slate-50">
            <tr>
              {columns.map((c) => (
                <th key={c.key} scope="col" className={cn('border-b border-slate-200 px-3 py-2.5 text-left font-semibold text-slate-700 whitespace-nowrap', c.align === 'right' && 'text-right', c.className)}
                  aria-sort={sort?.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                  {c.sort ? (
                    <button className="inline-flex items-center gap-1 rounded hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand" onClick={() => setSort((s) => (s?.key === c.key ? { key: c.key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key: c.key, dir: 'asc' }))}>
                      {c.header}{sort?.key === c.key ? (sort.dir === 'asc' ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />) : <ChevronsUpDown className="h-3.5 w-3.5 text-slate-400" />}
                    </button>
                  ) : c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => {
              const k = rowKey(r);
              return (
                <tr key={k} onClick={onRowClick ? () => onRowClick(r) : undefined} tabIndex={onRowClick ? 0 : undefined}
                  onKeyDown={onRowClick ? (e) => { if (e.key === 'Enter') onRowClick(r); } : undefined}
                  className={cn('border-b border-slate-100 last:border-0', onRowClick && 'cursor-pointer hover:bg-slate-50 focus-visible:bg-brand-50 focus-visible:outline-none', selectedKey === k && 'bg-brand-50')}>
                  {columns.map((c) => <td key={c.key} className={cn('px-3 py-2.5 align-middle text-slate-800', c.align === 'right' && 'text-right tabular-nums', c.className)}>{c.cell(r)}</td>)}
                </tr>
              );
            })}
            {shown.length === 0 && <tr><td colSpan={columns.length} className="p-8 text-center text-slate-500">{empty ?? 'Nothing to show.'}</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between text-xs text-slate-600">
        <span>{filtered.length} row{filtered.length === 1 ? '' : 's'}{filtered.length > pageSize ? ` · page ${p + 1} of ${pages}` : ''}</span>
        {pages > 1 && <div className="flex gap-1"><Button size="sm" variant="outline" disabled={p === 0} onClick={() => setPage(p - 1)}>Previous</Button><Button size="sm" variant="outline" disabled={p >= pages - 1} onClick={() => setPage(p + 1)}>Next</Button></div>}
      </div>
    </div>
  );
}
