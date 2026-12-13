import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { jsonError, withUser } from "@/lib/api";
import { assertBusinessAccess } from "@/lib/access";
import { simulatorStartSchema } from "@/lib/validators";
import { startSimulation } from "@/services/simulator.service";

export const runtime = "nodejs";

export const POST = withUser(async (user, req: Request) => {
  const { businessId, callerPhone } = simulatorStartSchema.parse(await req.json());
  assertBusinessAccess(user, businessId);
  const business = await db.business.findUnique({ where: { id: businessId } });
  if (!business) return jsonError("Negocio no encontrado", 404);
  const { conversation, lead } = await startSimulation(business, callerPhone || undefined);
  return NextResponse.json({ conversationId: conversation.id, leadId: lead.id });
});
