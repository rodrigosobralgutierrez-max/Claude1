import "server-only";
import type { Business, Lead, LeadStatus } from "@prisma/client";
import { db } from "@/lib/db";
import type { UpdateLeadInfoInput } from "@/services/ai.prompt";

const STATUS_RANK: Record<LeadStatus, number> = { NEW: 0, QUALIFYING: 1, QUALIFIED: 2, HANDOFF: 3, BOOKED: 4, LOST: -1 };

/** La IA nunca "degrada" un lead (p. ej. de BOOKED a QUALIFYING); LOST siempre se respeta. */
export function nextStatus(current: LeadStatus, proposed?: LeadStatus): LeadStatus {
  if (!proposed) return current;
  if (proposed === "LOST") return "LOST";
  if (current === "LOST") return proposed;
  return STATUS_RANK[proposed] > STATUS_RANK[current] ? proposed : current;
}

function wonStatus(s: LeadStatus) {
  return s === "QUALIFIED" || s === "HANDOFF" || s === "BOOKED";
}

/** Aplica una actualización propuesta por la IA sobre el lead. */
export async function applyLeadUpdate(lead: Lead, business: Business, input: UpdateLeadInfoInput): Promise<Lead> {
  const status = nextStatus(lead.status, input.status);
  const notes =
    input.notes && input.notes !== lead.notes
      ? lead.notes && !lead.notes.includes(input.notes)
        ? `${lead.notes}\n${input.notes}`
        : input.notes
      : lead.notes;

  let estimatedValueEur = input.estimatedValueEur ?? lead.estimatedValueEur;
  if (estimatedValueEur == null && wonStatus(status)) estimatedValueEur = business.averageTicketEur;

  return db.lead.update({
    where: { id: lead.id },
    data: {
      customerName: input.customerName ?? lead.customerName,
      serviceNeeded: input.serviceNeeded ?? lead.serviceNeeded,
      urgency: input.urgency ?? lead.urgency,
      preferredSchedule: input.preferredSchedule ?? lead.preferredSchedule,
      notes,
      status,
      estimatedValueEur,
    },
  });
}

/** Busca un lead "vivo" para ese teléfono o crea uno nuevo. */
export async function findOrCreateLead(businessId: string, phone: string, opts: { isSimulation?: boolean } = {}): Promise<Lead> {
  const isSimulation = opts.isSimulation ?? false;
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 3600 * 1000);
  const existing = await db.lead.findFirst({
    where: {
      businessId,
      phone,
      isSimulation,
      status: { in: ["NEW", "QUALIFYING", "QUALIFIED", "HANDOFF"] },
      updatedAt: { gte: thirtyDaysAgo },
    },
    orderBy: { updatedAt: "desc" },
  });
  if (existing) return existing;
  return db.lead.create({ data: { businessId, phone, isSimulation, status: "NEW" } });
}
