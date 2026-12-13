/* Logger estructurado mínimo (JSON en producción, legible en desarrollo). */
type Level = "debug" | "info" | "warn" | "error";
type Ctx = Record<string, unknown>;

function serializeError(err: unknown): Ctx {
  if (err instanceof Error) {
    const extra = err as Error & { code?: unknown; status?: unknown; moreInfo?: unknown };
    return { message: err.message, name: err.name, code: extra.code, status: extra.status, stack: err.stack?.split("\n").slice(0, 4).join("\n") };
  }
  return { message: String(err) };
}

function write(level: Level, scope: string, msg: string, ctx?: Ctx) {
  const payload: Ctx = { ...ctx };
  if (payload.error !== undefined) payload.error = serializeError(payload.error);
  if (process.env.NODE_ENV === "production") {
    console[level === "debug" ? "log" : level](JSON.stringify({ ts: new Date().toISOString(), level, scope, msg, ...payload }));
  } else {
    const hasCtx = Object.keys(payload).length > 0;
    console[level === "debug" ? "log" : level](`[${level.toUpperCase()}] [${scope}] ${msg}`, hasCtx ? payload : "");
  }
}

export function createLogger(scope: string) {
  return {
    debug: (msg: string, ctx?: Ctx) => write("debug", scope, msg, ctx),
    info: (msg: string, ctx?: Ctx) => write("info", scope, msg, ctx),
    warn: (msg: string, ctx?: Ctx) => write("warn", scope, msg, ctx),
    error: (msg: string, ctx?: Ctx) => write("error", scope, msg, ctx),
  };
}

/** Enmascara un teléfono para logs: +34612345678 -> +34612***678 */
export function maskPhone(phone?: string | null): string {
  if (!phone) return "";
  return phone.length > 7 ? `${phone.slice(0, 6)}***${phone.slice(-3)}` : "***";
}
