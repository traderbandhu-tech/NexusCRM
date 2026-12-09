export const leadStatuses = [
  "New",
  "Contacted",
  "Qualified",
  "Proposal",
  "Negotiation",
  "Won",
  "Lost",
] as const;

export type LeadStatus = (typeof leadStatuses)[number];

export const lostDealReasons = [
  "Price or budget",
  "Competitor selected",
  "Customer not interested",
  "Requirements mismatch",
  "No response",
  "Timing",
  "Other",
] as const;

export type LostDealReason = (typeof lostDealReasons)[number];

export interface Lead {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  source: string;
  status: LeadStatus;
  value: number;
  createdAt: string;
  updatedAt: string;
  probabilityOverride?: number;
  lossReason?: LostDealReason;
  lossNotes?: string;
}

export type PipelineActivityType =
  | "created"
  | "stage_changed"
  | "edited"
  | "value_changed"
  | "probability_changed"
  | "lost_reason_recorded"
  | "deleted"
  | "reminder_created"
  | "reminder_edited"
  | "reminder_completed"
  | "reminder_reopened"
  | "reminder_deleted";

export interface PipelineActivity {
  id: string;
  leadId: string;
  type: PipelineActivityType;
  timestamp: string;
  description: string;
  previousValue?: string | number;
  updatedValue?: string | number;
}

export type PipelineActivityInput = Omit<PipelineActivity, "id" | "timestamp">;

export interface Reminder {
  id: string;
  leadId: string;
  title: string;
  scheduledAt: string;
  notes?: string;
  completed: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ReminderInput = Pick<Reminder, "leadId" | "title" | "scheduledAt" | "notes">;
export type ReminderStatus = "Overdue" | "Due today" | "Upcoming" | "Completed";

export interface Customer {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  source: string;
  value: number;
  dealCount: number;
  createdAt: string;
  updatedAt: string;
}

export type LeadInput = Omit<Lead, "id" | "createdAt" | "updatedAt">;
