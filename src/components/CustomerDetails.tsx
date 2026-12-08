import { useEffect } from "react";
import { Building2, CalendarDays, CircleDollarSign, Mail, Phone, X } from "lucide-react";
import type { Customer } from "../types";

interface CustomerDetailsProps {
  customer: Customer;
  formatCurrency: (value: number) => string;
  formatDate: (value: string) => string;
  onClose: () => void;
}

export default function CustomerDetails({
  customer,
  formatCurrency,
  formatDate,
  onClose,
}: CustomerDetailsProps) {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="customer-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <aside
        aria-labelledby="customer-details-title"
        aria-modal="true"
        className="customer-drawer"
        role="dialog"
      >
        <div className="customer-drawer-heading">
          <div>
            <p className="eyebrow">CUSTOMER PROFILE</p>
            <h2 id="customer-details-title">Customer details</h2>
          </div>
          <button
            aria-label="Close customer details"
            className="icon-button"
            onClick={onClose}
            type="button"
          >
            <X size={19} />
          </button>
        </div>

        <div className="customer-profile">
          <span className="customer-profile-avatar">{customer.name.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("")}</span>
          <h3>{customer.name}</h3>
          <span>{customer.company}</span>
          <span className="customer-active-badge"><span className="status-dot" /> Customer</span>
        </div>

        <section aria-label="Customer contact information" className="customer-detail-section">
          <h3>Contact information</h3>
          <div className="customer-detail-row">
            <span className="customer-detail-icon"><Mail size={16} /></span>
            <span><small>Email address</small><a href={`mailto:${customer.email}`}>{customer.email}</a></span>
          </div>
          <div className="customer-detail-row">
            <span className="customer-detail-icon"><Phone size={16} /></span>
            <span><small>Phone number</small><a href={`tel:${customer.phone.replace(/[^\d+]/g, "")}`}>{customer.phone}</a></span>
          </div>
          <div className="customer-detail-row">
            <span className="customer-detail-icon"><Building2 size={16} /></span>
            <span><small>Company</small><strong>{customer.company}</strong></span>
          </div>
        </section>

        <section aria-label="Customer deal information" className="customer-deal-card">
          <div className="customer-deal-heading">
            <span className="customer-detail-icon"><CircleDollarSign size={17} /></span>
            <span>Won deal value</span>
          </div>
          <strong>{formatCurrency(customer.value)}</strong>
          <span>{customer.dealCount} {customer.dealCount === 1 ? "won deal" : "won deals"} · Latest source: {customer.source}</span>
        </section>

        <section aria-label="Customer dates" className="customer-detail-section customer-dates">
          <h3>Dates</h3>
          <div className="customer-detail-row">
            <span className="customer-detail-icon"><CalendarDays size={16} /></span>
            <span><small>Lead created</small><strong>{formatDate(customer.createdAt)}</strong></span>
          </div>
          <div className="customer-detail-row">
            <span className="customer-detail-icon"><CalendarDays size={16} /></span>
            <span><small>Last lead update</small><strong>{formatDate(customer.updatedAt)}</strong></span>
          </div>
          <p className="customer-date-note">Dates come from the original lead record. A separate conversion date is not stored.</p>
        </section>
      </aside>
    </div>
  );
}
