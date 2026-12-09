import { useMemo, useState, type DragEvent } from "react";
import {
  Building2,
  CalendarDays,
  CalendarClock,
  Check,
  CircleDollarSign,
  Clock3,
  KanbanSquare,
  List,
  Mail,
  Phone,
  Pencil,
  Plus,
  Search,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import { calculateSalesAnalytics, effectiveProbability, stageProbabilityDefaults } from "../salesIntelligence";
import { classifyReminder, formatReminderDateTime } from "../reminderLogic";
import FollowUpsView from "./FollowUpsView";
import ReminderModal from "./ReminderModal";
import {
  leadStatuses,
  type Lead,
  type LeadStatus,
  type PipelineActivity,
  type Reminder,
  type ReminderInput,
} from "../types";

type PipelineView = "board" | "list" | "insights" | "follow-ups";
type StageFilter = "All stages" | LeadStatus;

interface SalesPipelinePageProps {
  leads: Lead[];
  onAddLead: (stage: LeadStatus) => void;
  onEditLead: (lead: Lead) => void;
  onMoveLead: (leadId: string, stage: LeadStatus) => void;
  onSetProbability: (leadId: string, probability: number | undefined) => void;
  reminders: Reminder[];
  currentTime: number;
  onSaveReminder: (input: ReminderInput, reminder?: Reminder) => boolean;
  onToggleReminder: (reminder: Reminder) => void;
  onDeleteReminder: (reminder: Reminder) => void;
  activity: PipelineActivity[];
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
    const savedView = localStorage.getItem(VIEW_STORAGE_KEY);
    return {
      view: savedView === "list"
        ? "list"
        : savedView === "insights"
          ? "insights"
          : savedView === "follow-ups"
            ? "follow-ups"
            : "board",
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
  onSetProbability,
  reminders,
  currentTime,
  onSaveReminder,
  onToggleReminder,
  onDeleteReminder,
  activity,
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
  const [reminderDialog, setReminderDialog] = useState<{ reminder?: Reminder; leadId?: string } | null>(null);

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
  const remindersByLead = useMemo(() => {
    const grouped = new Map<string, Reminder[]>();
    for (const reminder of reminders) {
      const current = grouped.get(reminder.leadId) ?? [];
      current.push(reminder);
      grouped.set(reminder.leadId, current);
    }
    return grouped;
  }, [reminders]);
  const stageSummaries = leadStatuses.map((stage) => {
    const stageLeads = filteredLeads.filter((lead) => lead.status === stage);
    return {
      stage,
      count: stageLeads.length,
      total: stageLeads.reduce((total, lead) => total + lead.value, 0),
    };
  });
  const analytics = useMemo(() => calculateSalesAnalytics(filteredLeads), [filteredLeads]);
  const visibleActivity = useMemo(() => {
    const visibleIds = new Set(filteredLeads.map((lead) => lead.id));
    return activity
      .filter((event) => !filtersActive || visibleIds.has(event.leadId))
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
      .slice(0, 6);
  }, [activity, filteredLeads, filtersActive]);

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
            <button
              aria-pressed={viewPreference.view === "insights"}
              className={viewPreference.view === "insights" ? "pipeline-view-active" : ""}
              onClick={() => changeView("insights")}
              type="button"
            >
              <CircleDollarSign size={15} /> Insights
            </button>
            <button
              aria-pressed={viewPreference.view === "follow-ups"}
              className={viewPreference.view === "follow-ups" ? "pipeline-view-active" : ""}
              onClick={() => changeView("follow-ups")}
              type="button"
            >
              <CalendarClock size={15} /> Follow-ups
            </button>
          </div>
          <button className="button button-primary heading-button" onClick={() => onAddLead("New")} type="button">
            <Plus size={16} /> Add opportunity
          </button>
        </div>
      </section>

      {viewPreference.error && <div className="pipeline-alert" role="alert">{viewPreference.error}</div>}

      {viewPreference.view !== "follow-ups" && (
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
      )}

      {viewPreference.view === "follow-ups" ? (
        <FollowUpsView
          leads={leads}
          now={currentTime}
          onCreate={() => setReminderDialog({})}
          onDelete={onDeleteReminder}
          onEdit={(reminder) => setReminderDialog({ reminder })}
          onToggleComplete={onToggleReminder}
          reminders={reminders}
        />
      ) : viewPreference.view === "insights" ? (
        <PipelineInsights
          activity={visibleActivity}
          analytics={analytics}
          filtered={filtersActive}
          formatCurrency={formatCurrency}
          leads={filteredLeads}
        />
      ) : viewPreference.view === "board" ? (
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
                      now={currentTime}
                      reminders={remindersByLead.get(lead.id) ?? []}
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
          activity={activity.filter((event) => event.leadId === selectedLead.id)}
          formatCurrency={formatCurrency}
          formatDate={formatDate}
          lead={selectedLead}
          now={currentTime}
          reminders={remindersByLead.get(selectedLead.id) ?? []}
          onClose={() => setSelectedLeadId(null)}
          onCreateReminder={(leadId) => setReminderDialog({ leadId })}
          onDeleteReminder={onDeleteReminder}
          onEdit={() => {
            setSelectedLeadId(null);
            onEditLead(selectedLead);
          }}
          onEditReminder={(reminder) => setReminderDialog({ reminder })}
          onMove={handleStageChange}
          onSetProbability={onSetProbability}
          onToggleReminder={onToggleReminder}
        />
      )}
      {reminderDialog && (
        <ReminderModal
          key={reminderDialog.reminder?.id ?? `new-${reminderDialog.leadId ?? "any"}`}
          initialLeadId={reminderDialog.leadId}
          leads={leads}
          onClose={() => setReminderDialog(null)}
          onSave={(input, reminder) => {
            const saved = onSaveReminder(input, reminder);
            if (saved) setReminderDialog(null);
            return saved;
          }}
          reminder={reminderDialog.reminder}
        />
      )}
    </>
  );
}

interface OpportunityCardProps {
  lead: Lead;
  reminders: Reminder[];
  now: number;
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
  reminders,
  now,
  dragging,
  formatCurrency,
  formatDate,
  onDragStart,
  onDragEnd,
  onMove,
  onOpen,
  onEdit,
}: OpportunityCardProps) {
  const pendingReminders = reminders.filter((reminder) => !reminder.completed);
  const overdueReminders = pendingReminders.filter(
    (reminder) => classifyReminder(reminder, now) === "Overdue",
  );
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
      {pendingReminders.length > 0 && (
        <span className={`opportunity-reminder-indicator${overdueReminders.length ? " has-overdue-reminder" : ""}`}>
          <CalendarClock size={13} />
          {pendingReminders.length} pending follow-up{pendingReminders.length === 1 ? "" : "s"}
          {overdueReminders.length > 0 && ` · ${overdueReminders.length} overdue`}
        </span>
      )}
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
  reminders: Reminder[];
  now: number;
  activity: PipelineActivity[];
  formatCurrency: (value: number) => string;
  formatDate: (value: string) => string;
  onClose: () => void;
  onEdit: () => void;
  onCreateReminder: (leadId: string) => void;
  onEditReminder: (reminder: Reminder) => void;
  onToggleReminder: (reminder: Reminder) => void;
  onDeleteReminder: (reminder: Reminder) => void;
  onMove: (leadId: string, stage: string) => void;
  onSetProbability: (leadId: string, probability: number | undefined) => void;
}

function OpportunityDetails({
  lead,
  reminders,
  now,
  activity,
  formatCurrency,
  formatDate,
  onClose,
  onEdit,
  onCreateReminder,
  onEditReminder,
  onToggleReminder,
  onDeleteReminder,
  onMove,
  onSetProbability,
}: OpportunityDetailsProps) {
  const isOpen = lead.status !== "Won" && lead.status !== "Lost";
  const history = [...activity].sort((a, b) => b.timestamp.localeCompare(a.timestamp));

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
          <small>Source: {lead.source} · Effective win probability: {effectiveProbability(lead)}%</small>
        </div>

        {isOpen && (
          <section aria-label="Opportunity win probability" className="pipeline-probability-control">
            <label className="field">
              <span>Win probability</span>
              <div className="probability-input">
                <input
                  aria-label={`Win probability for ${lead.name}`}
                  max="100"
                  min="0"
                  onChange={(event) => {
                    if (event.target.value === "") return;
                    const value = Number(event.target.value);
                    if (Number.isInteger(value) && value >= 0 && value <= 100) {
                      onSetProbability(lead.id, value);
                    }
                  }}
                  step="1"
                  type="number"
                  value={lead.probabilityOverride ?? stageProbabilityDefaults[lead.status]}
                />
                <span>%</span>
              </div>
              <small>
                {lead.probabilityOverride === undefined
                  ? `Using ${lead.status} stage default`
                  : "Custom override"}
              </small>
            </label>
            {lead.probabilityOverride !== undefined && (
              <button
                className="text-button probability-reset"
                onClick={() => onSetProbability(lead.id, undefined)}
                type="button"
              >
                <RotateCcw size={13} /> Reset to stage default
              </button>
            )}
          </section>
        )}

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

        <section className="pipeline-detail-section opportunity-reminders" aria-label="Opportunity follow-up reminders">
          <div className="opportunity-reminders-heading">
            <h3>Follow-ups <span>{reminders.filter((reminder) => !reminder.completed).length} pending</span></h3>
            <button className="text-button" onClick={() => onCreateReminder(lead.id)} type="button">
              <CalendarClock size={13} /> Add follow-up
            </button>
          </div>
          {reminders.length ? (
            <ul>
              {[...reminders]
                .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))
                .map((reminder) => {
                  const status = classifyReminder(reminder, now);
                  return (
                    <li key={reminder.id}>
                      <div className="opportunity-reminder-copy">
                        <strong>{reminder.title}</strong>
                        <span className={`reminder-status-badge reminder-status-${status.toLowerCase().replace(" ", "-")}`}>{status}</span>
                        <time dateTime={reminder.scheduledAt}>{formatReminderDateTime(reminder.scheduledAt)}</time>
                        {reminder.notes && <small>{reminder.notes}</small>}
                      </div>
                      <div className="opportunity-reminder-actions">
                        <button
                          aria-label={reminder.completed ? `Reopen ${reminder.title}` : `Complete ${reminder.title}`}
                          className="row-action"
                          onClick={() => onToggleReminder(reminder)}
                          type="button"
                        >
                          {reminder.completed ? <RotateCcw size={14} /> : <Check size={14} />}
                        </button>
                        <button aria-label={`Edit ${reminder.title}`} className="row-action" onClick={() => onEditReminder(reminder)} type="button">
                          <span className="sr-only">Edit</span><Pencil size={14} />
                        </button>
                        <button aria-label={`Delete ${reminder.title}`} className="row-action followup-delete-action" onClick={() => onDeleteReminder(reminder)} type="button">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </li>
                  );
                })}
            </ul>
          ) : (
            <p className="opportunity-reminders-empty">No follow-ups linked to this opportunity.</p>
          )}
        </section>

        {lead.status === "Lost" && (
          <section aria-label="Lost opportunity reason" className="pipeline-detail-section">
            <h3>Lost deal reason</h3>
            <p className="pipeline-loss-reason">{lead.lossReason ?? "Not recorded"}</p>
            {lead.lossNotes && <p className="pipeline-loss-notes">{lead.lossNotes}</p>}
          </section>
        )}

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

        <section aria-label="Opportunity activity history" className="pipeline-activity-history">
          <h3>Activity history</h3>
          {history.length ? (
            <ol>
              {history.map((event) => (
                <li key={event.id}>
                  <span>{event.description}</span>
                  <time dateTime={event.timestamp}>{formatActivityTime(event.timestamp)}</time>
                </li>
              ))}
            </ol>
          ) : (
            <p>No activity recorded since pipeline history was enabled.</p>
          )}
        </section>
      </aside>
    </div>
  );
}

interface PipelineInsightsProps {
  analytics: ReturnType<typeof calculateSalesAnalytics>;
  leads: Lead[];
  activity: PipelineActivity[];
  filtered: boolean;
  formatCurrency: (value: number) => string;
}

function PipelineInsights({
  analytics,
  leads,
  activity,
  filtered,
  formatCurrency,
}: PipelineInsightsProps) {
  const maxStageCount = Math.max(1, ...analytics.stageCounts.map((item) => item.count));
  const stageForecast = leadStatuses
    .filter((stage) => stage !== "Won" && stage !== "Lost")
    .map((stage) => {
      const stageLeads = leads.filter((lead) => lead.status === stage);
      return {
        stage,
        value: stageLeads.reduce(
          (sum, lead) => sum + lead.value * effectiveProbability(lead) / 100,
          0,
        ),
      };
    });
  const metrics = [
    { label: "Total opportunities", value: String(analytics.total), note: "Current records" },
    { label: "Open opportunities", value: String(analytics.open), note: formatCurrency(analytics.openValue) },
    { label: "Active deals", value: String(analytics.active), note: "Qualified · Proposal · Negotiation" },
    { label: "Won opportunities", value: String(analytics.won), note: formatCurrency(analytics.wonValue) },
    { label: "Lost opportunities", value: String(analytics.lost), note: formatCurrency(analytics.lostValue) },
    { label: "Open pipeline value", value: formatCurrency(analytics.openValue), note: "Excludes Won and Lost" },
    { label: "Completed sales value", value: formatCurrency(analytics.wonValue), note: "Won deals only" },
    { label: "Closed-deal win rate", value: analytics.winRate === null ? "N/A" : `${analytics.winRate.toFixed(1)}%`, note: "Won ÷ (Won + Lost)" },
    { label: "Average won deal", value: analytics.averageWonValue === null ? "N/A" : formatCurrency(analytics.averageWonValue), note: "Won sales ÷ Won count" },
    { label: "Weighted sales forecast", value: formatCurrency(analytics.weightedForecast), note: "Open value × effective probability", emphasis: true },
  ];

  return (
    <div className="pipeline-insights">
      <div className={`pipeline-snapshot-label${filtered ? " is-filtered" : ""}`}>
        {filtered ? "Filtered current snapshot · reflects active Pipeline filters" : "Current snapshot · no historical trends are inferred"}
      </div>
      <section aria-label="Sales analytics metrics" className="pipeline-insight-metrics">
        {metrics.map((metric) => (
          <article className={`pipeline-insight-card${metric.emphasis ? " pipeline-insight-card-highlight" : ""}`} key={metric.label}>
            <span>{metric.label}</span>
            <strong>{metric.value}</strong>
            <small>{metric.note}</small>
          </article>
        ))}
      </section>

      <div className="pipeline-insight-charts">
        <section aria-label="Current stage distribution" className="panel pipeline-insight-panel">
          <div className="panel-heading">
            <div><h2>Current stage distribution</h2><p>Opportunity count by current stage</p></div>
          </div>
          {analytics.total ? (
            <div className="insight-stage-bars">
              {analytics.stageCounts.map(({ stage, count, value }) => (
                <div className="insight-stage-row" key={stage}>
                  <span><span className={`pipeline-stage-dot ${stageClass[stage]}`} />{stage}</span>
                  <div className="insight-bar-track" aria-label={`${count} opportunities`}>
                    <span className={`insight-bar-fill ${stageClass[stage]}`} style={{ width: `${count === 0 ? 0 : Math.max(4, count / maxStageCount * 100)}%` }} />
                  </div>
                  <strong>{count}</strong>
                  <small>{formatCurrency(value)}</small>
                </div>
              ))}
            </div>
          ) : (
            <div className="pipeline-insight-empty">No opportunities match the active filters.</div>
          )}
        </section>

        <section aria-label="Weighted forecast by open stage" className="panel pipeline-insight-panel">
          <div className="panel-heading">
            <div><h2>Weighted forecast by stage</h2><p>Open deals only · overrides apply · Won and Lost excluded</p></div>
          </div>
          {analytics.open ? (
            <div className="insight-forecast-list">
              {stageForecast.map(({ stage, value }) => (
                <div className="insight-forecast-row" key={stage}>
                  <span><span className={`pipeline-stage-dot ${stageClass[stage]}`} />{stage}</span>
                  <span>{stageProbabilityDefaults[stage]}% default · {formatCurrency(value)}</span>
                </div>
              ))}
              <div className="insight-forecast-total"><strong>Weighted forecast</strong><strong>{formatCurrency(analytics.weightedForecast)}</strong></div>
            </div>
          ) : (
            <div className="pipeline-insight-empty">No open opportunities to include in a future forecast.</div>
          )}
        </section>

        <section aria-label="Lost deal reason distribution" className="panel pipeline-insight-panel">
          <div className="panel-heading">
            <div><h2>Lost deal reasons</h2><p>Current Lost opportunities only</p></div>
          </div>
          {analytics.lostReasons.length ? (
            <div className="insight-reason-list">
              {analytics.lostReasons.map(({ reason, count, value }) => (
                <div className="insight-reason-row" key={reason}>
                  <span>{reason}</span><strong>{count}</strong><small>{formatCurrency(value)}</small>
                </div>
              ))}
            </div>
          ) : (
            <div className="pipeline-insight-empty">No Lost opportunities in this snapshot.</div>
          )}
        </section>

        <section aria-label="Recent pipeline activity" className="panel pipeline-insight-panel">
          <div className="panel-heading">
            <div><h2>Recent pipeline activity</h2><p>Recorded changes · newest first</p></div>
          </div>
          {activity.length ? (
            <ol className="insight-activity-list">
              {activity.map((event) => {
                const lead = leads.find((item) => item.id === event.leadId);
                return (
                  <li key={event.id}>
                    <span className="insight-activity-dot" />
                    <div><strong>{lead?.name ?? (event.type === "deleted" ? "Deleted opportunity" : "Opportunity")}</strong><p>{event.description}</p><time dateTime={event.timestamp}>{formatActivityTime(event.timestamp)}</time></div>
                  </li>
                );
              })}
            </ol>
          ) : (
            <div className="pipeline-insight-empty">No pipeline activity recorded yet.</div>
          )}
        </section>
      </div>
    </div>
  );
}

function formatActivityTime(timestamp: string): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "Unknown date";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}
