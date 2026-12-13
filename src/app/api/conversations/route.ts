import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { withUser } from "@/lib/api";
import { resolveBusinessScope } from "@/lib/access";

export const dynamic = "force-dynamic";

/** Lista de conversaciones para la bandeja (excluye las del simulador). */
export const GET = withUser(async (user, req: Request) => {
  const url = new URL(req.url);
  const scope = resolveBusinessScope(user, url.searchParams.get("businessId"));
  const q = url.searchParams.get("q")?.trim();

  const conversations = await db.conversation.findMany({
    where: {
      ...(scope ? { businessId: scope } : {}),
      channel: { not: "SIMULATOR" },
      ...(q
        ? { lead: { OR: [{ phone: { contains: q } }, { customerName: { contains: q, mode: "insensitive" } }, { serviceNeeded: { contains: q, mode: "insensitive" } }] } }
        : {}),
    },
    orderBy: { lastMessageAt: "desc" },
    take: 100,
    include: {
      lead: { select: { id: true, phone: true, customerName: true, status: true, urgency: true, serviceNeeded: true } },
      business: { select: { id: true, name: true } },
      messages: { orderBy: { createdAt: "desc" }, take: 1, select: { body: true, sender: true, createdAt: true } },
    },
  });

  return NextResponse.json({
    conversations: conversations.map((c) => ({
      id: c.id,
      channel: c.channel,
      aiPaused: c.aiPaused,
      lastMessageAt: c.lastMessageAt,
      lead: c.lead,
      business: c.business,
      lastMessage: c.messages[0] ?? null,
    })),
  });
});
