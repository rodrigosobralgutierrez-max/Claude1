import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { jsonError, withUser } from "@/lib/api";
import { assertBusinessAccess } from "@/lib/access";
import { leadUpdateSchema } from "@/lib/validators";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = withUser(async (user, req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const existing = await db.lead.findUnique({ where: { id }, select: { businessId: true, estimatedValueEur: true, business: { select: { averageTicketEur: true } } } });
  if (!existing) return jsonError("Lead no encontrado", 404);
  assertBusinessAccess(user, existing.businessId);
  const data = leadUpdateSchema.parse(await req.json());
  // Al marcar un lead como ganado sin valor, se usa el ticket medio del negocio.
  if (data.status && ["QUALIFIED", "HANDOFF", "BOOKED"].includes(data.status) && data.estimatedValueEur === undefined && existing.estimatedValueEur == null) {
    data.estimatedValueEur = existing.business.averageTicketEur;
  }
  const lead = await db.lead.update({ where: { id }, data });
  return NextResponse.json({ lead });
});
