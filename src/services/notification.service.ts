import "server-only";
import type { Business, Conversation, Lead } from "@prisma/client";
import { db } from "@/lib/db";
import { createLogger, maskPhone } from "@/lib/logger";
import { LEAD_STATUS_LABEL, URGENCY_LABEL } from "@/lib/labels";
import { formatPhoneEs, waMeLink } from "@/lib/phone";
import { appUrl } from "@/lib/env";
import { formatEur } from "@/lib/utils";
import type { NotifyOwnerInput } from "@/services/ai.prompt";
import { messaging, smsSenderFor, whatsappSenderFor } from "@/services/twilio.service";
import { nextStatus } from "@/services/lead.service";

const log = createLogger("notification");

const REASON_LABEL: Record<NotifyOwnerInput["reason"], string> = {
  datos_completos: "Lead cualificado",
  cita_solicitada: "Pide cita",
  consulta_compleja: "Consulta que requiere al dueño",
  queja: "Queja / cliente molesto",
  urgencia: "URGENCIA",
};

export function buildOwnerSummary(business: Business, lead: Lead, input: NotifyOwnerInput): string {
  const lines = [
    `🔔 RescateIA · ${REASON_LABEL[input.reason]}`,
    `${business.name}`,
    "",
    `👤 ${lead.customerName ?? "Sin nombre"} · ${formatPhoneEs(lead.phone)}`,
    lead.serviceNeeded ? `🛠️ ${lead.serviceNeeded}` : null,
    `⏱️ Urgencia: ${URGENCY_LABEL[lead.urgency]}`,
    lead.preferredSchedule ? `📅 ${lead.preferredSchedule}` : null,
    lead.estimatedValueEur ? `💶 Valor estimado: ${formatEur(lead.estimatedValueEur)}` : null,
    "",
    input.summary,
    "",
    `Responder por WhatsApp: ${waMeLink(lead.phone)}`,
    `Ver conversación: ${appUrl(`/inbox?lead=${lead.id}`)}`,
  ];
  return lines.filter((l) => l !== null).join("\n");
}

/**
 * Notifica al dueño y marca el lead. En simulación no se envía nada real:
 * solo se deja constancia en la conversación.
 */
export async function notifyOwnerAndHandoff(params: {
  business: Business;
  lead: Lead;
  conversation: Conversation;
  input: NotifyOwnerInput;
  simulate: boolean;
}): Promise<{ lead: Lead; delivered: "whatsapp" | "sms" | "log" | "simulated"; summary: string }> {
  const { business, conversation, input, simulate } = params;
  const status = nextStatus(params.lead.status, input.status);
  const lead = await db.lead.update({
    where: { id: params.lead.id },
    data: {
      status,
      ownerNotified: true,
      ownerNotifiedAt: new Date(),
      estimatedValueEur: params.lead.estimatedValueEur ?? business.averageTicketEur,
    },
  });
  const summary = buildOwnerSummary(business, lead, input);

  let delivered: "whatsapp" | "sms" | "log" | "simulated" = "log";
  if (simulate) {
    delivered = "simulated";
  } else if (business.ownerNotificationWhatsApp) {
    const from = whatsappSenderFor(business);
    if (from) {
      const res = await messaging.sendWhatsAppText({ from, to: business.ownerNotificationWhatsApp, body: summary });
      if (res.ok) delivered = "whatsapp";
      else {
        // Si el dueño no ha abierto la ventana de 24h, intentamos SMS al teléfono de desvío.
        const smsFrom = smsSenderFor(business);
        const smsTo = business.ownerForwardPhone ?? business.ownerNotificationWhatsApp;
        if (smsFrom && smsTo) {
          const sms = await messaging.sendSms({ from: smsFrom, to: smsTo, body: summary.slice(0, 600) });
          if (sms.ok) delivered = "sms";
        }
      }
    }
  }
  if (delivered === "log") log.info("Aviso al dueño (solo log: sin canal configurado)", { business: business.slug, lead: lead.id, summary });
  else log.info("Aviso al dueño enviado", { business: business.slug, lead: lead.id, delivered, owner: maskPhone(business.ownerNotificationWhatsApp) });

  await db.message.create({
    data: {
      conversationId: conversation.id,
      direction: "OUTBOUND",
      sender: "SYSTEM",
      body: `Aviso al dueño (${delivered === "simulated" ? "simulado" : delivered}) · ${REASON_LABEL[input.reason]} · Estado: ${LEAD_STATUS_LABEL[lead.status]}\n${input.summary}`,
    },
  });

  return { lead, delivered, summary };
}
