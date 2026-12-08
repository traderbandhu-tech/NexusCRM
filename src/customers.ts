import type { Customer, Lead } from "./types";

export function deriveCustomers(leads: Lead[]): Customer[] {
  const customers = new Map<string, Customer>();

  for (const lead of leads) {
    if (lead.status !== "Won") continue;

    const email = lead.email.trim().toLocaleLowerCase();
    const company = lead.company.trim().toLocaleLowerCase();
    const identity = email && company
      ? `${email}\u0000${company}`
      : `lead:${lead.id}`;
    const existing = customers.get(identity);

    if (!existing) {
      customers.set(identity, {
        id: lead.id,
        name: lead.name,
        company: lead.company,
        email: lead.email,
        phone: lead.phone,
        source: lead.source,
        value: lead.value,
        dealCount: 1,
        createdAt: lead.createdAt,
        updatedAt: lead.updatedAt,
      });
      continue;
    }

    const latestLead = lead.updatedAt.localeCompare(existing.updatedAt) > 0;
    customers.set(identity, {
      ...existing,
      ...(latestLead && {
        id: lead.id,
        name: lead.name,
        company: lead.company,
        email: lead.email,
        phone: lead.phone,
        source: lead.source,
      }),
      value: existing.value + lead.value,
      dealCount: existing.dealCount + 1,
      createdAt: lead.createdAt.localeCompare(existing.createdAt) < 0
        ? lead.createdAt
        : existing.createdAt,
      updatedAt: latestLead ? lead.updatedAt : existing.updatedAt,
    });
  }

  return [...customers.values()];
}
