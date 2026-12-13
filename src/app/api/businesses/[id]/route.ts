import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { jsonError, withUser } from "@/lib/api";
import { assertBusinessAccess } from "@/lib/access";
import { businessUpdateSchema } from "@/lib/validators";

export const runtime = "nodejs";
type Ctx = { params: Promise<{ id: string }> };

/** Campos que solo gestiona la agencia (ADMIN). */
const ADMIN_ONLY_FIELDS = ["slug", "twilioPhoneNumber", "whatsappTemplateSid"] as const;

export const GET = withUser(async (user, _req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  assertBusinessAccess(user, id);
  const business = await db.business.findUnique({ where: { id } });
  if (!business) return jsonError("Negocio no encontrado", 404);
  return NextResponse.json({ business });
});

export const PATCH = withUser(async (user, req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  assertBusinessAccess(user, id);
  const data = businessUpdateSchema.parse(await req.json());
  if (user.role !== "ADMIN") for (const f of ADMIN_ONLY_FIELDS) delete (data as Record<string, unknown>)[f];
  try {
    const business = await db.business.update({ where: { id }, data });
    return NextResponse.json({ business });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") return jsonError("Ese número o slug ya está en uso por otro negocio", 409);
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") return jsonError("Negocio no encontrado", 404);
    throw err;
  }
});

export const DELETE = withUser(
  async (_user, _req: Request, ctx: Ctx) => {
    const { id } = await ctx.params;
    await db.business.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  },
  { adminOnly: true },
);
