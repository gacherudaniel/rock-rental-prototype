import type { Cents, ISO } from './types';

/** Nairobi is UTC+3 all year. We shift by 3 h and read UTC fields, so output never depends on the browser's zone. */
export const EAT_OFFSET_MS = 3 * 60 * 60 * 1000;

function eatParts(iso: ISO) {
  const d = new Date(new Date(iso).getTime() + EAT_OFFSET_MS);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes(), dow: d.getUTCDay() };
}
const p2 = (n: number) => String(n).padStart(2, '0');

/** Build an ISO timestamp from Nairobi wall-clock time. */
export function eat(y: number, m: number, d: number, h = 0, mi = 0): ISO {
  return new Date(Date.UTC(y, m - 1, d, h, mi) - EAT_OFFSET_MS).toISOString();
}
export function fmtDate(iso: ISO | string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) { const [y, m, d] = iso.split('-'); return `${d}/${m}/${y}`; }
  const p = eatParts(iso); return `${p2(p.d)}/${p2(p.m)}/${p.y}`;
}
export function fmtTime(iso: ISO): string { const p = eatParts(iso); return `${p2(p.h)}:${p2(p.mi)}`; }
export function fmtDateTime(iso: ISO): string { return `${fmtDate(iso)} ${fmtTime(iso)}`; }
export function dateKey(iso: ISO): string { const p = eatParts(iso); return `${p.y}-${p2(p.m)}-${p2(p.d)}`; }
export function monthKey(iso: ISO): string { const p = eatParts(iso); return `${p.y}-${p2(p.m)}`; }
export function eatHour(iso: ISO) { return eatParts(iso); }

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export function monthLabel(key: string, short = false): string {
  const [y, m] = key.split('-').map(Number);
  const name = MONTHS[m - 1];
  return short ? `${name.slice(0, 3)} ${y}` : `${name} ${y}`;
}
export function addMonths(key: string, n: number): string {
  const [y, m] = key.split('-').map(Number);
  const t = y * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${p2((t % 12) + 1)}`;
}
export function daysInMonth(y: number, m: number) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }

/** "KES 12,500" — whole shillings, thousands separators, no decimals on screen. */
export function fmtKES(cents: Cents, opts: { sign?: boolean } = {}): string {
  const neg = cents < 0;
  const whole = Math.round(Math.abs(cents) / 100);
  const s = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${neg ? '−' : opts.sign ? '+' : ''}KES ${s}`;
}
export const kes = (shillings: number): Cents => Math.round(shillings * 100);

/** +254 7XX XXX XXX */
export function fmtPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  let local = digits;
  if (local.startsWith('254')) local = local.slice(3);
  if (local.startsWith('0')) local = local.slice(1);
  if (local.length !== 9) return raw;
  return `+254 ${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`;
}
export function telHref(raw: string) { return `tel:+254${raw.replace(/\D/g, '').replace(/^254/, '').replace(/^0/, '')}`; }

export function maskId(id?: string): string { if (!id) return '—'; return `•••• ${id.slice(-4)}`; }

export function relativeAge(fromIso: ISO, nowIso: ISO): string {
  const mins = Math.round((new Date(nowIso).getTime() - new Date(fromIso).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const h = Math.floor(mins / 60);
  if (h < 48) return `${h} h ago`;
  return `${Math.floor(h / 24)} days ago`;
}
export function durationText(ms: number): string {
  if (ms <= 0) return '0 h';
  const h = Math.floor(ms / 3600000);
  const d = Math.floor(h / 24);
  if (d > 0) return `${d} day${d === 1 ? '' : 's'} ${h % 24} h`;
  const m = Math.floor((ms % 3600000) / 60000);
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
}
