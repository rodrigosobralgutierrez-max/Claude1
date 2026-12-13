import "server-only";
import type { Business } from "@prisma/client";
import { db } from "@/lib/db";
import { buildRescueOpeningMessage } from "@/services/ai.prompt";
import { recordMessage } from "@/services/conversation.service";

/**
 * Simula una llamada perdida: crea CallLog SIMULATED, lead de demo y
 * conversación SIMULATOR con el primer mensaje de rescate. No usa Twilio.
 */
export async function startSimulation(business: Business, callerPhone?: string) {
  const phone = callerPhone || `+346${String(Math.floor(10_000_000 + Math.random() * 89_999_999))}`;
  const lead = await db.lead.create({ data: { businessId: business.id, phone, isSimulation: true, status: "NEW", lastRescueAt: new Date() } });
  const conversation = await db.conversation.create({ data: { businessId: business.id, leadId: lead.id, channel: "SIMULATOR" } });
  await db.callLog.create({
    data: {
      businessId: business.id,
      fromPhone: phone,
      toPhone: business.twilioPhoneNumber ?? "simulador",
      status: "SIMULATED",
      rescueTriggered: true,
      rescueChannel: "SIMULATOR",
      leadId: lead.id,
    },
  });
  await recordMessage({ conversationId: conversation.id, direction: "OUTBOUND", sender: "SYSTEM", body: `📞 Llamada perdida simulada desde ${phone}. Rescate disparado en < 15 s.` });
  await recordMessage({ conversationId: conversation.id, direction: "OUTBOUND", sender: "AI", body: buildRescueOpeningMessage(business) });
  return { lead, conversation };
}
