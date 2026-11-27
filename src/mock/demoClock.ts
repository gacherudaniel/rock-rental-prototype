/**
 * The demo clock. Time only moves when the presenter uses Time travel; each jump runs the scheduled jobs
 * that a real backend would run (invoice run on the 1st, overdue notices on the 6th, SLA escalation,
 * auto-accepting readings and auto-closing resolved issues).
 */
import { addMonths, eat, eatHour, fmtDate, fmtKES, monthKey, monthLabel } from '@/domain/format';
import { balance, settle } from '@/domain/ledger';
import { kpis } from '@/domain/kpis';
import { slaDueAt } from '@/domain/sla';
import { arrearsList, ledgerFor, unitById, userById } from './selectors';
import { audit, billReading, createMonthlyInvoice, landlordIds, notify, sendSms, toast, type Draft } from './ops';

const H = 3600000;

function scheduledJobs(fromIso: string, toIso: string) {
  const jobs: { at: string; kind: 'invoice' | 'overdue'; month: string }[] = [];
  let m = monthKey(fromIso);
  for (let i = 0; i < 4; i++, m = addMonths(m, 1)) {
    const [y, mo] = m.split('-').map(Number);
    const run = eat(y, mo, 1, 0, 5), overdue = eat(y, mo, 6, 8, 0);
    if (run > fromIso && run <= toIso) jobs.push({ at: run, kind: 'invoice', month: m });
    if (overdue > fromIso && overdue <= toIso) jobs.push({ at: overdue, kind: 'overdue', month: m });
  }
  return jobs.sort((a, b) => a.at.localeCompare(b.at));
}

/** Continuous checks: run at every job point and at the end of the jump. */
function continuousChecks(d: Draft, at: string) {
  const prevNow = d.now; d.now = at;
  // Reserved tenancies become active on move-in day
  for (const t of d.tenancies) if (t.status === 'reserved' && t.moveIn <= at.slice(0, 10)) {
    t.status = 'active'; audit(d, 'System', 'Tenant moved in', unitById(d, t.unitId)!.code, 'Reserved', 'Active');
  }
  // SLA escalation
  for (const i of d.issues) {
    if (['resolved', 'closed'].includes(i.status) || i.escalatedAt) continue;
    const due = slaDueAt(i, d.settings.slaUrgentHours, d.settings.slaNormalHours);
    if (due <= at) {
      i.escalatedAt = due; i.escalationNotified = false;
      i.events.push({ at: due, by: 'System', type: 'Escalated to landlord', note: `Not resolved within ${i.priority === 'Urgent' && ['Water', 'Security'].includes(i.category) ? d.settings.slaUrgentHours : d.settings.slaNormalHours} h.` });
      audit(d, 'System', 'Issue escalated', i.code, i.status, 'Escalated', 'SLA breached');
    }
  }
  for (const i of d.issues) if (i.escalatedAt && i.escalationNotified === false) {
    i.escalationNotified = true;
    const where = i.unitId ? unitById(d, i.unitId)!.code : 'Common area';
    landlordIds(d).forEach((l) => notify(d, l, `Issue escalated: ${where}`, `${i.title} (${i.code}) passed its SLA.`, `/m/l/issues/${i.id}`));
    toast(d, 'warning', `Escalated to landlord: ${where}`, `${i.code} · ${i.title} (${i.priority}, ${i.category})`);
  }
  // Auto-accept readings
  for (const r of d.readings) if (r.status === 'pending' && !r.superseded && r.autoAcceptAt <= at) {
    r.status = 'accepted'; r.acceptedAt = r.autoAcceptAt; r.acceptedHow = 'auto'; billReading(d, r);
    const t = d.tenancies.find((x) => x.unitId === r.unitId && x.status === 'active');
    if (t) notify(d, t.tenantId, 'Water reading accepted', `Your reading ${r.current} was auto-accepted after ${d.settings.readingWindowDays} days.`);
    toast(d, 'info', `Reading auto-accepted: ${unitById(d, r.unitId)!.code}`, `${r.previous} → ${r.current}`);
    audit(d, 'System', 'Reading auto-accepted', `${unitById(d, r.unitId)!.code} ${monthLabel(r.round, true)}`, 'Pending', 'Accepted');
  }
  // Auto-close resolved issues after 3 days
  for (const i of d.issues) if (i.status === 'resolved' && i.resolvedAt && new Date(i.resolvedAt).getTime() + 3 * 24 * H <= new Date(at).getTime()) {
    i.status = 'closed'; i.closedAt = new Date(new Date(i.resolvedAt).getTime() + 3 * 24 * H).toISOString();
    i.events.push({ at: i.closedAt, by: 'System', type: 'Auto-closed', note: 'No response from tenant within 3 days.' });
    toast(d, 'info', `Issue auto-closed: ${i.code}`, i.title);
  }
  if (prevNow > at) d.now = prevNow;
}

function invoiceRun(d: Draft, month: string) {
  const created: string[] = []; let total = 0; const creditNotes: string[] = [];
  for (const t of d.tenancies.filter((x) => x.status === 'active')) {
    if (d.invoices.some((i) => i.tenancyId === t.id && i.month === month && i.kind === 'monthly')) continue;
    const before = settle(ledgerFor(d, t.id)).credit;
    const inv = createMonthlyInvoice(d, t.id, month);
    const amount = d.charges.filter((c) => c.invoiceId === inv.id).reduce((a, c) => a + c.amount, 0);
    total += amount; created.push(inv.id);
    const unit = unitById(d, t.unitId)!;
    if (before > 0) {
      inv.creditApplied = Math.min(before, amount);
      creditNotes.push(`${unit.code}'s ${fmtKES(inv.creditApplied)} credit applied`);
      audit(d, 'System', 'Credit applied', `${unit.code} · ${inv.number}`, undefined, fmtKES(inv.creditApplied), 'Overpayment held as credit');
    }
    const due = Math.max(0, balance(ledgerFor(d, t.id)));
    sendSms(d, t.tenantId, 'Invoice', `ROCK Apartments: ${monthLabel(month, true)} bill for ${unit.code} is ${fmtKES(amount)}. Balance due ${fmtKES(due)}. Pay to Paybill 123456, Account ${unit.code}.`);
    notify(d, t.tenantId, `${monthLabel(month)} invoice`, `Your invoice ${inv.number} is ready. Amount due ${fmtKES(due)}.`, '/m/t/statement');
  }
  d.health.lastInvoiceRun = d.now; d.health.lastInvoiceCount = created.length;
  d.health.jobs = d.health.jobs.map((j) => (j.name === 'Monthly invoice run' ? { ...j, lastRun: d.now, status: 'OK' } : j));
  audit(d, 'System', 'Invoice run', monthLabel(month), undefined, `${created.length} invoices · ${fmtKES(total)}`);
  landlordIds(d).forEach((l) => notify(d, l, `${monthLabel(month)} invoices created`, `${created.length} invoices, ${fmtKES(total)}. ${creditNotes.join('; ')}`));
  toast(d, 'success', `Push to Mary: ${monthLabel(month)} invoices created`, `${created.length} invoices · ${fmtKES(total)}${creditNotes.length ? ` · ${creditNotes.join('; ')}` : ''}`);
}

function overdueRun(d: Draft, month: string, showPreview: boolean) {
  let first = '';
  const list = d.tenancies.filter((t) => t.status === 'active').map((t) => ({ t, bal: balance(ledgerFor(d, t.id)) })).filter((x) => x.bal > 0);
  for (const { t, bal } of list) {
    const unit = unitById(d, t.unitId)!; const u = userById(d, t.tenantId)!;
    const text = `ROCK Apartments: ${u.name.split(' ')[0]}, ${unit.code} has ${fmtKES(bal)} overdue since ${fmtDate(`${month}-06`)}. Pay to Paybill 123456, Account ${unit.code}.`;
    if (!first) first = text;
    sendSms(d, t.tenantId, 'Overdue notice', text);
    notify(d, t.tenantId, 'Rent overdue', text);
  }
  // Monthly summary for the previous month
  const prev = addMonths(month, -1);
  const k = kpis(d, 'prop-rock', prev);
  const arrears = arrearsList(d, month);
  const smsText = `ROCK Apartments ${monthLabel(prev, true)}: collected ${fmtKES(k.collected)} of ${fmtKES(k.expected)} (${k.rate}%). ${list.length} tenants overdue.`;
  const email = [
    `Subject: ROCK Apartments — ${monthLabel(prev)} summary`, '',
    `Expected: ${fmtKES(k.expected)}`, `Collected: ${fmtKES(k.collected)}`, `Outstanding: ${fmtKES(k.outstanding)}`, `Collection rate: ${k.rate}%`, '',
    `Overdue notices sent today: ${list.length}`,
    `Arrears more than 1 month: ${arrears.length ? arrears.map((a) => `${a.unit.code} (${fmtKES(a.arrears)})`).join(', ') : 'none'}`,
    `Open issues: ${d.issues.filter((i) => !['resolved', 'closed'].includes(i.status)).length}`,
  ].join('\n');
  landlordIds(d).forEach((l) => { sendSms(d, l, 'Monthly summary', smsText); notify(d, l, `${monthLabel(prev)} summary`, smsText); });
  d.health.jobs = d.health.jobs.map((j) => (j.name === 'Overdue notices' || j.name === 'Monthly summary' ? { ...j, lastRun: d.now, status: 'OK' } : j));
  audit(d, 'System', 'Overdue notices sent', monthLabel(month), undefined, `${list.length} SMS`);
  toast(d, 'info', `Overdue notices sent: ${list.length} SMS`, `${monthLabel(prev)} summary emailed to Mary`, showPreview ? { title: `${monthLabel(prev)} summary and overdue notices`, sms: first, email } : undefined);
}

export function advanceClock(d: Draft, toIso: string) {
  const from = d.now;
  if (toIso <= from) return;
  const jobs = scheduledJobs(from, toIso);
  jobs.forEach((job, i) => {
    continuousChecks(d, job.at);
    d.now = job.at;
    if (job.kind === 'invoice') invoiceRun(d, job.month); else overdueRun(d, job.month, i === jobs.length - 1);
  });
  continuousChecks(d, toIso);
  d.now = toIso;
}
export const plusHours = (iso: string, h: number) => new Date(new Date(iso).getTime() + h * H).toISOString();
export { eatHour };
