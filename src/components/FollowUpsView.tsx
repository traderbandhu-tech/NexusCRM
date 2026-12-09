import { useMemo, useState } from "react";
import { CalendarClock, Check, Pencil, Plus, RotateCcw, Search, Trash2 } from "lucide-react";
import { classifyReminder, formatReminderDateTime } from "../reminderLogic";
import type { Lead, Reminder, ReminderStatus } from "../types";

type ReminderFilter = "All statuses" | ReminderStatus;

interface FollowUpsViewProps {
  reminders: Reminder[];
  leads: Lead[];
  now: number;
  onCreate: () => void;
  onEdit: (reminder: Reminder) => void;
  onToggleComplete: (reminder: Reminder) => void;
  onDelete: (reminder: Reminder) => void;
}

const reminderStatuses: ReminderStatus[] = ["Overdue", "Due today", "Upcoming", "Completed"];

function statusClass(status: ReminderStatus): string {
  return `reminder-status-${status.toLowerCase().replace(" ", "-")}`;
}

export default function FollowUpsView({
  reminders,
  leads,
  now,
  onCreate,
  onEdit,
  onToggleComplete,
  onDelete,
}: FollowUpsViewProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<ReminderFilter>("All statuses");
  const leadById = useMemo(() => new Map(leads.map((lead) => [lead.id, lead])), [leads]);
  const classified = useMemo(
    () => reminders
      .filter((reminder) => leadById.has(reminder.leadId))
      .map((reminder) => ({ reminder, status: classifyReminder(reminder, now) }))
      .sort((a, b) => {
        const order: Record<ReminderStatus, number> = {
          Overdue: 0,
          "Due today": 1,
          Upcoming: 2,
          Completed: 3,
        };
        return order[a.status] - order[b.status] ||
          a.reminder.scheduledAt.localeCompare(b.reminder.scheduledAt);
      }),
    [leadById, now, reminders],
  );
  const counts = useMemo(
    () => reminderStatuses.map((status) => ({
      status,
      count: classified.filter((item) => item.status === status).length,
    })),
    [classified],
  );
  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return classified.filter(({ reminder, status }) => {
      const lead = leadById.get(reminder.leadId);
      const matchesSearch = !query || [
        reminder.title,
        reminder.notes ?? "",
        lead?.name ?? "",
        lead?.company ?? "",
        lead?.email ?? "",
        lead?.phone ?? "",
      ].some((value) => value.toLocaleLowerCase().includes(query));
      return matchesSearch && (statusFilter === "All statuses" || status === statusFilter);
    });
  }, [classified, leadById, search, statusFilter]);

  return (
    <section aria-label="Follow-up reminders" className="followups-page">
      <div className="followups-summary">
        {counts.map(({ status, count }) => (
          <div className="panel followup-summary-card" key={status}>
            <span className={`reminder-status-dot ${statusClass(status)}`} />
            <div><span>{status}</span><strong>{count}</strong></div>
          </div>
        ))}
      </div>

      <section className="panel followups-panel">
        <div className="followups-toolbar">
          <div>
            <h2>Follow-ups</h2>
            <p>Reminders linked to your existing opportunities.</p>
          </div>
          <button className="button button-primary" onClick={onCreate} type="button">
            <Plus size={15} /> Add follow-up
          </button>
        </div>
        <div className="followups-filters">
          <label className="search-field followups-search">
            <Search size={16} />
            <input
              aria-label="Search follow-ups"
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search title, opportunity or notes"
              type="search"
              value={search}
            />
          </label>
          <label className="filter-field followups-status-filter">
            <span className="sr-only">Filter follow-ups by status</span>
            <select
              aria-label="Filter follow-ups by status"
              onChange={(event) => setStatusFilter(event.target.value as ReminderFilter)}
              value={statusFilter}
            >
              <option>All statuses</option>
              {reminderStatuses.map((status) => <option key={status}>{status}</option>)}
            </select>
          </label>
        </div>

        {filtered.length ? (
          <div className="followup-list">
            {filtered.map(({ reminder, status }) => {
              const lead = leadById.get(reminder.leadId)!;
              return (
                <article className="followup-row" key={reminder.id}>
                  <span className={`reminder-status-marker ${statusClass(status)}`} aria-hidden="true" />
                  <div className="followup-row-main">
                    <div className="followup-row-title">
                      <strong>{reminder.title}</strong>
                      <span className={`reminder-status-badge ${statusClass(status)}`}>{status}</span>
                    </div>
                    <span className="followup-associated-lead">{lead.name} · {lead.company}</span>
                    <span className="followup-scheduled"><CalendarClock size={14} /> {formatReminderDateTime(reminder.scheduledAt)}</span>
                    {reminder.notes && <p className="followup-notes">{reminder.notes}</p>}
                  </div>
                  <div className="followup-row-actions">
                    <button
                      aria-label={reminder.completed ? `Reopen ${reminder.title}` : `Complete ${reminder.title}`}
                      className="row-action"
                      onClick={() => onToggleComplete(reminder)}
                      title={reminder.completed ? "Reopen" : "Mark complete"}
                      type="button"
                    >
                      {reminder.completed ? <RotateCcw size={15} /> : <Check size={15} />}
                    </button>
                    <button aria-label={`Edit ${reminder.title}`} className="row-action" onClick={() => onEdit(reminder)} type="button">
                      <Pencil size={14} />
                    </button>
                    <button aria-label={`Delete ${reminder.title}`} className="row-action followup-delete-action" onClick={() => onDelete(reminder)} type="button">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="followups-empty">
            <span className="followups-empty-icon"><CalendarClock size={20} /></span>
            <strong>{reminders.length === 0 ? "No follow-ups scheduled" : "No follow-ups match these filters"}</strong>
            <span>{reminders.length === 0
              ? "Create a reminder to keep track of your next opportunity action."
              : "Try another search or status filter."}</span>
            {reminders.length === 0 && (
              <button className="button button-primary" onClick={onCreate} type="button"><Plus size={15} /> Add follow-up</button>
            )}
          </div>
        )}
      </section>
    </section>
  );
}
