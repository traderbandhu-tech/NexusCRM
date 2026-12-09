import { useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { parseReminderDateTime, toLocalDateTimeInput } from "../reminderLogic";
import type { Lead, Reminder, ReminderInput } from "../types";

interface ReminderModalProps {
  leads: Lead[];
  reminder?: Reminder;
  initialLeadId?: string;
  onClose: () => void;
  onSave: (input: ReminderInput, reminder?: Reminder) => boolean;
}

export default function ReminderModal({
  leads,
  reminder,
  initialLeadId,
  onClose,
  onSave,
}: ReminderModalProps) {
  const [leadId, setLeadId] = useState(reminder?.leadId ?? initialLeadId ?? "");
  const [title, setTitle] = useState(reminder?.title ?? "");
  const [scheduledAt, setScheduledAt] = useState(
    reminder ? toLocalDateTimeInput(reminder.scheduledAt) : "",
  );
  const [notes, setNotes] = useState(reminder?.notes ?? "");
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const isoScheduledAt = parseReminderDateTime(scheduledAt);
    if (!leads.some((lead) => lead.id === leadId)) {
      setError("Choose an existing opportunity for this follow-up.");
      return;
    }
    if (!title.trim()) {
      setError("Enter a title for this follow-up.");
      return;
    }
    if (!isoScheduledAt) {
      setError("Choose a valid date and time.");
      return;
    }

    const saved = onSave({
      leadId,
      title: title.trim(),
      scheduledAt: isoScheduledAt,
      notes: notes.trim() || undefined,
    }, reminder);
    if (!saved) setError("The follow-up could not be saved. Check the message on the page and try again.");
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section
        aria-labelledby="reminder-modal-title"
        aria-modal="true"
        className="lead-modal reminder-modal"
        role="dialog"
      >
        <div className="modal-heading">
          <div>
            <p className="eyebrow">SALES PIPELINE</p>
            <h2 id="reminder-modal-title">{reminder ? "Edit follow-up" : "Schedule a follow-up"}</h2>
            <p className="modal-description">Set a date and time for an opportunity follow-up.</p>
          </div>
          <button aria-label="Close follow-up form" className="icon-button" onClick={onClose} type="button"><X size={19} /></button>
        </div>
        <form className="lead-form" onSubmit={submit}>
          <label className="field">
            <span>Opportunity <span className="required">*</span></span>
            <select onChange={(event) => setLeadId(event.target.value)} required value={leadId}>
              <option value="">Choose an opportunity</option>
              {leads.map((lead) => (
                <option key={lead.id} value={lead.id}>{lead.name} · {lead.company}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Reminder title <span className="required">*</span></span>
            <input
              autoFocus
              maxLength={120}
              onChange={(event) => setTitle(event.target.value)}
              required
              value={title}
            />
          </label>
          <label className="field">
            <span>Scheduled date and time <span className="required">*</span></span>
            <input
              onChange={(event) => setScheduledAt(event.target.value)}
              required
              type="datetime-local"
              value={scheduledAt}
            />
            <small className="field-hint">Displayed in your local time zone.</small>
          </label>
          <label className="field">
            <span>Notes</span>
            <textarea
              maxLength={1000}
              onChange={(event) => setNotes(event.target.value)}
              rows={3}
              value={notes}
            />
          </label>
          {error && <p className="reminder-form-error" role="alert">{error}</p>}
          <div className="modal-actions">
            <button className="button button-secondary" onClick={onClose} type="button">Cancel</button>
            <button className="button button-primary" type="submit">{reminder ? "Save changes" : "Create follow-up"}</button>
          </div>
        </form>
      </section>
    </div>
  );
}
