import { leadStatuses, type Lead, type LeadStatus, type LostDealReason } from "./types";

export const stageProbabilityDefaults: Record<LeadStatus, number> = {
  New: 10,
  Contacted: 20,
  Qualified: 40,
  Proposal: 60,
  Negotiation: 80,
  Won: 100,
  Lost: 0,
};

export function effectiveProbability(lead: Lead): number {
  if (lead.status === "Won" || lead.status === "Lost") {
    return stageProbabilityDefaults[lead.status];
  }
  const override = lead.probabilityOverride;
  return typeof override === "number" && Number.isFinite(override) && override >= 0 && override <= 100
    ? override
    : stageProbabilityDefaults[lead.status];
}

export interface SalesAnalytics {
  total: number;
  open: number;
  active: number;
  won: number;
  lost: number;
  openValue: number;
  wonValue: number;
  lostValue: number;
  winRate: number | null;
  averageWonValue: number | null;
  weightedForecast: number;
  stageCounts: { stage: LeadStatus; count: number; value: number }[];
  lostReasons: { reason: LostDealReason | "Not recorded"; count: number; value: number }[];
}

export function calculateSalesAnalytics(leads: Lead[]): SalesAnalytics {
  const openLeads = leads.filter((lead) => lead.status !== "Won" && lead.status !== "Lost");
  const wonLeads = leads.filter((lead) => lead.status === "Won");
  const lostLeads = leads.filter((lead) => lead.status === "Lost");
  const closedCount = wonLeads.length + lostLeads.length;

  const lostReasons: Array<LostDealReason | "Not recorded"> = [
    ...new Set<LostDealReason | "Not recorded">(
      lostLeads.map((lead) => lead.lossReason ?? "Not recorded"),
    ),
  ];

  return {
    total: leads.length,
    open: openLeads.length,
    active: leads.filter((lead) =>
      ["Qualified", "Proposal", "Negotiation"].includes(lead.status),
    ).length,
    won: wonLeads.length,
    lost: lostLeads.length,
    openValue: openLeads.reduce((total, lead) => total + lead.value, 0),
    wonValue: wonLeads.reduce((total, lead) => total + lead.value, 0),
    lostValue: lostLeads.reduce((total, lead) => total + lead.value, 0),
    winRate: closedCount === 0 ? null : (wonLeads.length / closedCount) * 100,
    averageWonValue: wonLeads.length === 0
      ? null
      : wonLeads.reduce((total, lead) => total + lead.value, 0) / wonLeads.length,
    weightedForecast: openLeads.reduce(
      (total, lead) => total + lead.value * effectiveProbability(lead) / 100,
      0,
    ),
    stageCounts: leadStatuses.map((stage) => {
      const stageLeads = leads.filter((lead) => lead.status === stage);
      return {
        stage,
        count: stageLeads.length,
        value: stageLeads.reduce((total, lead) => total + lead.value, 0),
      };
    }),
    lostReasons: lostReasons
      .map((reason) => {
        const reasonLeads = lostLeads.filter((lead) => (lead.lossReason ?? "Not recorded") === reason);
        return {
          reason,
          count: reasonLeads.length,
          value: reasonLeads.reduce((total, lead) => total + lead.value, 0),
        };
      })
      .sort((a, b) => b.count - a.count || a.reason.localeCompare(b.reason)),
  };
}
