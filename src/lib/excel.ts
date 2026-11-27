import * as XLSX from 'xlsx';
import { toast } from 'sonner';

export type Cell = string | number | null | undefined;
/** Builds a real .xlsx client-side with SheetJS. Money columns are exported as whole KES numbers so totals can be checked. */
export function exportXlsx(filename: string, sheet: string, header: string[], rows: Cell[][], totals?: Cell[]) {
  const aoa: Cell[][] = [header, ...rows];
  if (totals) aoa.push(totals);
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = header.map((h, i) => ({ wch: Math.max(h.length, ...rows.slice(0, 50).map((r) => String(r[i] ?? '').length)) + 2 }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheet.slice(0, 31));
  try {
    XLSX.writeFile(wb, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
    toast.success('Excel downloaded', { description: `${filename} · ${rows.length} rows` });
  } catch {
    toast.error('Download blocked in this viewer', { description: 'Run the project locally to download Excel files.' });
  }
}
export const wholeKes = (cents: number) => Math.round(cents / 100);
