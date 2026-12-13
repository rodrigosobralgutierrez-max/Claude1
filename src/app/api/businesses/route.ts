import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { jsonError, withUser } from "@/lib/api";
import { hashPassword } from "@/lib/auth";
import { businessCreateSchema } from "@/lib/validators";
import { slugify } from "@/lib/utils";

export const runtime = "nodejs";

export const GET = withUser(async (user) => {
  const businesses = await db.business.findMany({
    where: user.role === "ADMIN" ? {} : { id: user.businessId ?? "__none__" },
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { leads: true, callLogs: true, users: true } } },
  });
  return NextResponse.json({ businesses });
});

export const POST = withUser(
  async (_user, req: Request) => {
    const { clientUser, ...data } = businessCreateSchema.parse(await req.json());
    const slug = data.slug || slugify(data.name);
    try {
      const business = await db.$transaction(async (tx) => {
        const created = await tx.business.create({ data: { ...data, slug } });
        if (clientUser) {
          await tx.user.create({
            data: { email: clientUser.email, name: clientUser.name, passwordHash: await hashPassword(clientUser.password), role: "CLIENT", businessId: created.id },
          });
        }
        return created;
      });
      return NextResponse.json({ business }, { status: 201 });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        const target = (err.meta?.target as string[] | undefined)?.join(", ") ?? "campo único";
        return jsonError(`Ya existe un registro con ese valor (${target})`, 409);
      }
      throw err;
    }
  },
  { adminOnly: true },
);
