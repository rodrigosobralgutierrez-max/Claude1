import "server-only";
import { db } from "@/lib/db";
import type { CurrentUser } from "@/lib/auth";

export class AccessError extends Error {
  status: number;
  constructor(message: string, status = 403) {
    super(message);
    this.status = status;
  }
}

/**
 * Resuelve el negocio sobre el que opera el usuario.
 * - CLIENT: siempre su propio negocio (ignora el solicitado).
 * - ADMIN: el solicitado, o null = "todos los negocios".
 */
export function resolveBusinessScope(user: CurrentUser, requested?: string | null): string | null {
  if (user.role === "CLIENT") {
    if (!user.businessId) throw new AccessError("Tu usuario no tiene un negocio asignado");
    return user.businessId;
  }
  return requested && requested !== "all" ? requested : null;
}

/** Filtro Prisma por negocio según el alcance. */
export function businessWhere(scope: string | null): { businessId?: string } {
  return scope ? { businessId: scope } : {};
}

export function assertBusinessAccess(user: CurrentUser, businessId: string): void {
  if (user.role === "ADMIN") return;
  if (user.businessId !== businessId) throw new AccessError("No tienes acceso a este negocio");
}

export async function listAccessibleBusinesses(user: CurrentUser) {
  return db.business.findMany({
    where: user.role === "ADMIN" ? {} : { id: user.businessId ?? "__none__" },
    select: { id: true, name: true, vertical: true, isActive: true },
    orderBy: { name: "asc" },
  });
}
