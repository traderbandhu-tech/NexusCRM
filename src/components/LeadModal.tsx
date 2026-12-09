import { useEffect, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { leadStatuses, type Lead, type LeadInput, type LeadStatus } from "../types";

interface LeadModalProps {
  lead: Lead | null;
  initialStatus?: LeadStatus;
  onClose: () => void;
  onSave: (input: LeadInput) => boolean;
}

const emptyLead: LeadInput = {
  name: "",
  company: "",
  email: "",
  phone: "",
  source: "Website",
  status: "New",
  value: 0,
};

export default function LeadModal({ lead, initialStatus = "New", onClose, onSave }: LeadModalProps) {
  const [form, setForm] = useState<LeadInput>(
    lead ? { ...lead } : { ...emptyLead, status: initialStatus },
  );
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  function updateField<Key extends keyof LeadInput>(key: Key, value: LeadInput[Key]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = onSave({ ...form, name: form.name.trim(), company: form.company.trim() });
    setSaveError(saved ? null : "Your browser couldn't save this lead. Check your available storage and try again.");
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section
        aria-labelledby="lead-modal-title"
        aria-modal="true"
        className="lead-modal"
        role="dialog"
      >
        <div className="modal-heading">
          <div>
            <p className="eyebrow">{lead ? "UPDATE YOUR RECORD" : "GROW YOUR PIPELINE"}</p>
            <h2 id="lead-modal-title">{lead ? "Edit lead" : "Add a new lead"}</h2>
            <p className="modal-description">
              {lead ? "Keep the details up to date." : "Add a contact to your sales pipeline."}
            </p>
          </div>
          <button aria-label="Close dialog" className="icon-button" onClick={onClose} type="button">
            <X size={19} />
          </button>
        </div>

        <form className="lead-form" onSubmit={submit}>
          <div className="form-grid">
            <label className="field">
              <span>Contact name <span className="required">*</span></span>
              <input
                autoFocus
                autoComplete="name"
                maxLength={100}
                onChange={(event) => updateField("name", event.target.value)}
                placeholder="e.g. Ananya Sharma"
                required
                value={form.name}
              />
            </label>
            <label className="field">
              <span>Company <span className="required">*</span></span>
              <input
                autoComplete="organization"
                maxLength={120}
                onChange={(event) => updateField("company", event.target.value)}
                placeholder="e.g. Acme Technologies"
                required
                value={form.company}
              />
            </label>
            <label className="field">
              <span>Email address <span className="required">*</span></span>
              <input
                autoComplete="email"
                maxLength={254}
                onChange={(event) => updateField("email", event.target.value)}
                placeholder="name@company.com"
                required
                type="email"
                value={form.email}
              />
            </label>
            <label className="field">
              <span>Phone number <span className="required">*</span></span>
              <input
                autoComplete="tel"
                maxLength={30}
                onChange={(event) => updateField("phone", event.target.value)}
                placeholder="+91 98765 43210"
                required
                type="tel"
                value={form.phone}
              />
            </label>
            <label className="field">
              <span>Lead source</span>
              <select
                onChange={(event) => updateField("source", event.target.value)}
                value={form.source}
              >
                {["Website", "Referral", "LinkedIn", "Event", "Partner", "Other"].map((source) => (
                  <option key={source} value={source}>{source}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Status</span>
              <select
                onChange={(event) => updateField("status", event.target.value as LeadStatus)}
                value={form.status}
              >
                {leadStatuses.map((status) => (
                  <option key={status} value={status}>{status}</option>
                ))}
              </select>
            </label>
            <label className="field field-full">
              <span>Deal value <span className="field-hint">(INR)</span></span>
              <div className="currency-input">
                <span aria-hidden="true">₹</span>
                <input
                  min="0"
                  onChange={(event) => updateField("value", Number(event.target.value))}
                  placeholder="0"
                  step="1000"
                  type="number"
                  value={form.value}
                />
              </div>
            </label>
          </div>
          {saveError && <p className="form-error" role="alert">{saveError}</p>}
          <div className="modal-actions">
            <button className="button button-secondary" onClick={onClose} type="button">Cancel</button>
            <button className="button button-primary" type="submit">
              {lead ? "Save changes" : "Add lead"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
