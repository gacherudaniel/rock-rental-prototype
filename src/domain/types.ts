// Core domain types. All money is integer cents (KES × 100). All timestamps are ISO strings (UTC);
// they are always displayed in Africa/Nairobi time (EAT, UTC+3, no daylight saving).

export type Cents = number;
export type ISO = string;
export type Role = 'tenant' | 'caretaker' | 'landlord' | 'admin';

export interface Org { id: string; name: string; active: boolean }
export interface Property {
  id: string; orgId: string; name: string; city: string; active: boolean;
  paybill: string; bank: string; accountName: string;
}
export interface User {
  id: string; name: string; phone: string; roles: Role[];
  idNumber?: string; pin?: string; email?: string;
}
export interface Membership { userId: string; propertyId: string; role: Role }

export interface RentRate { amount: Cents; effectiveFrom: string; reason: string; by: string; at: ISO }
export interface Unit {
  id: string; propertyId: string; code: string; type: 'Bedsitter' | 'One-bedroom';
  floor: string; rentHistory: RentRate[];
}

export type TenancyStatus = 'active' | 'pending' | 'reserved' | 'ended' | 'rejected';
export interface Tenancy {
  id: string; unitId: string; tenantId: string; status: TenancyStatus;
  moveIn: string; moveOut?: string; deposit: Cents; createdBy: string; createdAt: ISO;
  approvedBy?: string; approvedAt?: ISO; noticeGivenAt?: ISO; noticeMoveOut?: string;
  rejectReason?: string; settlement?: Settlement;
}
export interface Settlement {
  moveOut: string; finalReading?: number; deductions: { label: string; amount: Cents }[];
  deposit: Cents; outstanding: Cents; credit: Cents; refund: Cents; at: ISO;
}

export interface Invoice {
  id: string; number: string; tenancyId: string; unitId: string; month: string; // YYYY-MM
  issuedAt: ISO; dueAt: ISO; kind: 'monthly' | 'move-in' | 'final'; creditApplied?: Cents;
}

export type ChargeCategory = 'water' | 'garbage' | 'other' | 'deposit' | 'rent' | 'reversal' | 'penalty';
export interface Charge {
  id: string; tenancyId: string; invoiceId: string | null; date: ISO;
  category: ChargeCategory; amount: Cents; description: string; reason?: string; by?: string;
  readingId?: string; reversalOfPaymentId?: string;
}
export interface Credit {
  id: string; tenancyId: string; date: ISO; kind: 'credit-note' | 'waiver' | 'deposit-applied';
  amount: Cents; reason: string; by: string; invoiceId?: string;
}

export type PaymentStatus = 'submitted' | 'verified' | 'rejected';
export interface Allocation { chargeId: string; label: string; amount: Cents }
export interface Payment {
  id: string; tenancyId: string; unitId: string; code: string; amount: Cents; paidAt: ISO;
  receiver: string; account: string; method: 'M-Pesa paybill' | 'Bank';
  status: PaymentStatus; submittedAt: ISO; submittedBy: string; smsText?: string; flags: string[];
  verifiedAt?: ISO; verifiedBy?: string; statementRef?: string;
  rejectedAt?: ISO; rejectReason?: string; rejectNote?: string;
  correctedFrom?: Cents; correctionReason?: string;
  receiptNo?: string; allocations?: Allocation[]; creditAfter?: Cents; balanceAfter?: Cents;
  reversed?: { at: ISO; by: string; reason: string; chargeId: string };
}

export type IssueCategory = 'Water' | 'Electricity' | 'Plumbing' | 'Security' | 'Garbage' | 'Repairs' | 'Other';
export type IssueStatus = 'open' | 'acknowledged' | 'in_progress' | 'waiting' | 'resolved' | 'closed' | 'reopened';
export interface IssueEvent { at: ISO; by: string; type: string; note?: string; photo?: string }
export interface Issue {
  id: string; code: string; propertyId: string; unitId: string | null; category: IssueCategory;
  priority: 'Urgent' | 'Normal'; title: string; description: string; photos: string[];
  status: IssueStatus; createdAt: ISO; createdBy: string; escalatedAt?: ISO; escalationNotified?: boolean;
  resolvedAt?: ISO; closedAt?: ISO; reopenCount: number; plusOnes: string[]; events: IssueEvent[];
}

export type ReadingStatus = 'pending' | 'accepted' | 'disputed' | 'reread';
export interface MeterReading {
  id: string; unitId: string; round: string; // billing month YYYY-MM
  previous: number; current: number; capturedAt: ISO; capturedBy: string; photo?: string;
  meterReplaced?: boolean; status: ReadingStatus; autoAcceptAt: ISO; acceptedAt?: ISO;
  acceptedHow?: 'tenant' | 'auto' | 'landlord'; disputeNote?: string; resolution?: string;
  billedChargeId?: string; superseded?: boolean;
}

export interface Announcement {
  id: string; propertyId: string; title: string; body: string; at: ISO; by: string;
  urgent: boolean; audience: string; smsCount: number;
}
export interface Notification { id: string; userId: string; at: ISO; title: string; body: string; read: boolean; link?: string }
export interface Sms { id: string; to: string; phone: string; at: ISO; text: string; kind: string }
export interface AuditEntry { id: string; at: ISO; actor: string; action: string; record: string; before?: string; after?: string; reason?: string }

export interface ChargeType { id: string; name: string; rate: Cents; per: string; versions: { rate: Cents; effectiveFrom: string; reason: string; at: ISO; by: string }[] }
export interface Settings {
  dueDay: number; graceDay: number; latePenalty: boolean; slaNormalHours: number; slaUrgentHours: number; readingWindowDays: number;
}
