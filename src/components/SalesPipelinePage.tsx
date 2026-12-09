import { useMemo, useState, type DragEvent } from "react";
import {
  Building2,
  CalendarDays,
  CircleDollarSign,
  Clock3,
  KanbanSquare,
  List,
  Mail,
  Phone,
  Plus,
  Search,
  X,
} from "lucide-react";
import { leadStatuses, type Lead, type LeadStatus } from "../types";

type PipelineView = "board" | "list";
type StageFilter = "All stages" | LeadStatus;

interface SalesPipelinePageProps {
  leads: Lead[];
  onAddLead: (stage: LeadStatus) => void;
  onEditLead: (lead: Lead) => void;
  onMoveLead: (leadId: string, stage: LeadStatus) => void;
  formatCurrency: (value: number) => string;
  formatDate: (value: string) => string;
}

interface ViewPreference {
  view: PipelineView;
  error: string | null;
}

const VIEW_STORAGE_KEY = "nexuscrm.pipeline-view.v1";

const stageClass: Record<LeadStatus, string> = {
  New: "status-new",
  Contacted: "status-contacted",
  Qualified: "status-qualified",
  Proposal: "status-proposal",
  Negotiation: "status-negotiation",
  Won: "status-won",
  Lost: "status-lost",
};

function loadViewPreference(): ViewPreference {
  try {
    return {
      view: localStorage.getItem(VIEW_STORAGE_KEY) === "list" ? "list" : "board",
      error: null,
    };
  } catch {
    return { view: "board", error: "The saved pipeline view could not be read." };
  }
}

function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

export default function SalesPipelinePage({
  leads,
  onAddLead,
  onEditLead,
  onMoveLead,
  formatCurrency,
  formatDate,
}: SalesPipelinePageProps) {
  const [viewPreference, setViewPreference] = useState(loadViewPreference);
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState<StageFilter>("All stages");
  const [sourceFilter, setSourceFilter] = useState("All sources");
  const [minimumValue, setMinimumValue] = useState("");
  const [maximumValue, setMaximumValue] = useState("");
  const [createdAfter, setCreatedAfter] = useState("");
  const [createdBefore, setCreatedBefore] = useState("");
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [draggingLeadId, setDraggingLeadId] = useState<string | null>(null);

  const sources = useMemo(
    () => [...new Set(leads.map((lead) => lead.source))].sort((a, b) => a.localeCompare(b)),
    [leads],
  );
  const invalidValueRange =
    minimumValue !== "" &&
    maximumValue !== "" &&
    Number(minimumValue) > Number(maximumValue);
  const invalidDateRange = createdAfter !== "" && createdBefore !== "" && createdAfter > createdBefore;
  const filtersActive =
    search.trim() !== "" ||
    stageFilter !== "All stages" ||
    sourceFilter !== "All sources" ||
    minimumValue !== "" ||
    maximumValue !== "" ||
    createdAfter !== "" ||
    createdBefore !== "";

  const filteredLeads = useMemo(() => {
    if (invalidValueRange || invalidDateRange) return [];
    const query = search.trim().toLocaleLowerCase();
    const min = minimumValue === "" ? null : Number(minimumValue);
    const max = maximumValue === "" ? null : Number(maximumValue);

    return leads.filter((lead) => {
      const searchable = [lead.name, lead.company, lead.email, lead.phone];
      const createdDate = lead.createdAt.slice(0, 10);
      return (
        (!query || searchable.some((value) => value.toLocaleLowerCase().includes(query))) &&
        (stageFilter === "All stages" || lead.status === stageFilter) &&
        (sourceFilter === "All sources" || lead.source === sourceFilter) &&
        (min === null || lead.value >= min) &&
        (max === null || lead.value <= max) &&
        (!createdAfter || createdDate >= createdAfter) &&
        (!createdBefore || createdDate <= createdBefore)
      );
    });
  }, [
    createdAfter,
    createdBefore,
    invalidDateRange,
    invalidValueRange,
    leads,
    maximumValue,
    minimumValue,
    search,
    sourceFilter,
    stageFilter,
  ]);

  const selectedLead = leads.find((lead) => lead.id === selectedLeadId) ?? null;
  const stageSummaries = leadStatuses.map((stage) => {
    const stageLeads = filteredLeads.filter((lead) => lead.status === stage);
    return {
      stage,
      count: stageLeads.length,
      total: stageLeads.reduce((total, lead) => total + lead.value, 0),
    };
  });

  function changeView(nextView: PipelineView) {
    setViewPreference({ view: nextView, error: null });
    try {
      localStorage.setItem(VIEW_STORAGE_KEY, nextView);
    } catch {
      setViewPreference({
        view: nextView,
        error: "The view changed, but your browser could not save this preference.",
      });
    }
  }

  function clearFilters() {
    setSearch("");
    setStageFilter("All stages");
    setSourceFilter("All sources");
    setMinimumValue("");
    setMaximumValue("");
    setCreatedAfter("");
    setCreatedBefore("");
  }

  function handleDrop(event: DragEvent<HTMLElement>, targetStage: LeadStatus) {
    event.preventDefault();
    const leadId = event.dataTransfer.getData("text/plain");
    if (!leadId || !leads.some((lead) => lead.id === leadId)) return;
    if (!leadStatuses.includes(targetStage)) return;
    onMoveLead(leadId, targetStage);
    setDraggingLeadId(null);
  }

  function handleStageChange(leadId: string, value: string) {
    if (leadStatuses.some((stage) => stage === value)) {
      onMoveLead(leadId, value as LeadStatus);
    }
  }

  const activeStageLabel = filtersActive ? "Filtered stage totals" : "Stage totals";

  return (
    <>
      <section className="page-heading pipeline-page-heading">
        <div>
          <p className="eyebrow">SALES OPPORTUNITIES</p>
          <h1>Sales Pipeline</h1>
          <p className="page-subtitle">Track every opportunity as it moves through your sales stages.</p>
        </div>
        <div className="pipeline-heading-actions">
          <div aria-label="Pipeline view" className="pipeline-view-toggle" role="group">
            <button
              aria-pressed={viewPreference.view === "board"}
              className={viewPreference.view === "board" ? "pipeline-view-active" : ""}
              onClick={() => changeView("board")}
              type="button"
            >
              <KanbanSquare size={15} /> Board
            </button>
            <button
              aria-pressed={viewPreference.view === "list"}
              className={viewPreference.view === "list" ? "pipeline-view-active" : ""}
              onClick={() => changeView("list")}
              type="button"
            >
              <List size={15} /> List
            </button>
          </div>
          <button className="button button-primary heading-button" onClick={() => onAddLead("New")} type="button">
            <Plus size={16} /> Add opportunity
          </button>
        </div>
      </section>

      {viewPreference.error && <div className="pipeline-alert" role="alert">{viewPreference.error}</div>}

      <section aria-label="Search and filter opportunities" className="pipeline-filters panel">
        <div className="pipeline-filter-row">
          <label className="search-field pipeline-search">
            <Search size={16} />
            <input
              aria-label="Search opportunities"
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, company, email or phone"
              type="search"
              value={search}
            />
            {search && (
              <button aria-label="Clear opportunity search" className="clear-search" onClick={() => setSearch("")} type="button">
                <X size={14} />
              </button>
            )}
          </label>

          <label className="filter-field pipeline-select">
            <span className="sr-only">Filter by stage</span>
            <select aria-label="Filter by stage" onChange={(event) => setStageFilter(event.target.value as StageFilter)} value={stageFilter}>
              <option>All stages</option>
              {leadStatuses.map((stage) => <option key={stage}>{stage}</option>)}
            </select>
          </label>

          <label className="filter-field pipeline-select">
            <span className="sr-only">Filter by lead source</span>
            <select aria-label="Filter by lead source" onChange={(event) => setSourceFilter(event.target.value)} value={sourceFilter}>
              <option>All sources</option>
              {sources.map((source) => <option key={source}>{source}</option>)}
            </select>
          </label>

          <div className="pipeline-range">
            <CircleDollarSign aria-hidden="true" size={15} />
            <label>
              <span className="sr-only">Minimum deal value</span>
              <input
                aria-label="Minimum deal value"
                min="0"
                onChange={(event) => setMinimumValue(event.target.value)}
                placeholder="Min ₹"
                type="number"
                value={minimumValue}
              />
            </label>
            <span aria-hidden="true" className="pipeline-range-divider">–</span>
            <label>
              <span className="sr-only">Maximum deal value</span>
              <input
                aria-label="Maximum deal value"
                min="0"
                onChange={(event) => setMaximumValue(event.target.value)}
                placeholder="Max ₹"
                type="number"
                value={maximumValue}
              />
            </label>
          </div>

          <div className="pipeline-date-range">
            <CalendarDays aria-hidden="true" size={15} />
            <label>
              <span className="sr-only">Created on or after</span>
              <input aria-label="Created on or after" onChange={(event) => setCreatedAfter(event.target.value)} type="date" value={createdAfter} />
            </label>
            <span aria-hidden="true" className="pipeline-range-divider">–</span>
            <label>
              <span className="sr-only">Created on or before</span>
              <input aria-label="Created on or before" onChange={(event) => setCreatedBefore(event.target.value)} type="date" value={createdBefore} />
            </label>
          </div>

          {filtersActive && (
            <button className="pipeline-clear-filters" onClick={clearFilters} type="button">
              <X size={14} /> Clear filters
            </button>
          )}
        </div>

        {(invalidValueRange || invalidDateRange) && (
          <p className="pipeline-filter-error" role="alert">
            {invalidValueRange
              ? "Minimum deal value must not exceed the maximum."
              : "The start date must be on or before the end date."}
          </p>
        )}

        <div className="pipeline-filter-summary">
          <span>
            Showing <strong>{filteredLeads.length}</strong> of <strong>{leads.length}</strong> opportunities
          </span>
          <span className={filtersActive ? "pipeline-filtered-label" : ""}>{activeStageLabel} · values in INR</span>
        </div>
      </section>

      {viewPreference.view === "board" ? (
        <div aria-label="Sales stages" className="pipeline-board">
          {leadStatuses.map((stage) => {
            const stageLeads = filteredLeads
              .filter((lead) => lead.status === stage)
              .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
            const stageValue = stageLeads.reduce((total, lead) => total + lead.value, 0);

            return (
              <section
                aria-label={`${stage} stage`}
                className={`pipeline-stage-column stage-column-${stage.toLowerCase()}`}
                key={stage}
                onDragOver={(event) => {
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "move";
                }}
                onDrop={(event) => handleDrop(event, stage)}
              >
                <header className="pipeline-stage-header">
                  <div className="pipeline-stage-title">
                    <span className={`pipeline-stage-dot ${stageClass[stage]}`} />
                    <h2>{stage}</h2>
                    <span className="pipeline-stage-count">{stageLeads.length}</span>
                    <button
                      aria-label={`Add opportunity to ${stage}`}
                      className="pipeline-stage-add"
                      onClick={() => onAddLead(stage)}
                      title={`Add opportunity to ${stage}`}
                      type="button"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                  <strong className="pipeline-stage-total">{formatCurrency(stageValue)}</strong>
                  <span className="pipeline-stage-total-caption">{filtersActive ? "Filtered total" : "Stage total"}</span>
                </header>

                <div className="pipeline-stage-cards">
                  {stageLeads.length ? stageLeads.map((lead) => (
                    <OpportunityCard
                      dragging={draggingLeadId === lead.id}
                      formatCurrency={formatCurrency}
                      formatDate={formatDate}
                      key={lead.id}
                      lead={lead}
                      onDragEnd={() => setDraggingLeadId(null)}
                      onDragStart={(event) => {
                        event.dataTransfer.effectAllowed = "move";
                        event.dataTransfer.setData("text/plain", lead.id);
                        setDraggingLeadId(lead.id);
                      }}
                      onEdit={() => onEditLead(lead)}
                      onMove={handleStageChange}
                      onOpen={() => setSelectedLeadId(lead.id)}
                    />
                  )) : (
                    <div className="pipeline-stage-empty">
                      <span>{filtersActive ? "No matches" : "No opportunities yet"}</span>
                      {!filtersActive && (
                        <button onClick={() => onAddLead(stage)} type="button"><Plus size={13} /> Add here</button>
                      )}
                    </div>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <>
          <div aria-label="Stage totals" className="pipeline-stage-summary">
            {stageSummaries.map(({ stage, count, total }) => (
              <div className="pipeline-summary-stage" key={stage}>
                <span className="pipeline-summary-name">
                  <span className={`pipeline-stage-dot ${stageClass[stage]}`} />
                  {stage}
                </span>
                <strong>{count} {count === 1 ? "deal" : "deals"}</strong>
                <span>{formatCurrency(total)}</span>
                {filtersActive && <small>Filtered</small>}
              </div>
            ))}
          </div>
          {filteredLeads.length === 0 ? (
            <div className="panel pipeline-empty">
              <span className="pipeline-empty-icon"><Search size={20} /></span>
              <strong>{filtersActive ? "No opportunities match these filters" : "No opportunities yet"}</strong>
              <span>{filtersActive ? "Try changing or clearing the filters." : "Add an opportunity to start filling your pipeline."}</span>
              {filtersActive ? (
                <button className="text-button" onClick={clearFilters} type="button">Clear all filters</button>
              ) : (
                <button className="button button-primary" onClick={() => onAddLead("New")} type="button"><Plus size={15} /> Add opportunity</button>
              )}
            </div>
          ) : (
            <PipelineList
              formatCurrency={formatCurrency}
              formatDate={formatDate}
              leads={filteredLeads}
              onEdit={onEditLead}
              onMove={handleStageChange}
              onOpen={(lead) => setSelectedLeadId(lead.id)}
            />
          )}
        </>
      )}

      {selectedLead && (
        <OpportunityDetails
          formatCurrency={formatCurrency}
          formatDate={formatDate}
          lead={selectedLead}
          onClose={() => setSelectedLeadId(null)}
          onEdit={() => {
            setSelectedLeadId(null);
            onEditLead(selectedLead);
          }}
          onMove={handleStageChange}
        />
      )}
    </>
  );
}

interface OpportunityCardProps {
  lead: Lead;
  dragging: boolean;
  formatCurrency: (value: number) => string;
  formatDate: (value: string) => string;
  onDragStart: (event: DragEvent<HTMLElement>) => void;
  onDragEnd: () => void;
  onMove: (leadId: string, stage: string) => void;
  onOpen: () => void;
  onEdit: () => void;
}

function OpportunityCard({
  lead,
  dragging,
  formatCurrency,
  formatDate,
  onDragStart,
  onDragEnd,
  onMove,
  onOpen,
  onEdit,
}: OpportunityCardProps) {
  return (
    <article
      className={`opportunity-card${dragging ? " opportunity-card-dragging" : ""}`}
      draggable
      onDragEnd={onDragEnd}
      onDragStart={onDragStart}
    >
      <div className="opportunity-card-top">
        <button className="opportunity-title-button" onClick={onOpen} type="button">{lead.name}</button>
        <button className="opportunity-edit-button" aria-label={`Edit ${lead.name}`} onClick={onEdit} type="button">Edit</button>
      </div>
      <span className="opportunity-company"><Building2 size={13} /> {lead.company}</span>
      <strong className="opportunity-value">{formatCurrency(lead.value)}</strong>
      <div className="opportunity-card-meta">
        <span className="opportunity-source">{lead.source}</span>
        <span><Clock3 size={12} /> {formatDate(lead.updatedAt)}</span>
      </div>
      <label className="opportunity-stage-control">
        <span className="sr-only">Change stage for {lead.name}</span>
        <select
          aria-label={`Change stage for ${lead.name}`}
          onChange={(event) => onMove(lead.id, event.target.value)}
          value={lead.status}
        >
          {leadStatuses.map((stage) => <option key={stage}>{stage}</option>)}
        </select>
      </label>
    </article>
  );
}

interface PipelineListProps {
  leads: Lead[];
  formatCurrency: (value: number) => string;
  formatDate: (value: string) => string;
  onMove: (leadId: string, stage: string) => void;
  onOpen: (lead: Lead) => void;
  onEdit: (lead: Lead) => void;
}

function PipelineList({ leads, formatCurrency, formatDate, onMove, onOpen, onEdit }: PipelineListProps) {
  return (
    <section aria-label="Pipeline list" className="panel pipeline-list-panel">
      <div className="table-scroll">
        <table className="data-table pipeline-list-table">
          <thead>
            <tr><th>OPPORTUNITY</th><th>COMPANY</th><th>STAGE</th><th>DEAL VALUE</th><th>SOURCE</th><th>UPDATED</th><th><span className="sr-only">Actions</span></th></tr>
          </thead>
          <tbody>
            {leads.map((lead) => (
              <tr key={lead.id}>
                <td>
                  <button className="pipeline-list-name" onClick={() => onOpen(lead)} type="button">
                    <span className={`contact-avatar avatar-${lead.id.charCodeAt(lead.id.length - 1) % 5}`}>{initials(lead.name)}</span>
                    <span className="contact-info"><strong>{lead.name}</strong><small>{lead.email}</small></span>
                  </button>
                </td>
                <td><span className="company-name">{lead.company}</span></td>
                <td>
                  <label className={`pipeline-list-stage ${stageClass[lead.status]}`}>
                    <span className="sr-only">Change stage for {lead.name}</span>
                    <select aria-label={`Change stage for ${lead.name}`} onChange={(event) => onMove(lead.id, event.target.value)} value={lead.status}>
                      {leadStatuses.map((stage) => <option key={stage}>{stage}</option>)}
                    </select>
                  </label>
                </td>
                <td><span className="deal-value">{formatCurrency(lead.value)}</span></td>
                <td><span className="source-label">{lead.source}</span></td>
                <td><span className="date-value">{formatDate(lead.updatedAt)}</span></td>
                <td>
                  <div className="pipeline-row-actions">
                    <button className="row-action" onClick={() => onOpen(lead)} type="button">Details</button>
                    <button aria-label={`Edit ${lead.name}`} className="row-action" onClick={() => onEdit(lead)} type="button">Edit</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="table-footer">
        <span>Showing <strong>{leads.length}</strong> opportunities</span>
        <span className="table-footer-note"><span className="live-dot" /> Changes are saved automatically</span>
      </div>
    </section>
  );
}

interface OpportunityDetailsProps {
  lead: Lead;
  formatCurrency: (value: number) => string;
  formatDate: (value: string) => string;
  onClose: () => void;
  onEdit: () => void;
  onMove: (leadId: string, stage: string) => void;
}

function OpportunityDetails({
  lead,
  formatCurrency,
  formatDate,
  onClose,
  onEdit,
  onMove,
}: OpportunityDetailsProps) {
  return (
    <div
      className="pipeline-detail-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <aside aria-labelledby="opportunity-details-title" aria-modal="true" className="pipeline-detail-drawer" role="dialog">
        <div className="pipeline-detail-heading">
          <div>
            <p className="eyebrow">OPPORTUNITY PROFILE</p>
            <h2 id="opportunity-details-title">Deal details</h2>
          </div>
          <button aria-label="Close opportunity details" className="icon-button" onClick={onClose} type="button"><X size={19} /></button>
        </div>

        <div className="pipeline-detail-profile">
          <span className={`contact-avatar avatar-${lead.id.charCodeAt(lead.id.length - 1) % 5}`}>{initials(lead.name)}</span>
          <h3>{lead.name}</h3>
          <span>{lead.company}</span>
          <span className={`status-badge ${stageClass[lead.status]}`}><span className="status-dot" />{lead.status}</span>
        </div>

        <div className="pipeline-detail-value">
          <span>Deal value</span>
          <strong>{formatCurrency(lead.value)}</strong>
          <small>Source: {lead.source}</small>
        </div>

        <section className="pipeline-detail-section" aria-label="Opportunity contact details">
          <h3>Contact information</h3>
          <div><Mail size={15} /><a href={`mailto:${lead.email}`}>{lead.email}</a></div>
          <div><Phone size={15} /><a href={`tel:${lead.phone.replace(/[^\d+]/g, "")}`}>{lead.phone}</a></div>
          <div><Building2 size={15} /><span>{lead.company}</span></div>
        </section>

        <section className="pipeline-detail-section" aria-label="Opportunity dates">
          <h3>Dates</h3>
          <div><CalendarDays size={15} /><span>Created {formatDate(lead.createdAt)}</span></div>
          <div><Clock3 size={15} /><span>Updated {formatDate(lead.updatedAt)}</span></div>
        </section>

        <label className="pipeline-detail-stage">
          <span>Sales stage</span>
          <select aria-label={`Change stage for ${lead.name}`} onChange={(event) => onMove(lead.id, event.target.value)} value={lead.status}>
            {leadStatuses.map((stage) => <option key={stage}>{stage}</option>)}
          </select>
        </label>

        <div className="pipeline-detail-actions">
          <button className="button button-secondary" onClick={onClose} type="button">Close</button>
          <button className="button button-primary" onClick={onEdit} type="button">Edit opportunity</button>
        </div>
      </aside>
    </div>
  );
}
