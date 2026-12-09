import type { Lead, PipelineActivity, Reminder } from "./types";

const STORAGE_KEY = "nexuscrm.leads.v1";
const ACTIVITY_STORAGE_KEY = "nexuscrm.pipeline-activity.v1";
const REMINDER_STORAGE_KEY = "nexuscrm.reminders.v1";

export const sampleLeads: Lead[] = [
  {
    id: "lead-1",
    name: "Aarav Mehta",
    company: "Bluebird Technologies",
    email: "aarav.mehta@bluebirdtech.in",
    phone: "+91 98765 43210",
    source: "Website",
    status: "Qualified",
    value: 850000,
    createdAt: "2026-11-28T09:30:00.000Z",
    updatedAt: "2026-11-28T09:30:00.000Z",
  },
  {
    id: "lead-2",
    name: "Priya Nair",
    company: "Northstar Retail",
    email: "priya.nair@northstar.in",
    phone: "+91 98450 12345",
    source: "Referral",
    status: "Proposal",
    value: 1240000,
    createdAt: "2026-11-26T11:15:00.000Z",
    updatedAt: "2026-11-29T08:20:00.000Z",
  },
  {
    id: "lead-3",
    name: "Rohan Kapoor",
    company: "Elevate Learning",
    email: "rohan@elevatelearning.in",
    phone: "+91 98100 45678",
    source: "LinkedIn",
    status: "Contacted",
    value: 560000,
    createdAt: "2026-11-24T07:45:00.000Z",
    updatedAt: "2026-11-24T07:45:00.000Z",
  },
  {
    id: "lead-4",
    name: "Ananya Iyer",
    company: "Verdant Energy",
    email: "ananya.iyer@verdantenergy.in",
    phone: "+91 98401 76543",
    source: "Event",
    status: "Won",
    value: 2100000,
    createdAt: "2026-11-20T10:00:00.000Z",
    updatedAt: "2026-11-27T13:40:00.000Z",
  },
  {
    id: "lead-5",
    name: "Kabir Shah",
    company: "Finwise Partners",
    email: "kabir.shah@finwise.in",
    phone: "+91 98200 34567",
    source: "Website",
    status: "New",
    value: 430000,
    createdAt: "2026-11-18T06:25:00.000Z",
    updatedAt: "2026-11-18T06:25:00.000Z",
  },
  {
    id: "lead-6",
    name: "Meera Desai",
    company: "Cloudline Systems",
    email: "meera.desai@cloudline.in",
    phone: "+91 98980 11223",
    source: "Partner",
    status: "Negotiation",
    value: 1750000,
    createdAt: "2026-11-15T12:10:00.000Z",
    updatedAt: "2026-11-30T09:00:00.000Z",
  },
  {
    id: "lead-7",
    name: "Vikram Rao",
    company: "Copper & Co.",
    email: "vikram.rao@copperco.in",
    phone: "+91 94480 76543",
    source: "Referral",
    status: "Lost",
    value: 320000,
    createdAt: "2026-11-12T08:55:00.000Z",
    updatedAt: "2026-11-21T14:15:00.000Z",
  },
  {
    id: "lead-8",
    name: "Ishita Banerjee",
    company: "Mosaic Health",
    email: "ishita@mosaichealth.in",
    phone: "+91 98300 54321",
    source: "LinkedIn",
    status: "Qualified",
    value: 980000,
    createdAt: "2026-11-10T09:05:00.000Z",
    updatedAt: "2026-11-10T09:05:00.000Z",
  },
];

function isLead(value: unknown): value is Lead {
  if (typeof value !== "object" || value === null) return false;
  const lead = value as Record<string, unknown>;
  return (
    typeof lead.id === "string" &&
    typeof lead.name === "string" &&
    typeof lead.company === "string" &&
    typeof lead.email === "string" &&
    typeof lead.phone === "string" &&
    typeof lead.source === "string" &&
    typeof lead.status === "string" &&
    typeof lead.value === "number" &&
    typeof lead.createdAt === "string" &&
    typeof lead.updatedAt === "string"
  );
}

export function loadLeads(): { leads: Lead[]; error: string | null } {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === null) return { leads: sampleLeads, error: null };

    const parsed: unknown = JSON.parse(saved);
    if (!Array.isArray(parsed) || !parsed.every(isLead)) {
      return {
        leads: sampleLeads,
        error: "Saved lead data could not be read. Sample leads are shown instead.",
      };
    }

    return { leads: parsed, error: null };
  } catch {
    return {
      leads: sampleLeads,
      error: "Saved lead data could not be read. Sample leads are shown instead.",
    };
  }
}

export function saveLeads(leads: Lead[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(leads));
}

function isPipelineActivity(value: unknown): value is PipelineActivity {
  if (typeof value !== "object" || value === null) return false;
  const event = value as Record<string, unknown>;
  return (
    typeof event.id === "string" &&
    typeof event.leadId === "string" &&
    typeof event.type === "string" &&
    typeof event.timestamp === "string" &&
    typeof event.description === "string"
  );
}

export function loadPipelineActivity(): { events: PipelineActivity[]; error: string | null } {
  try {
    const saved = localStorage.getItem(ACTIVITY_STORAGE_KEY);
    if (saved === null) return { events: [], error: null };
    const parsed: unknown = JSON.parse(saved);
    if (!Array.isArray(parsed) || !parsed.every(isPipelineActivity)) {
      return { events: [], error: "Saved pipeline activity could not be read. New activity will still be recorded." };
    }
    return { events: parsed, error: null };
  } catch {
    return { events: [], error: "Saved pipeline activity could not be read. New activity will still be recorded." };
  }
}

export function savePipelineActivity(events: PipelineActivity[]): void {
  const uniqueEvents = [...new Map(events.map((event) => [event.id, event])).values()];
  localStorage.setItem(ACTIVITY_STORAGE_KEY, JSON.stringify(uniqueEvents));
}

export function restorePipelineActivityStorageValue(value: string | null): void {
  if (value === null) {
    localStorage.removeItem(ACTIVITY_STORAGE_KEY);
  } else {
    localStorage.setItem(ACTIVITY_STORAGE_KEY, value);
  }
}

export function getPipelineActivityStorageValue(): string | null {
  return localStorage.getItem(ACTIVITY_STORAGE_KEY);
}

function isReminder(value: unknown): value is Reminder {
  if (typeof value !== "object" || value === null) return false;
  const reminder = value as Record<string, unknown>;
  return (
    typeof reminder.id === "string" &&
    typeof reminder.leadId === "string" &&
    typeof reminder.title === "string" &&
    reminder.title.trim().length > 0 &&
    typeof reminder.scheduledAt === "string" &&
    Number.isFinite(Date.parse(reminder.scheduledAt)) &&
    (reminder.notes === undefined || typeof reminder.notes === "string") &&
    typeof reminder.completed === "boolean" &&
    typeof reminder.createdAt === "string" &&
    Number.isFinite(Date.parse(reminder.createdAt)) &&
    typeof reminder.updatedAt === "string" &&
    Number.isFinite(Date.parse(reminder.updatedAt))
  );
}

export function loadReminders(): { reminders: Reminder[]; error: string | null } {
  try {
    const saved = localStorage.getItem(REMINDER_STORAGE_KEY);
    if (saved === null) return { reminders: [], error: null };
    const parsed: unknown = JSON.parse(saved);
    if (!Array.isArray(parsed) || !parsed.every(isReminder)) {
      return {
        reminders: [],
        error: "Saved follow-up data could not be read. New reminders can still be created.",
      };
    }
    const uniqueReminders = [...new Map(parsed.map((reminder) => [reminder.id, reminder])).values()];
    return { reminders: uniqueReminders, error: null };
  } catch {
    return {
      reminders: [],
      error: "Saved follow-up data could not be read. New reminders can still be created.",
    };
  }
}

export function saveReminders(reminders: Reminder[]): void {
  const uniqueReminders = [...new Map(reminders.map((reminder) => [reminder.id, reminder])).values()];
  localStorage.setItem(REMINDER_STORAGE_KEY, JSON.stringify(uniqueReminders));
}

export function getReminderStorageValue(): string | null {
  return localStorage.getItem(REMINDER_STORAGE_KEY);
}

export function restoreReminderStorageValue(value: string | null): void {
  if (value === null) {
    localStorage.removeItem(REMINDER_STORAGE_KEY);
  } else {
    localStorage.setItem(REMINDER_STORAGE_KEY, value);
  }
}
