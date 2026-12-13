import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { createSessionCookie, verifyPassword } from "@/lib/auth";
import { loginSchema } from "@/lib/validators";
import { jsonError } from "@/lib/api";
import { createLogger } from "@/lib/logger";

export const runtime = "nodejs";
const log = createLogger("auth");

// Hash ficticio para igualar tiempos cuando el usuario no existe.
const DUMMY_HASH = "$2a$12$C6UzMDM.H6dfI/f/IKcEeO5x6d7eQ9nq6YvWc0b0hZpVQfJ9w8kZ2";

export async function POST(req: Request) {
  try {
    const parsed = loginSchema.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) return jsonError("Introduce un correo y contraseña válidos", 422);
    const { email, password } = parsed.data;

    const user = await db.user.findUnique({ where: { email } });
    const ok = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !ok) return jsonError("Correo o contraseña incorrectos", 401);

    await createSessionCookie({ id: user.id, email: user.email, name: user.name, role: user.role, businessId: user.businessId });
    return NextResponse.json({ ok: true, role: user.role });
  } catch (err) {
    log.error("Error en login", { error: err });
    return jsonError("Error interno", 500);
  }
}
