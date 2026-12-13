import { after } from "next/server";
import { db } from "@/lib/db";
import { createLogger, maskPhone } from "@/lib/logger";
import { normalizePhone } from "@/lib/phone";
import { emptyMessagingTwiml, parseTwilioWebhook } from "@/services/twilio.service";
import { findBusinessByTwilioNumber } from "@/services/telephony.service";
import { findOrCreateLead } from "@/services/lead.service";
import { findOrCreateConversation, handleInboundMessage, recordMessage } from "@/services/conversation.service";
import { env } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const log = createLogger("webhook:whatsapp");

/**
 * Identifica el negocio del mensaje entrante.
 * - Producción: cada negocio tiene su número WhatsApp = twilioPhoneNumber.
 * - Sandbox (un único número compartido): se usa la conversación más reciente de ese cliente.
 */
async function resolveBusiness(to: string, customerPhone: string) {
  const direct = await findBusinessByTwilioNumber(to);
  if (direct) return direct;
  const sharedSender = env().TWILIO_WHATSAPP_FROM;
  if (sharedSender && normalizePhone(sharedSender) === normalizePhone(to)) {
    const lead = await db.lead.findFirst({
      where: { phone: customerPhone, isSimulation: false },
      orderBy: { updatedAt: "desc" },
      include: { business: true },
    });
    return lead?.business ?? null;
  }
  return null;
}

export async function POST(req: Request) {
  try {
    const { valid, params } = await parseTwilioWebhook(req, "/api/webhooks/twilio/whatsapp");
    if (!valid) return new Response("Firma no válida", { status: 403 });

    const from = normalizePhone(params.From);
    const to = params.To ?? "";
    const body = (params.Body ?? "").trim();
    const messageSid = params.MessageSid ?? params.SmsMessageSid;

    if (!from || (!body && !params.NumMedia)) return emptyMessagingTwiml();

    // Idempotencia: Twilio puede reintentar el webhook.
    if (messageSid && (await db.message.findUnique({ where: { twilioMessageSid: messageSid }, select: { id: true } }))) {
      return emptyMessagingTwiml();
    }

    const business = await resolveBusiness(to, from);
    if (!business) {
      log.warn("Mensaje entrante sin negocio asociado", { to, from: maskPhone(from) });
      return emptyMessagingTwiml();
    }

    const isSms = !String(params.From ?? "").startsWith("whatsapp:");
    const lead = await findOrCreateLead(business.id, from);
    const conversation = await findOrCreateConversation(business, lead, isSms ? "SMS" : "WHATSAPP");
    const text = body || "[El cliente ha enviado un archivo multimedia]";

    // Respondemos a Twilio al instante; la IA trabaja en segundo plano y responde vía API.
    after(async () => {
      try {
        if (!business.isActive) {
          await recordMessage({ conversationId: conversation.id, direction: "INBOUND", sender: "CUSTOMER", body: text, twilioMessageSid: messageSid });
          return;
        }
        await handleInboundMessage({ business, conversation, lead, body: text, twilioMessageSid: messageSid });
      } catch (err) {
        log.error("Error procesando mensaje entrante", { conversation: conversation.id, error: err });
      }
    });

    return emptyMessagingTwiml();
  } catch (err) {
    log.error("Error en webhook de WhatsApp", { error: err });
    return emptyMessagingTwiml();
  }
}
