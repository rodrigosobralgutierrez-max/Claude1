import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { jsonError, withUser } from "@/lib/api";
import { assertBusinessAccess } from "@/lib/access";
import { conversationPatchSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export const GET = withUser(async (user, _req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const conversation = await db.conversation.findUnique({
    where: { id },
    include: {
      lead: true,
      business: { select: { id: true, name: true, averageTicketEur: true, ownerNotificationWhatsApp: true, timezone: true } },
      messages: { orderBy: { createdAt: "asc" }, take: 300 },
    },
  });
  if (!conversation) return jsonError("Conversación no encontrada", 404);
  assertBusinessAccess(user, conversation.businessId);
  return NextResponse.json({ conversation });
});

export const PATCH = withUser(async (user, req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const existing = await db.conversation.findUnique({ where: { id }, select: { businessId: true } });
  if (!existing) return jsonError("Conversación no encontrada", 404);
  assertBusinessAccess(user, existing.businessId);
  const data = conversationPatchSchema.parse(await req.json());
  const conversation = await db.conversation.update({ where: { id }, data });
  if (data.aiPaused !== undefined) {
    await db.message.create({
      data: {
        conversationId: id,
        direction: "OUTBOUND",
        sender: "SYSTEM",
        body: data.aiPaused ? `IA pausada por ${user.name}. Responde el equipo.` : `IA reactivada por ${user.name}.`,
      },
    });
  }
  return NextResponse.json({ conversation });
});
