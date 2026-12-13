import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { jsonError, withUser } from "@/lib/api";
import { assertBusinessAccess } from "@/lib/access";
import { simulatorMessageSchema } from "@/lib/validators";
import { handleInboundMessage } from "@/services/conversation.service";

export const runtime = "nodejs";
export const maxDuration = 60;

/** El "cliente" escribe en el simulador: se ejecuta el motor real de IA. */
export const POST = withUser(async (user, req: Request) => {
  const { conversationId, body } = simulatorMessageSchema.parse(await req.json());
  const conversation = await db.conversation.findUnique({ where: { id: conversationId }, include: { business: true, lead: true } });
  if (!conversation || conversation.channel !== "SIMULATOR") return jsonError("Simulación no encontrada", 404);
  assertBusinessAccess(user, conversation.businessId);

  const result = await handleInboundMessage({ business: conversation.business, conversation, lead: conversation.lead, body });
  return NextResponse.json({
    reply: result.reply,
    paused: result.paused,
    toolEvents: result.toolEvents,
    ownerNotified: result.ownerNotified,
    lead: result.lead,
    provider: result.provider,
    model: result.model,
  });
});
