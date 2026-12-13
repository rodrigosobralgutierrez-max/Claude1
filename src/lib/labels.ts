import type { LeadStatus, Urgency, CallMode, CallStatus } from "@prisma/client";

export const LEAD_STATUS_LABEL: Record<LeadStatus, string> = {
  NEW: "Nuevo",
  QUALIFYING: "Cualificando",
  QUALIFIED: "Cualificado",
  HANDOFF: "Pasado al dueño",
  BOOKED: "Cita agendada",
  LOST: "Perdido",
};

export const LEAD_STATUS_COLOR: Record<LeadStatus, string> = {
  NEW: "bg-sky-100 text-sky-800 ring-sky-200",
  QUALIFYING: "bg-amber-100 text-amber-800 ring-amber-200",
  QUALIFIED: "bg-emerald-100 text-emerald-800 ring-emerald-200",
  HANDOFF: "bg-violet-100 text-violet-800 ring-violet-200",
  BOOKED: "bg-green-600 text-white ring-green-700",
  LOST: "bg-zinc-100 text-zinc-600 ring-zinc-200",
};

export const URGENCY_LABEL: Record<Urgency, string> = { LOW: "Baja", MEDIUM: "Media", HIGH: "Alta" };
export const URGENCY_COLOR: Record<Urgency, string> = {
  LOW: "bg-zinc-100 text-zinc-700 ring-zinc-200",
  MEDIUM: "bg-amber-100 text-amber-800 ring-amber-200",
  HIGH: "bg-red-100 text-red-700 ring-red-200",
};

export const CALL_MODE_LABEL: Record<CallMode, string> = {
  FORWARD_FIRST: "Primero al dueño (número Twilio público)",
  CONDITIONAL_REDIRECT: "Desvío condicional (**61*) desde el móvil del dueño",
};

export const CALL_STATUS_LABEL: Record<CallStatus, string> = {
  RINGING: "Sonando",
  FORWARDING: "Desviando",
  ANSWERED: "Atendida",
  MISSED: "Perdida",
  BUSY: "Ocupado",
  FAILED: "Fallida",
  IGNORED: "Ignorada",
  SIMULATED: "Simulada",
};

/** Estados que cuentan como "lead conseguido" para el ROI. */
export const WON_STATUSES: LeadStatus[] = ["QUALIFIED", "HANDOFF", "BOOKED"];
