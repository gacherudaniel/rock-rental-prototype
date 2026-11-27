import type { ISO, Issue } from './types';

export const URGENT_SLA_HOURS = 4;
export const NORMAL_SLA_HOURS = 48;

/** 4 h for urgent water or security issues, 48 h otherwise. */
export function slaHours(issue: Pick<Issue, 'priority' | 'category'>, urgentHours = URGENT_SLA_HOURS, normalHours = NORMAL_SLA_HOURS): number {
  return issue.priority === 'Urgent' && (issue.category === 'Water' || issue.category === 'Security') ? urgentHours : normalHours;
}
export function slaDueAt(issue: Pick<Issue, 'priority' | 'category' | 'createdAt'>, urgentHours?: number, normalHours?: number): ISO {
  return new Date(new Date(issue.createdAt).getTime() + slaHours(issue, urgentHours, normalHours) * 3600000).toISOString();
}
export const isOpenStatus = (s: Issue['status']) => !['resolved', 'closed'].includes(s);
export function isBreached(issue: Issue, now: ISO, urgentHours?: number, normalHours?: number) {
  return isOpenStatus(issue.status) && new Date(slaDueAt(issue, urgentHours, normalHours)) <= new Date(now);
}
