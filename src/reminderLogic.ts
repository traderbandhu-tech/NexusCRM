import type { Reminder, ReminderStatus } from "./types";

export function classifyReminder(reminder: Reminder, now: number): ReminderStatus {
  if (reminder.completed) return "Completed";

  const scheduled = new Date(reminder.scheduledAt);
  const today = new Date(now);
  if (scheduled.getTime() < now) return "Overdue";
  if (
    scheduled.getFullYear() === today.getFullYear() &&
    scheduled.getMonth() === today.getMonth() &&
    scheduled.getDate() === today.getDate()
  ) {
    return "Due today";
  }
  return "Upcoming";
}

export function toLocalDateTimeInput(timestamp: string): string {
  const date = new Date(timestamp);
  if (!Number.isFinite(date.getTime())) return "";
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 16);
}

export function parseReminderDateTime(localDateTime: string): string | null {
  if (!localDateTime.trim()) return null;
  const date = new Date(localDateTime);
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
}

export function formatReminderDateTime(timestamp: string): string {
  const date = new Date(timestamp);
  if (!Number.isFinite(date.getTime())) return "Invalid date";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}
