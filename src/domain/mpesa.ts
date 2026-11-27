import type { Cents, ISO, Payment } from './types';
import { eat } from './format';

export interface ParsedSms {
  code: string | null; amountCents: Cents | null; paidAt: ISO | null;
  receiver: string | null; account: string | null; confidence: number;
}

/** "a-12" → "A12": uppercase, strip spaces and punctuation. */
export function normaliseRef(ref: string): string {
  return (ref || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/**
 * Parse an M-Pesa paybill confirmation SMS, for example
 * "SL3XK7QW2D Confirmed. Ksh9,000.00 sent to ROCK HOLDINGS for account A12 on 3/12/26 at 9:41 AM New M-PESA balance is ...".
 * Returns confidence between 0 and 1; 0 means the text could not be read at all.
 */
export function parseMpesaSms(text: string): ParsedSms {
  const empty: ParsedSms = { code: null, amountCents: null, paidAt: null, receiver: null, account: null, confidence: 0 };
  if (!text || !text.trim()) return empty;
  const t = text.replace(/\s+/g, ' ').trim();

  const codeM = t.match(/\b([A-Z0-9]{10})\b\s+Confirmed/i);
  const amountM = t.match(/Ksh\s?([\d,]+(?:\.\d{1,2})?)/i);
  if (!codeM || !amountM) return empty;

  const code = codeM[1].toUpperCase();
  const amountCents = Math.round(parseFloat(amountM[1].replace(/,/g, '')) * 100);

  const recvM = t.match(/sent to (.+?) for account\s+([A-Za-z0-9-]+)/i);
  const receiver = recvM ? recvM[1].trim().toUpperCase() : null;
  const account = recvM ? normaliseRef(recvM[2]) : null;

  let paidAt: ISO | null = null;
  const dtM = t.match(/on (\d{1,2})\/(\d{1,2})\/(\d{2,4}) at (\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (dtM) {
    const d = +dtM[1], mo = +dtM[2];
    let y = +dtM[3]; if (y < 100) y += 2000;
    let h = +dtM[4]; const mi = +dtM[5];
    const ap = dtM[6]?.toUpperCase();
    if (ap === 'PM' && h < 12) h += 12;
    if (ap === 'AM' && h === 12) h = 0;
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31 && h < 24 && mi < 60) paidAt = eat(y, mo, d, h, mi);
  }
  const found = [receiver, account, paidAt].filter(Boolean).length;
  const confidence = Math.round(((2 + found) / 5) * 100) / 100;
  return { code, amountCents, paidAt, receiver, account, confidence };
}

/** True if this transaction code was already submitted (any status), case-insensitive. */
export function findDuplicate<T extends Pick<Payment, 'code'>>(code: string, payments: T[]): T | undefined {
  const c = code.trim().toUpperCase();
  return payments.find((p) => p.code.toUpperCase() === c);
}
export const isValidCode = (code: string) => /^[A-Z0-9]{10}$/i.test(code.trim());
