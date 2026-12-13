/**
 * Sesiones JWT firmadas (HS256) en cookie HTTP-only.
 * Compatible con Edge runtime (se usa también en el middleware).
 */
import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "rescateia_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 días

export type SessionPayload = {
  sub: string; // userId
  role: "ADMIN" | "CLIENT";
  businessId: string | null;
  name: string;
  email: string;
};

function secretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET no está configurado o tiene menos de 32 caracteres");
  }
  return new TextEncoder().encode(secret);
}

export async function signSession(payload: SessionPayload): Promise<string> {
  return new SignJWT({ role: payload.role, businessId: payload.businessId, name: payload.name, email: payload.email })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(secretKey());
}

export async function verifySession(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
    if (!payload.sub || (payload.role !== "ADMIN" && payload.role !== "CLIENT")) return null;
    return {
      sub: payload.sub,
      role: payload.role,
      businessId: (payload.businessId as string | null) ?? null,
      name: String(payload.name ?? ""),
      email: String(payload.email ?? ""),
    };
  } catch {
    return null;
  }
}
