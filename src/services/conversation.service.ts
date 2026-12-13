import "server-only";
import type { Business, Channel, Conversation, Lead, Message, MessageSender } from "@prisma/client";
import { db } from "@/lib/db";
import { createLogger, maskPhone } from "@/lib/logger";
import { HISTORY_LIMIT, runAgentTurn, type ChatTurn, type ToolEvent } from "@/services/ai.service";
import { applyLeadUpdate } from "@/services/lead.service";
import { notifyOwnerAndHandoff } from "@/services/notification.service";
import { messaging, smsSenderFor, whatsappSenderFor } from "@/services/twilio.service";

const log = createLogger("conversation");

export async function findOrCreateConversation(business: Business, lead: Lead, channel: Channel): Promise<Conversation> {
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000);
  const existing = await db.conversation.findFirst({
    where: { businessId: business.id, leadId: lead.id, isClosed: false, lastMessageAt: { gte: sevenDaysAgo } },
    orderBy: { lastMessageAt: "desc" },
  });
  if (existing) return existing;
  return db.conversation.create({ data: { businessId: business.id, leadId: lead.id, channel } });
}

export async function recordMessage(params: {
  conversationId: string;
  direction: "INBOUND" | "OUTBOUND";
  sender: MessageSender;
  body: string;
  twilioMessageSid?: string | null;
}): Promise<Message> {
  const now = new Date();
  const [message] = await db.$transaction([
    db.message.create({
      data: {
        conversationId: params.conversationId,
        direction: params.direction,
        sender: params.sender,
        body: params.body,
        twilioMessageSid: params.twilioMessageSid ?? null,
      },
    }),
    db.conversation.update({
      where: { id: params.conversationId },
      data: { lastMessageAt: now, ...(params.direction === "INBOUND" ? { lastInboundAt: now } : {}) },
    }),
  ]);
  return message;
}

/** Envía un texto al cliente por el canal de la conversación (o nada en el simulador). */
export async function deliverToCustomer(business: Business, conversation: Conversation, phone: string, body: string) {
  if (conversation.channel === "SIMULATOR") return { ok: true as const, sid: null };
  if (conversation.channel === "SMS") {
    const from = smsSenderFor(business);
    if (!from) return { ok: false as const, error: "El negocio no tiene número para SMS", channelUnavailable: false };
    return messaging.sendSms({ from, to: phone, body });
  }
  const from = whatsappSenderFor(business);
  if (!from) return { ok: false as const, error: "El negocio no tiene remitente de WhatsApp", channelUnavailable: false };
  return messaging.sendWhatsAppText({ from, to: phone, body });
}

async function loadHistory(conversationId: string): Promise<ChatTurn[]> {
  const rows = await db.message.findMany({
    where: { conversationId, sender: { not: "SYSTEM" } },
    orderBy: { createdAt: "desc" },
    take: HISTORY_LIMIT,
  });
  return rows.reverse().map((m) => ({ role: m.sender === "CUSTOMER" ? "user" : "assistant", content: m.body }));
}

export type InboundResult = {
  paused: boolean;
  reply: string | null;
  toolEvents: ToolEvent[];
  ownerNotified: boolean;
  lead: Lead;
  provider?: string;
  model?: string;
};

/**
 * Procesa un mensaje entrante del cliente: lo guarda, y si la IA no está
 * pausada genera la respuesta (con tool calling sobre el CRM) y la envía.
 */
export async function handleInboundMessage(params: {
  business: Business;
  conversation: Conversation;
  lead: Lead;
  body: string;
  twilioMessageSid?: string | null;
}): Promise<InboundResult> {
  const { business, conversation, body } = params;
  const simulate = conversation.channel === "SIMULATOR";

  await recordMessage({ conversationId: conversation.id, direction: "INBOUND", sender: "CUSTOMER", body, twilioMessageSid: params.twilioMessageSid });

  let lead = params.lead;
  if (lead.status === "NEW") lead = await db.lead.update({ where: { id: lead.id }, data: { status: "QUALIFYING" } });

  // Re-leer por si el dueño ha pausado la IA mientras tanto.
  const fresh = await db.conversation.findUniqueOrThrow({ where: { id: conversation.id } });
  if (fresh.aiPaused) {
    log.info("IA pausada: mensaje guardado sin respuesta automática", { conversation: conversation.id });
    return { paused: true, reply: null, toolEvents: [], ownerNotified: false, lead };
  }

  const history = await loadHistory(conversation.id);
  let ownerNotified = false;

  const result = await runAgentTurn(
    { business, lead, history },
    {
      updateLeadInfo: async (input) => {
        lead = await applyLeadUpdate(lead, business, input);
        return `Lead actualizado. Estado: ${lead.status}.`;
      },
      notifyOwnerAndHandoff: async (input) => {
        if (lead.ownerNotified && input.reason === "datos_completos") {
          return "El dueño ya estaba avisado de este lead; no se ha reenviado.";
        }
        const res = await notifyOwnerAndHandoff({ business, lead, conversation: fresh, input, simulate });
        lead = res.lead;
        ownerNotified = true;
        return `Dueño avisado (${res.delivered}). El equipo contactará al cliente. Díselo al cliente con naturalidad.`;
      },
    },
  );

  const send = await deliverToCustomer(business, fresh, lead.phone, result.reply);
  if (!send.ok) log.error("No se pudo enviar la respuesta de la IA", { conversation: conversation.id, to: maskPhone(lead.phone), error: send.error });

  await recordMessage({
    conversationId: conversation.id,
    direction: "OUTBOUND",
    sender: "AI",
    body: result.reply,
    twilioMessageSid: send.ok ? send.sid : null,
  });

  return { paused: false, reply: result.reply, toolEvents: result.toolEvents, ownerNotified, lead, provider: result.provider, model: result.model };
}

/** Mensaje manual del dueño desde el inbox. */
export async function sendManualMessage(params: { conversationId: string; body: string; pauseAi?: boolean }) {
  const conversation = await db.conversation.findUniqueOrThrow({ where: { id: params.conversationId }, include: { business: true, lead: true } });
  const send = await deliverToCustomer(conversation.business, conversation, conversation.lead.phone, params.body);
  if (!send.ok) return { ok: false as const, error: send.error };
  const message = await recordMessage({ conversationId: conversation.id, direction: "OUTBOUND", sender: "HUMAN", body: params.body, twilioMessageSid: send.sid });
  // Cuando el dueño interviene, pausamos la IA para que no se pisen (configurable).
  if (params.pauseAi !== false && !conversation.aiPaused) {
    await db.conversation.update({ where: { id: conversation.id }, data: { aiPaused: true } });
  }
  return { ok: true as const, message };
}
