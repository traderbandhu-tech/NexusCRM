import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  ArrowUpDown,
  Bell,
  BriefcaseBusiness,
  Check,
  ChevronDown,
  CircleDollarSign,
  Clock3,
  Command,
  ContactRound,
  CalendarDays,
  FileChartColumnIncreasing,
  LayoutDashboard,
  ListFilter,
  Menu,
  Plus,
  Search,
  Settings,
  Sparkles,
  UsersRound,
  X,
} from "lucide-react";
import LeadModal from "./components/LeadModal";
import LostDealModal from "./components/LostDealModal";
import CustomerDetails from "./components/CustomerDetails";
import SalesPipelinePage from "./components/SalesPipelinePage";
import { deriveCustomers } from "./customers";
import {
  getPipelineActivityStorageValue,
  getReminderStorageValue,
  loadLeads,
  loadPipelineActivity,
  loadReminders,
  restorePipelineActivityStorageValue,
  restoreReminderStorageValue,
  saveLeads,
  savePipelineActivity,
  saveReminders,
} from "./storage";
import { formatReminderDateTime } from "./reminderLogic";
import { effectiveProbability } from "./salesIntelligence";
import {
  leadStatuses,
  type Customer,
  type Lead,
  type LeadInput,
  type LeadStatus,
  type LostDealReason,
  type PipelineActivity,
  type PipelineActivityInput,
  type Reminder,
  type ReminderInput,
} from "./types";

type Page = "Dashboard" | "Leads" | "Customers" | "Sales Pipeline";
type StatusFilter = "All statuses" | LeadStatus;
type CustomerSort = "newest" | "oldest" | "value-high" | "value-low" | "name-asc" | "name-desc";
type CustomerDateFilter = "Any time" | "Past 30 days" | "Past 90 days";

const initialState = loadLeads();
const initialActivityState = loadPipelineActivity();
const initialReminderState = loadReminders();

const navigation = [
  { label: "Dashboard", icon: LayoutDashboard, implemented: true },
  { label: "Leads", icon: UsersRound, implemented: true },
  { label: "Customers", icon: ContactRound, implemented: true },
  { label: "Sales Pipeline", icon: BriefcaseBusiness, implemented: true },
  { label: "Reports", icon: FileChartColumnIncreasing, implemented: false },
  { label: "Settings", icon: Settings, implemented: false },
] as const;

const statusClass: Record<LeadStatus, string> = {
  New: "status-new",
  Contacted: "status-contacted",
  Qualified: "status-qualified",
  Proposal: "status-proposal",
  Negotiation: "status-negotiation",
  Won: "status-won",
  Lost: "status-lost",
};

function formatCurrency(value: number, compact = false): string {
  if (compact && value >= 10000000) return `₹${(value / 10000000).toFixed(1)}Cr`;
  if (compact && value >= 100000) return `₹${(value / 100000).toFixed(1)}L`;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

function App() {
  const [leads, setLeads] = useState<Lead[]>(initialState.leads);
  const [activity, setActivity] = useState<PipelineActivity[]>(initialActivityState.events);
  const [reminders, setReminders] = useState<Reminder[]>(initialReminderState.reminders);
  const [currentTime, setCurrentTime] = useState(Date.now());
  const [storageError, setStorageError] = useState(
    initialState.error ?? initialActivityState.error ?? initialReminderState.error,
  );
  const [page, setPage] = useState<Page>("Dashboard");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("All statuses");
  const [customerSearch, setCustomerSearch] = useState("");
  const [customerSource, setCustomerSource] = useState("All sources");
  const [customerDateFilter, setCustomerDateFilter] = useState<CustomerDateFilter>("Any time");
  const [customerSort, setCustomerSort] = useState<CustomerSort>("newest");
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [modalLead, setModalLead] = useState<Lead | null | undefined>(undefined);
  const [modalInitialStatus, setModalInitialStatus] = useState<LeadStatus>("New");
  const [menuOpen, setMenuOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [pendingLostLeadId, setPendingLostLeadId] = useState<string | null>(null);

  useEffect(() => {
    const refreshTime = () => setCurrentTime(Date.now());
    const timer = window.setInterval(refreshTime, 30_000);
    window.addEventListener("focus", refreshTime);
    document.addEventListener("visibilitychange", refreshTime);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshTime);
      document.removeEventListener("visibilitychange", refreshTime);
    };
  }, []);

  const filteredLeads = useMemo(() => {
    const query = search.trim().toLowerCase();
    return leads
      .filter((lead) => statusFilter === "All statuses" || lead.status === statusFilter)
      .filter((lead) =>
        !query ||
        [lead.name, lead.company, lead.email, lead.phone, lead.source]
          .some((value) => value.toLowerCase().includes(query)),
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [leads, search, statusFilter]);

  const customers = useMemo(() => deriveCustomers(leads), [leads]);

  const customerSources = useMemo(
    () => [...new Set(customers.map((customer) => customer.source))].sort((a, b) => a.localeCompare(b)),
    [customers],
  );

  const filteredCustomers = useMemo(() => {
    const query = customerSearch.trim().toLocaleLowerCase();
    const cutoff = customerDateFilter === "Any time"
      ? null
      : Date.now() - (customerDateFilter === "Past 30 days" ? 30 : 90) * 24 * 60 * 60 * 1000;

    return customers
      .filter((customer) =>
        !query ||
        [customer.name, customer.company, customer.email, customer.phone]
          .some((value) => value.toLocaleLowerCase().includes(query)),
      )
      .filter((customer) => customerSource === "All sources" || customer.source === customerSource)
      .filter((customer) => cutoff === null || new Date(customer.createdAt).getTime() >= cutoff)
      .sort((a, b) => {
        switch (customerSort) {
          case "oldest": return a.createdAt.localeCompare(b.createdAt);
          case "value-high": return b.value - a.value;
          case "value-low": return a.value - b.value;
          case "name-asc": return a.name.localeCompare(b.name);
          case "name-desc": return b.name.localeCompare(a.name);
          case "newest":
          default: return b.createdAt.localeCompare(a.createdAt);
        }
      });
  }, [customers, customerDateFilter, customerSearch, customerSort, customerSource]);

  const metrics = useMemo(() => {
    const activeLeads = leads.filter((lead) =>
      ["Qualified", "Proposal", "Negotiation"].includes(lead.status),
    );
    return {
      customers: customers.length,
      activeDeals: activeLeads.length,
      salesValue: customers.reduce((total, customer) => total + customer.value, 0),
      activeValue: activeLeads.reduce((total, lead) => total + lead.value, 0),
    };
  }, [customers, leads]);

  const recentLeads = useMemo(
    () => [...leads].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5),
    [leads],
  );

  const activities = useMemo(
    () =>
      leads
        .flatMap((lead) => [
          { lead, kind: "added" as const, date: lead.createdAt },
          ...(lead.updatedAt !== lead.createdAt
            ? [{ lead, kind: "updated" as const, date: lead.updatedAt }]
            : []),
        ])
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 4),
    [leads],
  );

  const statusCounts = useMemo(
    () => leadStatuses.map((status) => ({
      status,
      count: leads.filter((lead) => lead.status === status).length,
    })),
    [leads],
  );
  const maxStatusCount = Math.max(1, ...statusCounts.map((item) => item.count));

  function commitChanges(
    nextLeads: Lead[] | null,
    nextReminders: Reminder[] | null,
    activityInputs: PipelineActivityInput[],
    message: string,
  ): boolean {
    const timestamp = new Date().toISOString();
    const newEvents = activityInputs.map((input) => ({
      ...input,
      id: crypto.randomUUID(),
      timestamp,
    }));
    let previousActivityStorage: string | null = null;
    let previousReminderStorage: string | null = null;
    try {
      previousActivityStorage = getPipelineActivityStorageValue();
      if (nextReminders !== null) previousReminderStorage = getReminderStorageValue();
      if (nextReminders !== null) saveReminders(nextReminders);
      savePipelineActivity([...activity, ...newEvents]);
      if (nextLeads !== null) {
        saveLeads(nextLeads);
        setLeads(nextLeads);
      }
      if (nextReminders !== null) setReminders(nextReminders);
      setActivity((current) => [...current, ...newEvents]);
      setStorageError(null);
      setToast(message);
      window.setTimeout(() => setToast(""), 2800);
      return true;
    } catch {
      let recoveryWarning = "";
      try {
        restorePipelineActivityStorageValue(previousActivityStorage);
      } catch {
        recoveryWarning = " Activity history could not be rolled back, so review browser storage before continuing.";
      }
      if (nextReminders !== null) {
        try {
          restoreReminderStorageValue(previousReminderStorage);
        } catch {
          recoveryWarning += " Follow-up data could not be rolled back, so review browser storage before continuing.";
        }
      }
      setStorageError(
        `Your browser could not save this change. Check available storage and try again.${recoveryWarning}`,
      );
      return false;
    }
  }

  function commitLeads(
    nextLeads: Lead[],
    activityInputs: PipelineActivityInput[],
    message: string,
    nextReminders: Reminder[] | null = null,
  ): boolean {
    return commitChanges(nextLeads, nextReminders, activityInputs, message);
  }

  function activityForChange(previous: Lead | null, next: Lead): PipelineActivityInput[] {
    const events: PipelineActivityInput[] = [];
    if (!previous) {
      events.push({
        leadId: next.id,
        type: "created",
        description: `Opportunity created in ${next.status}`,
        updatedValue: next.status,
      });
    } else {
      if (previous.status !== next.status) {
        events.push({
          leadId: next.id,
          type: "stage_changed",
          description: `Stage changed from ${previous.status} to ${next.status}`,
          previousValue: previous.status,
          updatedValue: next.status,
        });
      }
      if (previous.value !== next.value) {
        events.push({
          leadId: next.id,
          type: "value_changed",
          description: `Deal value changed from ${formatCurrency(previous.value)} to ${formatCurrency(next.value)}`,
          previousValue: previous.value,
          updatedValue: next.value,
        });
      }
      if (
        previous.probabilityOverride !== next.probabilityOverride ||
        effectiveProbability(previous) !== effectiveProbability(next)
      ) {
        events.push({
          leadId: next.id,
          type: "probability_changed",
          description: next.probabilityOverride === undefined
            ? `Probability reset to the ${next.status} stage default (${effectiveProbability(next)}%)`
            : `Win probability set to ${effectiveProbability(next)}%`,
          previousValue: effectiveProbability(previous),
          updatedValue: effectiveProbability(next),
        });
      }
      if (["name", "company", "email", "phone", "source"].some((key) =>
        previous[key as keyof Lead] !== next[key as keyof Lead],
      )) {
        events.push({
          leadId: next.id,
          type: "edited",
          description: "Opportunity details updated",
        });
      }
      if (
        next.status === "Lost" &&
        (previous.status !== "Lost" ||
          previous.lossReason !== next.lossReason ||
          previous.lossNotes !== next.lossNotes)
      ) {
        events.push({
          leadId: next.id,
          type: "lost_reason_recorded",
          description: next.lossReason
            ? `Lost reason recorded: ${next.lossReason}${next.lossNotes ? ` — ${next.lossNotes}` : ""}`
            : "Lost reason not recorded",
          previousValue: previous.lossReason ?? "Not recorded",
          updatedValue: next.lossReason ?? "Not recorded",
        });
      }
    }
    return events;
  }

  function saveLead(input: LeadInput): boolean {
    const now = new Date().toISOString();
    if (input.value < 0 || !Number.isFinite(input.value)) return false;
    if (input.probabilityOverride !== undefined &&
      (!Number.isInteger(input.probabilityOverride) || input.probabilityOverride < 0 || input.probabilityOverride > 100)) {
      return false;
    }
    const isLegacyLostWithoutReason = modalLead?.status === "Lost" &&
      !modalLead.lossReason && input.status === "Lost" && !input.lossReason;
    if (
      input.status === "Lost" &&
      !isLegacyLostWithoutReason &&
      (!input.lossReason || !["Price or budget", "Competitor selected", "Customer not interested", "Requirements mismatch", "No response", "Timing", "Other"].includes(input.lossReason) ||
        (input.lossReason === "Other" && !input.lossNotes?.trim()))
    ) return false;
    const normalizedInput: LeadInput = {
      ...input,
      probabilityOverride: input.status === "Won" || input.status === "Lost"
        ? undefined
        : input.probabilityOverride,
      lossReason: input.status === "Lost" ? input.lossReason : undefined,
      lossNotes: input.status === "Lost" ? input.lossNotes?.trim() || undefined : undefined,
    };

    if (modalLead) {
      const current = leads.find((lead) => lead.id === modalLead.id);
      if (!current) return false;
      const updatedLead: Lead = { ...current, ...normalizedInput, updatedAt: now };
      const saved = commitLeads(
        leads.map((lead) => lead.id === modalLead.id ? updatedLead : lead),
        activityForChange(current, updatedLead),
        "Lead updated successfully",
      );
      if (saved) setModalLead(undefined);
      return saved;
    }

    const created: Lead = {
        ...normalizedInput,
        id: crypto.randomUUID(),
        createdAt: now,
        updatedAt: now,
      };
    const createdEvents = activityForChange(null, created);
    if (created.status === "Lost" && created.lossReason) {
      createdEvents.push({
        leadId: created.id,
        type: "lost_reason_recorded",
        description: `Lost reason recorded: ${created.lossReason}${created.lossNotes ? ` — ${created.lossNotes}` : ""}`,
        updatedValue: created.lossReason,
      });
    }
    const saved = commitLeads([created, ...leads], createdEvents, "Lead added successfully");
    if (saved) setModalLead(undefined);
    return saved;
  }

  function deleteLead(lead: Lead) {
    if (!window.confirm(`Delete ${lead.name} from ${lead.company}? This cannot be undone.`)) return;
    const linkedReminders = reminders.filter((reminder) => reminder.leadId === lead.id);
    const remainingReminders = reminders.filter((reminder) => reminder.leadId !== lead.id);
    const removalEvents: PipelineActivityInput[] = [
      { leadId: lead.id, type: "deleted", description: "Opportunity deleted" },
      ...linkedReminders.map((reminder) => ({
        leadId: lead.id,
        type: "reminder_deleted" as const,
        description: `Follow-up removed because its opportunity was deleted: ${reminder.title}`,
        previousValue: reminder.title,
      })),
    ];
    commitLeads(
      leads.filter((item) => item.id !== lead.id),
      removalEvents,
      "Lead deleted successfully",
      remainingReminders,
    );
  }

  function saveReminder(input: ReminderInput, existingReminder?: Reminder): boolean {
    const currentReminder = existingReminder
      ? reminders.find((item) => item.id === existingReminder.id)
      : undefined;
    if (existingReminder && !currentReminder) return false;
    if (!leads.some((lead) => lead.id === input.leadId)) return false;
    if (!input.title.trim() || input.title.trim().length > 120) return false;
    if (!Number.isFinite(Date.parse(input.scheduledAt))) return false;
    if (input.notes && input.notes.length > 1000) return false;

    const now = new Date().toISOString();
    const reminder: Reminder = currentReminder
      ? {
          ...currentReminder,
          ...input,
          title: input.title.trim(),
          notes: input.notes?.trim() || undefined,
          updatedAt: now,
        }
      : {
          ...input,
          id: crypto.randomUUID(),
          title: input.title.trim(),
          notes: input.notes?.trim() || undefined,
          completed: false,
          createdAt: now,
          updatedAt: now,
        };
    if (
      currentReminder &&
      currentReminder.leadId === reminder.leadId &&
      currentReminder.title === reminder.title &&
      currentReminder.scheduledAt === reminder.scheduledAt &&
      currentReminder.notes === reminder.notes
    ) return true;

    const activityEvent: PipelineActivityInput = currentReminder
      ? {
          leadId: reminder.leadId,
          type: "reminder_edited",
          description: `Follow-up updated: ${reminder.title}`,
          previousValue: `${currentReminder.title} · ${formatReminderDateTime(currentReminder.scheduledAt)}`,
          updatedValue: `${reminder.title} · ${formatReminderDateTime(reminder.scheduledAt)}`,
        }
      : {
          leadId: reminder.leadId,
          type: "reminder_created",
          description: `Follow-up scheduled: ${reminder.title}`,
          updatedValue: formatReminderDateTime(reminder.scheduledAt),
        };
    const nextReminders = currentReminder
      ? reminders.map((item) => item.id === reminder.id ? reminder : item)
      : [...reminders, reminder];
    return commitChanges(
      null,
      nextReminders,
      [activityEvent],
      currentReminder ? "Follow-up updated successfully" : "Follow-up created successfully",
    );
  }

  function toggleReminderCompletion(reminder: Reminder) {
    const current = reminders.find((item) => item.id === reminder.id);
    if (!current) return;
    const now = new Date().toISOString();
    const updated = { ...current, completed: !current.completed, updatedAt: now };
    const event: PipelineActivityInput = {
      leadId: current.leadId,
      type: updated.completed ? "reminder_completed" : "reminder_reopened",
      description: updated.completed
        ? `Follow-up completed: ${current.title}`
        : `Follow-up reopened: ${current.title}`,
      previousValue: current.completed ? "Completed" : "Pending",
      updatedValue: updated.completed ? "Completed" : "Pending",
    };
    commitChanges(
      null,
      reminders.map((item) => item.id === current.id ? updated : item),
      [event],
      updated.completed ? "Follow-up marked complete" : "Follow-up reopened",
    );
  }

  function deleteReminder(reminder: Reminder) {
    if (!window.confirm(`Delete the follow-up "${reminder.title}"? This cannot be undone.`)) return;
    const current = reminders.find((item) => item.id === reminder.id);
    if (!current) return;
    commitChanges(
      null,
      reminders.filter((item) => item.id !== current.id),
      [{
        leadId: current.leadId,
        type: "reminder_deleted",
        description: `Follow-up deleted: ${current.title}`,
        previousValue: current.title,
      }],
      "Follow-up deleted",
    );
  }

  function applyStageChange(
    leadId: string,
    stage: LeadStatus,
    loss?: { reason: LostDealReason; notes: string },
  ) {
    if (!leadStatuses.includes(stage)) return;
    const currentLead = leads.find((lead) => lead.id === leadId);
    if (!currentLead || currentLead.status === stage) return;

    const updatedAt = new Date().toISOString();
    const nextLead: Lead = {
      ...currentLead,
      status: stage,
      updatedAt,
      probabilityOverride: stage === "Won" || stage === "Lost"
        ? undefined
        : currentLead.status === "Won" || currentLead.status === "Lost"
          ? undefined
          : currentLead.probabilityOverride,
      lossReason: stage === "Lost" ? loss?.reason : undefined,
      lossNotes: stage === "Lost" ? loss?.notes || undefined : undefined,
    };
    const events = activityForChange(currentLead, nextLead);
    commitLeads(
      leads.map((lead) => lead.id === leadId ? nextLead : lead),
      events,
      `${currentLead.name} moved to ${stage}`,
    );
  }

  function moveLeadToStage(leadId: string, stage: LeadStatus) {
    if (!leadStatuses.includes(stage)) return;
    const currentLead = leads.find((lead) => lead.id === leadId);
    if (!currentLead || currentLead.status === stage) return;
    if (stage === "Lost") {
      setPendingLostLeadId(leadId);
      return;
    }
    applyStageChange(leadId, stage);
  }

  function setProbabilityOverride(leadId: string, probability: number | undefined) {
    const current = leads.find((lead) => lead.id === leadId);
    if (!current || current.status === "Won" || current.status === "Lost") return;
    if (probability !== undefined &&
      (!Number.isInteger(probability) || probability < 0 || probability > 100)) return;
    if (current.probabilityOverride === probability) return;
    const updated: Lead = { ...current, probabilityOverride: probability, updatedAt: new Date().toISOString() };
    const effective = effectiveProbability(updated);
    const event: PipelineActivityInput = {
      leadId,
      type: "probability_changed",
      description: probability === undefined
        ? `Probability reset to the ${current.status} stage default (${effective}%)`
        : `Win probability set to ${effective}%`,
      previousValue: effectiveProbability(current),
      updatedValue: effective,
    };
    commitLeads(
      leads.map((lead) => lead.id === leadId ? updated : lead),
      [event],
      `${current.name}'s probability updated`,
    );
  }

  function addLeadAtStage(stage: LeadStatus = "New") {
    setModalInitialStatus(stage);
    setModalLead(null);
  }

  function openPage(label: string) {
    if (label === "Dashboard" || label === "Leads" || label === "Customers" || label === "Sales Pipeline") {
      setPage(label);
      setMenuOpen(false);
    }
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar${menuOpen ? " sidebar-open" : ""}`}>
        <a
          aria-label="NexusCRM home"
          className="brand"
          href="#dashboard"
          onClick={(event) => { event.preventDefault(); openPage("Dashboard"); }}
        >
          <span className="brand-icon"><Command size={19} strokeWidth={2.2} /></span>
          <span className="brand-name">nexus<span>CRM</span></span>
        </a>

        <div className="workspace-switcher">
          <div className="workspace-avatar">N</div>
          <div className="workspace-details">
            <span className="workspace-label">WORKSPACE</span>
            <span className="workspace-name">Nexus Studio</span>
          </div>
          <ChevronDown className="workspace-chevron" size={15} />
        </div>

        <p className="nav-section-label">WORKSPACE</p>
        <nav aria-label="Main navigation" className="main-nav">
          {navigation.map(({ label, icon: Icon, implemented }) => (
            <button
              aria-current={implemented && page === label ? "page" : undefined}
              className={`nav-item${implemented && page === label ? " nav-item-active" : ""}${!implemented ? " nav-item-disabled" : ""}`}
              disabled={!implemented}
              key={label}
              onClick={() => openPage(label)}
              title={implemented ? label : `${label} — Coming soon`}
              type="button"
            >
              <Icon size={18} strokeWidth={1.8} />
              <span>{label}</span>
              {!implemented && <span className="coming-soon">Soon</span>}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-help">
            <div className="help-icon"><Sparkles size={16} /></div>
            <p>Your workspace, <strong>in good hands.</strong></p>
            <span>More tools are on the way.</span>
          </div>
          <button className="profile-button" type="button">
            <span className="profile-avatar">JD</span>
            <span className="profile-info"><strong>Jordan Davis</strong><small>Workspace admin</small></span>
            <ChevronDown size={16} />
          </button>
        </div>
      </aside>

      {menuOpen && <button aria-label="Close navigation" className="sidebar-overlay" onClick={() => setMenuOpen(false)} />}

      <main className="main-area">
        <header className="topbar">
          <button
            aria-label="Open navigation"
            className="icon-button mobile-menu-button"
            onClick={() => setMenuOpen(true)}
            type="button"
          >
            <Menu size={20} />
          </button>
          <div className="breadcrumbs"><span>Workspace</span><span className="breadcrumb-divider">/</span><strong>{page}</strong></div>
          <div className="topbar-actions">
            <span className="today-date">{new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(new Date())}</span>
            <button aria-label="Notifications" className="icon-button notification-button" type="button">
              <Bell size={18} />
              <span className="notification-dot" />
            </button>
            <span className="topbar-avatar">JD</span>
          </div>
        </header>

        <div className="page-content">
          {storageError && (
            <div className="storage-alert" role="alert">
              <span>{storageError}</span>
              <button aria-label="Dismiss message" className="alert-close" onClick={() => setStorageError(null)} type="button"><X size={16} /></button>
            </div>
          )}

          {page === "Dashboard" ? (
            <Dashboard
              activities={activities}
              leads={leads}
              maxStatusCount={maxStatusCount}
              metrics={metrics}
              onAddLead={() => addLeadAtStage()}
              onViewLeads={() => setPage("Leads")}
              recentLeads={recentLeads}
              statusCounts={statusCounts}
            />
          ) : page === "Leads" ? (
            <LeadsPage
              filteredLeads={filteredLeads}
              leadsCount={leads.length}
              onAddLead={() => addLeadAtStage()}
              onDeleteLead={deleteLead}
              onEditLead={(lead) => setModalLead(lead)}
              search={search}
              setSearch={setSearch}
              setStatusFilter={setStatusFilter}
              statusFilter={statusFilter}
            />
          ) : page === "Customers" ? (
            <CustomersPage
              customers={filteredCustomers}
              customerCount={customers.length}
              dateFilter={customerDateFilter}
              onOpenCustomer={setSelectedCustomer}
              search={customerSearch}
              setDateFilter={setCustomerDateFilter}
              setSearch={setCustomerSearch}
              setSort={setCustomerSort}
              setSource={setCustomerSource}
              sort={customerSort}
              source={customerSource}
              sources={customerSources}
              totalWonValue={metrics.salesValue}
            />
          ) : (
            <SalesPipelinePage
              activity={activity}
              currentTime={currentTime}
              formatCurrency={formatCurrency}
              formatDate={formatDate}
              leads={leads}
              reminders={reminders}
              onAddLead={addLeadAtStage}
              onEditLead={(lead) => setModalLead(lead)}
              onMoveLead={moveLeadToStage}
              onDeleteReminder={deleteReminder}
              onSaveReminder={saveReminder}
              onSetProbability={setProbabilityOverride}
              onToggleReminder={toggleReminderCompletion}
            />
          )}
        </div>
      </main>

      {modalLead !== undefined && (
        <LeadModal
          initialStatus={modalInitialStatus}
          lead={modalLead}
          onClose={() => setModalLead(undefined)}
          onSave={saveLead}
        />
      )}
      {pendingLostLeadId && (
        <LostDealModal
          onCancel={() => setPendingLostLeadId(null)}
          onConfirm={(reason, notes) => {
            applyStageChange(pendingLostLeadId, "Lost", { reason, notes });
            setPendingLostLeadId(null);
          }}
          opportunityName={leads.find((lead) => lead.id === pendingLostLeadId)?.name ?? "This opportunity"}
        />
      )}
      {selectedCustomer && (
        <CustomerDetails
          customer={selectedCustomer}
          formatCurrency={formatCurrency}
          formatDate={formatDate}
          onClose={() => setSelectedCustomer(null)}
        />
      )}
      {toast && (
        <div className="toast-message" role="status"><span className="toast-check"><Check size={15} /></span>{toast}</div>
      )}
    </div>
  );
}

interface DashboardProps {
  leads: Lead[];
  metrics: { customers: number; activeDeals: number; salesValue: number; activeValue: number };
  recentLeads: Lead[];
  activities: { lead: Lead; kind: "added" | "updated"; date: string }[];
  statusCounts: { status: LeadStatus; count: number }[];
  maxStatusCount: number;
  onAddLead: () => void;
  onViewLeads: () => void;
}

function Dashboard({
  leads,
  metrics,
  recentLeads,
  activities,
  statusCounts,
  maxStatusCount,
  onAddLead,
  onViewLeads,
}: DashboardProps) {
  const cards = [
    {
      label: "Total leads",
      value: leads.length.toLocaleString("en-IN"),
      note: "Contacts in your pipeline",
      icon: UsersRound,
      color: "indigo",
    },
    {
      label: "Total customers",
      value: metrics.customers.toLocaleString("en-IN"),
      note: "Converted from your leads",
      icon: ContactRound,
      color: "green",
    },
    {
      label: "Active deals",
      value: metrics.activeDeals.toLocaleString("en-IN"),
      note: formatCurrency(metrics.activeValue, true) + " in progress",
      icon: BriefcaseBusiness,
      color: "amber",
    },
    {
      label: "Total sales value",
      value: formatCurrency(metrics.salesValue, true),
      note: "From won deals",
      icon: CircleDollarSign,
      color: "blue",
    },
  ];

  return (
    <>
      <section className="page-heading">
        <div>
          <p className="eyebrow">MONDAY, LET'S MAKE IT COUNT</p>
          <h1>Good morning, Jordan <span className="greeting-wave">✳</span></h1>
          <p className="page-subtitle">Here’s what’s happening with your customer relationships.</p>
        </div>
        <button className="button button-primary heading-button" onClick={onAddLead} type="button">
          <Plus size={17} /> Add lead
        </button>
      </section>

      <section aria-label="CRM overview" className="metrics-grid">
        {cards.map(({ label, value, note, icon: Icon, color }) => (
          <article className="metric-card" key={label}>
            <div className={`metric-icon metric-icon-${color}`}><Icon size={18} strokeWidth={1.9} /></div>
            <div className="metric-label">{label}</div>
            <div className="metric-value">{value}</div>
            <div className="metric-foot">
              <span className="metric-note">{note}</span>
            </div>
          </article>
        ))}
      </section>

      <section className="dashboard-panels">
        <article className="panel status-panel">
          <div className="panel-heading">
            <div>
              <h2>Lead overview</h2>
              <p>How your leads are moving through the pipeline</p>
            </div>
            <span className="panel-period">All time <ChevronDown size={14} /></span>
          </div>
          <div className="status-total">
            <strong>{leads.length}</strong><span>total leads</span>
          </div>
          <div aria-label="Lead counts by status" className="status-bars">
            {statusCounts.map(({ status, count }) => (
              <div className="status-bar-row" key={status}>
                <span className="status-bar-label">{status}</span>
                <div className="status-bar-track">
                  <span
                    className={`status-bar-fill ${statusClass[status]}`}
                    style={{ width: `${count === 0 ? 0 : Math.max(7, (count / maxStatusCount) * 100)}%` }}
                  />
                </div>
                <span className="status-bar-count">{count}</span>
              </div>
            ))}
          </div>
        </article>

        <article className="panel activity-panel">
          <div className="panel-heading">
            <div>
              <h2>Recent activity</h2>
              <p>The latest updates from your team</p>
            </div>
            <button className="text-button" onClick={onViewLeads} type="button">View leads <ArrowRight size={15} /></button>
          </div>
          {activities.length ? (
            <div className="activity-list">
              {activities.map(({ lead, kind, date }) => (
                <div className="activity-item" key={`${lead.id}-${kind}`}>
                  <span className={`activity-avatar activity-avatar-${kind}`}>{kind === "added" ? <Plus size={15} /> : <Clock3 size={15} />}</span>
                  <div className="activity-copy">
                    <p><strong>{lead.name}</strong> {kind === "added" ? "was added as a lead" : "was updated"}</p>
                    <span>{lead.company} · {formatDate(date)}</span>
                  </div>
                  <span className={`activity-status ${statusClass[lead.status]}`}>{lead.status}</span>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState title="No activity yet" message="Add your first lead to get started." />
          )}
        </article>
      </section>

      <section className="panel recent-panel">
        <div className="panel-heading recent-heading">
          <div>
            <h2>Recent leads</h2>
            <p>Your newest contacts and opportunities</p>
          </div>
          <button className="text-button" onClick={onViewLeads} type="button">View all leads <ArrowRight size={15} /></button>
        </div>
        {recentLeads.length ? (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr><th>CONTACT</th><th>COMPANY</th><th>STATUS</th><th>DEAL VALUE</th><th>ADDED</th></tr>
              </thead>
              <tbody>
                {recentLeads.map((lead) => <LeadTableRow key={lead.id} lead={lead} />)}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="Your pipeline starts here" message="Add your first lead to see it in this list." />
        )}
      </section>
    </>
  );
}

interface LeadsPageProps {
  filteredLeads: Lead[];
  leadsCount: number;
  search: string;
  setSearch: (value: string) => void;
  statusFilter: StatusFilter;
  setStatusFilter: (value: StatusFilter) => void;
  onAddLead: () => void;
  onEditLead: (lead: Lead) => void;
  onDeleteLead: (lead: Lead) => void;
}

function LeadsPage({
  filteredLeads,
  leadsCount,
  search,
  setSearch,
  statusFilter,
  setStatusFilter,
  onAddLead,
  onEditLead,
  onDeleteLead,
}: LeadsPageProps) {
  return (
    <>
      <section className="page-heading leads-page-heading">
        <div>
          <p className="eyebrow">YOUR CUSTOMER PIPELINE</p>
          <h1>Leads</h1>
          <p className="page-subtitle">Keep track of every opportunity, all in one place.</p>
        </div>
        <button className="button button-primary heading-button" onClick={onAddLead} type="button">
          <Plus size={17} /> Add lead
        </button>
      </section>

      <section className="panel leads-panel">
        <div className="leads-toolbar">
          <div className="leads-count"><strong>{leadsCount}</strong> {leadsCount === 1 ? "lead" : "leads"}</div>
          <div className="lead-tools">
            <label className="search-field">
              <Search size={17} />
              <input
                aria-label="Search leads"
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search leads..."
                type="search"
                value={search}
              />
              {search && <button aria-label="Clear search" className="clear-search" onClick={() => setSearch("")} type="button"><X size={14} /></button>}
            </label>
            <label className="filter-field">
              <ListFilter size={16} />
              <select
                aria-label="Filter leads by status"
                onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
                value={statusFilter}
              >
                <option>All statuses</option>
                {leadStatuses.map((status) => <option key={status}>{status}</option>)}
              </select>
            </label>
          </div>
        </div>
        {filteredLeads.length ? (
          <div className="table-scroll">
            <table className="data-table leads-table">
              <thead>
                <tr><th>CONTACT</th><th>COMPANY</th><th>PHONE</th><th>SOURCE</th><th>STATUS</th><th>DEAL VALUE</th><th>CREATED</th><th><span className="sr-only">Actions</span></th></tr>
              </thead>
              <tbody>
                {filteredLeads.map((lead) => (
                  <LeadTableRow
                    key={lead.id}
                    lead={lead}
                    onDelete={() => onDeleteLead(lead)}
                    onEdit={() => onEditLead(lead)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title={search || statusFilter !== "All statuses" ? "No leads match your search" : "No leads yet"}
            message={search || statusFilter !== "All statuses" ? "Try changing the search or status filter." : "Add a lead to begin building your pipeline."}
          />
        )}
        <div className="table-footer">
          <span>Showing <strong>{filteredLeads.length}</strong> of <strong>{leadsCount}</strong> leads</span>
          <span className="table-footer-note"><span className="live-dot" /> Changes are saved automatically</span>
        </div>
      </section>
    </>
  );
}

interface CustomersPageProps {
  customers: Customer[];
  customerCount: number;
  totalWonValue: number;
  search: string;
  source: string;
  sources: string[];
  dateFilter: CustomerDateFilter;
  sort: CustomerSort;
  setSearch: (value: string) => void;
  setSource: (value: string) => void;
  setDateFilter: (value: CustomerDateFilter) => void;
  setSort: (value: CustomerSort) => void;
  onOpenCustomer: (customer: Customer) => void;
}

function CustomersPage({
  customers,
  customerCount,
  totalWonValue,
  search,
  source,
  sources,
  dateFilter,
  sort,
  setSearch,
  setSource,
  setDateFilter,
  setSort,
  onOpenCustomer,
}: CustomersPageProps) {
  const hasFilters = search.trim() !== "" || source !== "All sources" || dateFilter !== "Any time";

  return (
    <>
      <section className="page-heading customers-page-heading">
        <div>
          <p className="eyebrow">YOUR CUSTOMER DIRECTORY</p>
          <h1>Customers</h1>
          <p className="page-subtitle">A clear view of every customer won through your sales pipeline.</p>
        </div>
        <div className="customer-summary-value">
          <span>Total won value</span>
          <strong>{formatCurrency(totalWonValue, true)}</strong>
        </div>
      </section>

      <section aria-label="Customer directory" className="panel customers-panel">
        <div className="customer-toolbar">
          <div className="leads-count">
            <strong>{customerCount}</strong> {customerCount === 1 ? "customer" : "customers"}
            <span className="customer-derived-note"> · Derived from won leads</span>
          </div>
          <div className="customer-tools">
            <label className="search-field customer-search-field">
              <Search size={16} />
              <input
                aria-label="Search customers"
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search customers..."
                type="search"
                value={search}
              />
              {search && (
                <button aria-label="Clear customer search" className="clear-search" onClick={() => setSearch("")} type="button">
                  <X size={14} />
                </button>
              )}
            </label>
            <label className="filter-field customer-filter-field">
              <ListFilter aria-hidden="true" size={15} />
              <select aria-label="Filter customers by source" onChange={(event) => setSource(event.target.value)} value={source}>
                <option>All sources</option>
                {sources.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            <label className="filter-field customer-filter-field">
              <CalendarDays aria-hidden="true" size={15} />
              <select
                aria-label="Filter customers by lead date"
                onChange={(event) => setDateFilter(event.target.value as CustomerDateFilter)}
                value={dateFilter}
              >
                <option>Any time</option>
                <option>Past 30 days</option>
                <option>Past 90 days</option>
              </select>
            </label>
            <label className="filter-field customer-sort-field">
              <ArrowUpDown aria-hidden="true" size={15} />
              <select
                aria-label="Sort customers"
                onChange={(event) => setSort(event.target.value as CustomerSort)}
                value={sort}
              >
                <option value="newest">Newest leads</option>
                <option value="oldest">Oldest leads</option>
                <option value="value-high">Value: high to low</option>
                <option value="value-low">Value: low to high</option>
                <option value="name-asc">Name: A to Z</option>
                <option value="name-desc">Name: Z to A</option>
              </select>
            </label>
          </div>
        </div>

        {customers.length ? (
          <div className="table-scroll">
            <table className="data-table customers-table">
              <thead>
                <tr>
                  <th>CUSTOMER</th>
                  <th>COMPANY</th>
                  <th>PHONE</th>
                  <th>SOURCE</th>
                  <th>WON DEAL VALUE</th>
                  <th>LEAD CREATED</th>
                  <th>LAST UPDATED</th>
                  <th><span className="sr-only">Details</span></th>
                </tr>
              </thead>
              <tbody>
                {customers.map((customer) => (
                  <tr key={customer.id}>
                    <td>
                      <div className="contact-cell">
                        <span className={`contact-avatar avatar-${customer.id.charCodeAt(customer.id.length - 1) % 5}`}>
                          {initials(customer.name)}
                        </span>
                        <span className="contact-info">
                          <strong>{customer.name}</strong>
                          <small>{customer.email}</small>
                        </span>
                      </div>
                    </td>
                    <td><span className="company-name">{customer.company}</span></td>
                    <td><span className="phone-number">{customer.phone}</span></td>
                    <td><span className="source-label">{customer.source}</span></td>
                    <td>
                      <span className="deal-value">{formatCurrency(customer.value)}</span>
                      {customer.dealCount > 1 && <small className="customer-deal-count">{customer.dealCount} won deals</small>}
                    </td>
                    <td><span className="date-value">{formatDate(customer.createdAt)}</span></td>
                    <td><span className="date-value">{formatDate(customer.updatedAt)}</span></td>
                    <td>
                      <button
                        aria-label={`View details for ${customer.name}`}
                        className="row-action customer-details-button"
                        onClick={() => onOpenCustomer(customer)}
                        type="button"
                      >
                        Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title={customerCount === 0 ? "No customers yet" : "No customers match these filters"}
            message={customerCount === 0
              ? "When a lead is marked Won, it will appear here automatically."
              : hasFilters
                ? "Try changing your search or filters."
                : "There are no won leads to show."}
          />
        )}

        <div className="table-footer">
          <span>Showing <strong>{customers.length}</strong> of <strong>{customerCount}</strong> customers</span>
          <span className="table-footer-note"><span className="live-dot" /> Synced from leads automatically</span>
        </div>
      </section>
    </>
  );
}

interface LeadTableRowProps {
  lead: Lead;
  onEdit?: () => void;
  onDelete?: () => void;
}

function LeadTableRow({ lead, onEdit, onDelete }: LeadTableRowProps) {
  return (
    <tr>
      <td>
        <div className="contact-cell">
          <span className={`contact-avatar avatar-${lead.id.charCodeAt(lead.id.length - 1) % 5}`}>{initials(lead.name)}</span>
          <span className="contact-info"><strong>{lead.name}</strong><small>{lead.email}</small></span>
        </div>
      </td>
      <td><span className="company-name">{lead.company}</span></td>
      {onEdit || onDelete ? <td><span className="phone-number">{lead.phone}</span></td> : null}
      {onEdit || onDelete ? <td><span className="source-label">{lead.source}</span></td> : null}
      <td><span className={`status-badge ${statusClass[lead.status]}`}><span className="status-dot" />{lead.status}</span></td>
      <td><span className="deal-value">{formatCurrency(lead.value)}</span></td>
      <td><span className="date-value">{formatDate(lead.createdAt)}</span></td>
      {onEdit && onDelete && (
        <td>
          <div className="row-actions">
            <button aria-label={`Edit ${lead.name}`} className="row-action" onClick={onEdit} type="button">Edit</button>
            <button aria-label={`Delete ${lead.name}`} className="row-action row-action-delete" onClick={onDelete} type="button">Delete</button>
          </div>
        </td>
      )}
    </tr>
  );
}

function EmptyState({ title, message }: { title: string; message: string }) {
  return (
    <div className="empty-state">
      <span className="empty-icon"><UsersRound size={20} /></span>
      <strong>{title}</strong>
      <span>{message}</span>
    </div>
  );
}

export default App;
