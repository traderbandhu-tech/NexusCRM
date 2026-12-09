import { useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { lostDealReasons, type LostDealReason } from "../types";

interface LostDealModalProps {
  opportunityName: string;
  onCancel: () => void;
  onConfirm: (reason: LostDealReason, notes: string) => void;
}

export default function LostDealModal({
  opportunityName,
  onCancel,
  onConfirm,
}: LostDealModalProps) {
  const [reason, setReason] = useState<LostDealReason | "">("");
  const [notes, setNotes] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!lostDealReasons.includes(reason as LostDealReason)) return;
    if (reason === "Other" && !notes.trim()) return;
    onConfirm(reason as LostDealReason, notes.trim());
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onCancel();
    }}>
      <section
        aria-labelledby="lost-deal-title"
        aria-modal="true"
        className="lead-modal lost-deal-modal"
        role="dialog"
      >
        <div className="modal-heading">
          <div>
            <p className="eyebrow">CLOSE OPPORTUNITY</p>
            <h2 id="lost-deal-title">Record a loss reason</h2>
            <p className="modal-description">{opportunityName} will be moved to Lost after you confirm.</p>
          </div>
          <button aria-label="Cancel" className="icon-button" onClick={onCancel} type="button"><X size={19} /></button>
        </div>
        <form className="lead-form" onSubmit={submit}>
          <label className="field">
            <span>Lost reason <span className="required">*</span></span>
            <select onChange={(event) => setReason(event.target.value as LostDealReason | "")} required value={reason}>
              <option value="">Choose a reason</option>
              {lostDealReasons.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label className="field lost-deal-notes">
            <span>Notes {reason === "Other" && <span className="required">*</span>}</span>
            <textarea
              maxLength={500}
              onChange={(event) => setNotes(event.target.value)}
              required={reason === "Other"}
              rows={3}
              value={notes}
            />
          </label>
          <div className="modal-actions">
            <button className="button button-secondary" onClick={onCancel} type="button">Cancel</button>
            <button className="button button-primary" type="submit">Move to Lost</button>
          </div>
        </form>
      </section>
    </div>
  );
}
