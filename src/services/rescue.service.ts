import "server-only";
import type { Business, CallLog, Conversation, Lead, RescueChannel } from "@prisma/client";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { createLogger, maskPhone } from "@/lib/logger";
import { isAnonymousCaller, normalizePhone, stripChannelPrefix, waMeLink } from "@/lib/phone";
import { buildRescueOpeningMessage } from "@/services/ai.prompt";
import { findOrCreateLead } from "@/services/lead.service";
import { findOrCreateConversation, recordMessage } from "@/services/conversation.service";
import { messaging, smsSenderFor, whatsappSenderFor } from "@/services/twilio.service";

const log = createLogger("rescue");

export type RescueOutcome =
  | { status: "sent"; channel: RescueChannel; lead: Lead; conversation: Conversation }
  | { status: "skipped"; reason: "inactive" | "anonymous" | "cooldown" | "no_sender" | "send_failed"; lead?: Lead; conversation?: Conversation };

async function inCooldown(business: Business, phone: string, excludeCallLogId?: string): Promise<boolean> {
  if (business.cooldownMinutes <= 0) return false;
  const since = new Date(Date.now() - business.cooldownMinutes * 60 * 1000);
  const recent = await db.callLog.findFirst({
    where: {
      businessId: business.id,
      fromPhone: phone,
      rescueTriggered: true,
      status: { not: "SIMULATED" },
      createdAt: { gte: since },
      ...(excludeCallLogId ? { id: { not: excludeCallLogId } } : {}),
    },
    select: { id: true },
  });
  return Boolean(recent);
}

function smsFallbackBody(business: Business): string {
  const waFrom = whatsappSenderFor(business);
  const link = waFrom ? waMeLink(stripChannelPrefix(waFrom), "Hola, os acabo de llamar") : null;
  return link
    ? `Hola, somos ${business.name}. Hemos visto tu llamada y no hemos podido atenderte. Escríbenos por WhatsApp y te ayudamos ahora: ${link}`
    : `Hola, somos ${business.name}. Hemos visto tu llamada y no hemos podido atenderte. Te devolvemos la llamada en cuanto podamos.`;
}

async function markCall(callLog: CallLog, data: { rescueTriggered: boolean; rescueChannel?: RescueChannel; rescueSkipReason?: string | null; leadId?: string }) {
  await db.callLog.update({ where: { id: callLog.id }, data });
}

/**
 * Motor de rescate: se dispara cuando una llamada se considera perdida.
 * 1. Comprueba negocio activo, número válido y cooldown.
 * 2. Crea/recupera lead + conversación.
 * 3. Envía el primer WhatsApp (plantilla aprobada en producción, texto libre en sandbox).
 * 4. Si el canal WhatsApp no existe para ese número, SMS de respaldo.
 * Nunca lanza excepciones hacia el webhook.
 */
export async function triggerMissedCallRescue(params: { business: Business; callLog: CallLog; callerPhone: string }): Promise<RescueOutcome> {
  const { business, callLog } = params;
  const phone = normalizePhone(params.callerPhone);
  try {
    if (!business.isActive) {
      await markCall(callLog, { rescueTriggered: false, rescueSkipReason: "inactive" });
      return { status: "skipped", reason: "inactive" };
    }
    if (isAnonymousCaller(phone)) {
      await markCall(callLog, { rescueTriggered: false, rescueSkipReason: "anonymous" });
      return { status: "skipped", reason: "anonymous" };
    }
    if (await inCooldown(business, phone, callLog.id)) {
      log.info("Rescate omitido por cooldown", { business: business.slug, from: maskPhone(phone), cooldownMinutes: business.cooldownMinutes });
      const lead = await db.lead.findFirst({ where: { businessId: business.id, phone, isSimulation: false }, orderBy: { updatedAt: "desc" } });
      await markCall(callLog, { rescueTriggered: false, rescueSkipReason: "cooldown", ...(lead ? { leadId: lead.id } : {}) });
      return { status: "skipped", reason: "cooldown", lead: lead ?? undefined };
    }

    const lead = await findOrCreateLead(business.id, phone);
    const conversation = await findOrCreateConversation(business, lead, "WHATSAPP");
    const waFrom = whatsappSenderFor(business);
    const e = env();
    const opening = buildRescueOpeningMessage(business);

    let channel: RescueChannel = "NONE";
    let sentBody = opening;
    let sid: string | null = null;

    if (waFrom) {
      const useTemplate = !e.TWILIO_WHATSAPP_SANDBOX && Boolean(business.whatsappTemplateSid);
      if (!e.TWILIO_WHATSAPP_SANDBOX && !business.whatsappTemplateSid) {
        log.warn("Producción sin whatsappTemplateSid: se intenta texto libre (fallará fuera de la ventana de 24h)", { business: business.slug });
      }
      const res = useTemplate
        ? await messaging.sendWhatsAppTemplate({
            from: waFrom,
            to: phone,
            contentSid: business.whatsappTemplateSid!,
            variables: { "1": business.name },
          })
        : await messaging.sendWhatsAppText({ from: waFrom, to: phone, body: opening });

      if (res.ok) {
        channel = "WHATSAPP";
        sid = res.sid;
        if (useTemplate) sentBody = `[Plantilla WhatsApp] ${opening}`;
      } else if (business.smsFallbackEnabled) {
        log.info("WhatsApp no disponible, probando SMS", { business: business.slug, to: maskPhone(phone), code: res.code });
        const smsFrom = smsSenderFor(business);
        if (smsFrom) {
          const body = smsFallbackBody(business);
          const sms = await messaging.sendSms({ from: smsFrom, to: phone, body });
          if (sms.ok) {
            channel = "SMS";
            sid = sms.sid;
            sentBody = body;
          }
        }
      }
    } else {
      log.error("El negocio no tiene remitente de WhatsApp configurado", { business: business.slug });
      await markCall(callLog, { rescueTriggered: false, rescueSkipReason: "no_sender", leadId: lead.id });
      return { status: "skipped", reason: "no_sender", lead, conversation };
    }

    if (channel === "NONE") {
      await markCall(callLog, { rescueTriggered: false, rescueSkipReason: "send_failed", leadId: lead.id });
      return { status: "skipped", reason: "send_failed", lead, conversation };
    }

    const conv =
      channel === "SMS" && conversation.channel !== "SMS"
        ? await db.conversation.update({ where: { id: conversation.id }, data: { channel: "SMS" } })
        : conversation;

    await recordMessage({ conversationId: conv.id, direction: "OUTBOUND", sender: "AI", body: sentBody, twilioMessageSid: sid });
    const updatedLead = await db.lead.update({ where: { id: lead.id }, data: { lastRescueAt: new Date() } });
    await markCall(callLog, { rescueTriggered: true, rescueChannel: channel, rescueSkipReason: null, leadId: lead.id });

    log.info("Rescate enviado", { business: business.slug, to: maskPhone(phone), channel });
    return { status: "sent", channel, lead: updatedLead, conversation: conv };
  } catch (err) {
    log.error("Error en el motor de rescate", { business: business.slug, callLog: callLog.id, error: err });
    await markCall(callLog, { rescueTriggered: false, rescueSkipReason: "send_failed" }).catch(() => undefined);
    return { status: "skipped", reason: "send_failed" };
  }
}

