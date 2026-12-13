import "server-only";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { getCurrentUser, type CurrentUser } from "@/lib/auth";
import { AccessError } from "@/lib/access";
import { createLogger } from "@/lib/logger";

const log = createLogger("api");

export function jsonError(message: string, status = 400, details?: unknown) {
  return NextResponse.json({ error: message, details }, { status });
}

/** Envuelve un handler interno: exige sesión y traduce errores a JSON. */
export function withUser<Args extends unknown[]>(
  handler: (user: CurrentUser, ...args: Args) => Promise<Response>,
  opts: { adminOnly?: boolean } = {},
) {
  return async (...args: Args): Promise<Response> => {
    try {
      const user = await getCurrentUser();
      if (!user) return jsonError("No autenticado", 401);
      if (opts.adminOnly && user.role !== "ADMIN") return jsonError("Solo administradores", 403);
      return await handler(user, ...args);
    } catch (err) {
      if (err instanceof ZodError) return jsonError("Datos no válidos", 422, err.flatten());
      if (err instanceof AccessError) return jsonError(err.message, err.status);
      log.error("Error no controlado en API interna", { error: err });
      return jsonError("Error interno del servidor", 500);
    }
  };
}
