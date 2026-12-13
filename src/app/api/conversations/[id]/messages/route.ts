import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { jsonError, withUser } from "@/lib/api";
import { assertBusinessAccess } from "@/lib/access";
import { manualMessageSchema } from "@/lib/validators";
import { sendManualMessage } from "@/services/conversation.service";

export const runtime = "nodejs";
type Ctx = { params: Promise<{ id: string }> };

/** El dueño envía un mensaje manual (pausa la IA automáticamente). */
export const POST = withUser(async (user, req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const existing = await db.conversation.findUnique({ where: { id }, select: { businessId: true } });
  if (!existing) return jsonError("Conversación no encontrada", 404);
  assertBusinessAccess(user, existing.businessId);
  const { body } = manualMessageSchema.parse(await req.json());
  const res = await sendManualMessage({ conversationId: id, body });
  if (!res.ok) return jsonError(`No se pudo enviar: ${res.error}`, 502);
  return NextResponse.json({ message: res.message });
});
