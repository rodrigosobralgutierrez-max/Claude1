import type { LeadStatus, Urgency } from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import { LEAD_STATUS_COLOR, LEAD_STATUS_LABEL, URGENCY_COLOR, URGENCY_LABEL } from "@/lib/labels";

export function LeadStatusBadge({ status }: { status: LeadStatus }) {
  return <Badge className={LEAD_STATUS_COLOR[status]}>{LEAD_STATUS_LABEL[status]}</Badge>;
}

export function UrgencyBadge({ urgency }: { urgency: Urgency }) {
  return <Badge className={URGENCY_COLOR[urgency]}>Urgencia {URGENCY_LABEL[urgency].toLowerCase()}</Badge>;
}
