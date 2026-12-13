import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import type {
  BetaContentBlockParam,
  BetaMessageParam,
  BetaTextBlockParam,
  BetaTool,
  BetaToolResultBlockParam,
} from "@anthropic-ai/sdk/resources/beta/messages/messages";
import OpenAI from "openai";
import type { Business, Lead } from "@prisma/client";
import { env } from "@/lib/env";
import { createLogger } from "@/lib/logger";
import {
  TOOL_DEFINITIONS,
  buildDynamicSystemPrompt,
  buildStableSystemPrompt,
  notifyOwnerSchema,
  updateLeadInfoSchema,
  type NotifyOwnerInput,
  type ToolName,
  type UpdateLeadInfoInput,
} from "@/services/ai.prompt";

const log = createLogger("ai");

const MAX_TOOL_ITERATIONS = 4;
export const HISTORY_LIMIT = 15;

export type ChatTurn = { role: "user" | "assistant"; content: string };

export type ToolHandlers = {
  updateLeadInfo: (input: UpdateLeadInfoInput) => Promise<string>;
  notifyOwnerAndHandoff: (input: NotifyOwnerInput) => Promise<string>;
};

export type ToolEvent = { name: ToolName; input: unknown; result: string; ok: boolean };

export type AgentResult = {
  reply: string;
  toolEvents: ToolEvent[];
  provider: string;
  model: string;
};

export type AgentContext = {
  business: Business;
  lead: Lead;
  history: ChatTurn[]; // orden cronológico, ya recortado
};

const FALLBACK_REPLY =
  "Perdona, ahora mismo no puedo responderte bien. Le paso tu mensaje al equipo y te contestan en cuanto puedan.";

// ───────────────────────── Utilidades comunes ─────────────────────────

/**
 * Normaliza el historial: fusiona turnos consecutivos del mismo rol y garantiza
 * que empieza por un turno de usuario (requisito de ambos proveedores).
 */
export function normalizeHistory(history: ChatTurn[]): ChatTurn[] {
  const merged: ChatTurn[] = [];
  for (const turn of history) {
    const content = turn.content.trim();
    if (!content) continue;
    const last = merged[merged.length - 1];
    if (last && last.role === turn.role) last.content = `${last.content}\n${content}`;
    else merged.push({ role: turn.role, content });
  }
  if (merged[0]?.role !== "user") {
    merged.unshift({ role: "user", content: "[El cliente ha llamado al negocio y no se ha podido atender la llamada]" });
  }
  return merged;
}

async function executeTool(name: string, rawInput: unknown, handlers: ToolHandlers): Promise<ToolEvent> {
  try {
    if (name === "update_lead_info") {
      const input = updateLeadInfoSchema.parse(rawInput ?? {});
      return { name, input, ok: true, result: await handlers.updateLeadInfo(input) };
    }
    if (name === "notify_owner_and_handoff") {
      const input = notifyOwnerSchema.parse(rawInput ?? {});
      return { name, input, ok: true, result: await handlers.notifyOwnerAndHandoff(input) };
    }
    return { name: name as ToolName, input: rawInput, ok: false, result: `Herramienta desconocida: ${name}` };
  } catch (err) {
    log.warn("Error ejecutando herramienta", { tool: name, error: err });
    return {
      name: name as ToolName,
      input: rawInput,
      ok: false,
      result: `Error: entrada no válida o fallo interno (${err instanceof Error ? err.message.slice(0, 300) : "desconocido"}). Corrige los datos o continúa sin esta acción.`,
    };
  }
}

function cleanReply(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, "$1") // WhatsApp no usa markdown doble
    .replace(/^#+\s*/gm, "")
    .trim();
}

// ───────────────────────── Anthropic ─────────────────────────

let anthropicClient: Anthropic | null = null;
function getAnthropic(): Anthropic {
  if (!anthropicClient) anthropicClient = new Anthropic({ apiKey: env().ANTHROPIC_API_KEY, maxRetries: 2, timeout: 45_000 });
  return anthropicClient;
}

async function runAnthropic(ctx: AgentContext, handlers: ToolHandlers): Promise<AgentResult> {
  const e = env();
  const model = e.ANTHROPIC_MODEL;
  const client = getAnthropic();

  const tools: BetaTool[] = TOOL_DEFINITIONS.map((t) => ({
    name: t.name,
    description: t.description,
    input_schema: t.parameters as unknown as BetaTool["input_schema"],
  }));

  const system: BetaTextBlockParam[] = [
    { type: "text", text: buildStableSystemPrompt(ctx.business), cache_control: { type: "ephemeral" } },
    { type: "text", text: buildDynamicSystemPrompt(ctx.business, ctx.lead) },
  ];

  const messages: BetaMessageParam[] = normalizeHistory(ctx.history).map((t) => ({ role: t.role, content: t.content }));
  const toolEvents: ToolEvent[] = [];
  let lastText = "";

  for (let i = 0; i < MAX_TOOL_ITERATIONS; i++) {
    const response = await client.beta.messages.create({
      model,
      max_tokens: 4000,
      system,
      tools,
      tool_choice: { type: "auto" },
      messages,
      // Chat corto por WhatsApp: esfuerzo bajo = respuestas rápidas y concisas.
      output_config: { effort: "low" },
      ...(e.ANTHROPIC_SERVER_FALLBACKS
        ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
        : {}),
    });

    if (response.stop_reason === "refusal") {
      log.warn("El modelo rechazó la petición", { model, stopDetails: response.stop_details });
      return { reply: lastText || FALLBACK_REPLY, toolEvents, provider: "anthropic", model };
    }

    const text = response.content
      .filter((b) => b.type === "text")
      .map((b) => (b as { text: string }).text)
      .join("\n")
      .trim();
    if (text) lastText = text;

    const toolUses = response.content.filter((b) => b.type === "tool_use") as Array<{ type: "tool_use"; id: string; name: string; input: unknown }>;
    if (response.stop_reason !== "tool_use" || toolUses.length === 0) break;

    // Devolvemos el contenido tal cual (incluidos bloques de thinking/fallback) para mantener el hilo.
    messages.push({ role: "assistant", content: response.content as unknown as BetaContentBlockParam[] });

    const results: BetaToolResultBlockParam[] = [];
    for (const tu of toolUses) {
      const ev = await executeTool(tu.name, tu.input, handlers);
      toolEvents.push(ev);
      results.push({ type: "tool_result", tool_use_id: tu.id, content: ev.result, is_error: !ev.ok });
    }
    messages.push({ role: "user", content: results });
  }

  return { reply: cleanReply(lastText) || FALLBACK_REPLY, toolEvents, provider: "anthropic", model };
}

// ───────────────────────── OpenAI ─────────────────────────

let openaiClient: OpenAI | null = null;
function getOpenAI(): OpenAI {
  if (!openaiClient) openaiClient = new OpenAI({ apiKey: env().OPENAI_API_KEY, maxRetries: 2, timeout: 45_000 });
  return openaiClient;
}

async function runOpenAI(ctx: AgentContext, handlers: ToolHandlers): Promise<AgentResult> {
  const model = env().OPENAI_MODEL;
  const client = getOpenAI();

  const tools: OpenAI.Chat.Completions.ChatCompletionTool[] = TOOL_DEFINITIONS.map((t) => ({
    type: "function",
    function: { name: t.name, description: t.description, parameters: t.parameters as unknown as Record<string, unknown> },
  }));

  const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
    { role: "system", content: `${buildStableSystemPrompt(ctx.business)}\n\n${buildDynamicSystemPrompt(ctx.business, ctx.lead)}` },
    ...normalizeHistory(ctx.history).map((t) => ({ role: t.role, content: t.content }) as OpenAI.Chat.Completions.ChatCompletionMessageParam),
  ];

  const toolEvents: ToolEvent[] = [];
  let lastText = "";

  for (let i = 0; i < MAX_TOOL_ITERATIONS; i++) {
    const completion = await client.chat.completions.create({ model, messages, tools, tool_choice: "auto", temperature: 0.5 });
    const choice = completion.choices[0];
    if (!choice) break;
    const msg = choice.message;
    if (msg.content?.trim()) lastText = msg.content.trim();

    const calls = (msg.tool_calls ?? []).filter((c) => c.type === "function");
    if (calls.length === 0) break;

    messages.push({ role: "assistant", content: msg.content ?? null, tool_calls: msg.tool_calls });
    for (const call of calls) {
      let parsed: unknown = {};
      try {
        parsed = JSON.parse(call.function.arguments || "{}");
      } catch {
        parsed = null;
      }
      const ev = await executeTool(call.function.name, parsed, handlers);
      toolEvents.push(ev);
      messages.push({ role: "tool", tool_call_id: call.id, content: ev.result });
    }
  }

  return { reply: cleanReply(lastText) || FALLBACK_REPLY, toolEvents, provider: "openai", model };
}

// ───────────────────────── Modo demo (sin API key) ─────────────────────────

/**
 * Agente determinista muy simple para probar el flujo completo sin clave de IA.
 * NO es para producción: solo extrae datos con heurísticas básicas.
 */
async function runMock(ctx: AgentContext, handlers: ToolHandlers): Promise<AgentResult> {
  const lastUser = [...ctx.history].reverse().find((t) => t.role === "user")?.content ?? "";
  const lower = lastUser.toLowerCase();
  const toolEvents: ToolEvent[] = [];
  const lead = { ...ctx.lead };
  const update: UpdateLeadInfoInput = {};

  const nameMatch = lastUser.match(/(?:me llamo|soy|mi nombre es)\s+([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(?:\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)?)/i);
  if (nameMatch && !lead.customerName) update.customerName = nameMatch[1];

  if (!lead.serviceNeeded && lastUser.length > 12 && !nameMatch) update.serviceNeeded = lastUser.slice(0, 120);

  if (/(urgente|dolor|duele|hoy|ya mismo|cuanto antes|no arranca|fuga|inundad)/.test(lower)) update.urgency = "HIGH";

  const scheduleMatch = lower.match(/(lunes|martes|miércoles|miercoles|jueves|viernes|sábado|sabado|mañana|esta tarde|por la tarde|por la mañana)[^.,!?]*/);
  if (scheduleMatch && !lead.preferredSchedule) update.preferredSchedule = scheduleMatch[0];

  const merged = { ...lead, ...update };
  update.status = merged.customerName && merged.serviceNeeded && merged.preferredSchedule ? "QUALIFIED" : "QUALIFYING";

  if (Object.keys(update).length > 0) {
    const ev = await executeTool("update_lead_info", update, handlers);
    toolEvents.push(ev);
  }

  let reply: string;
  const usted = ctx.business.aiTone === "USTED";
  if (!merged.serviceNeeded) reply = usted ? "¿Me cuenta brevemente qué necesita?" : "¿Me cuentas brevemente qué necesitas?";
  else if (!merged.customerName) reply = usted ? "Perfecto, tomo nota. ¿Me dice su nombre, por favor?" : "Genial, lo apunto. ¿Cómo te llamas?";
  else if (!merged.preferredSchedule)
    reply = usted ? `Gracias, ${merged.customerName}. ¿Qué día y franja le vendría mejor?` : `Gracias, ${merged.customerName}. ¿Qué día y a qué hora te vendría mejor?`;
  else {
    if (!ctx.lead.ownerNotified) {
      const ev = await executeTool(
        "notify_owner_and_handoff",
        {
          reason: "datos_completos",
          status: "QUALIFIED",
          summary: `${merged.customerName} necesita: ${merged.serviceNeeded}. Disponibilidad: ${merged.preferredSchedule}. Urgencia: ${merged.urgency}.`,
        },
        handlers,
      );
      toolEvents.push(ev);
    }
    reply = usted
      ? `Perfecto, ${merged.customerName}. Paso todo al equipo y le confirman la cita enseguida.${ctx.business.bookingUrl ? ` Si lo prefiere, puede reservar aquí: ${ctx.business.bookingUrl}` : ""}`
      : `¡Perfecto, ${merged.customerName}! Paso todo al equipo y te confirman la cita enseguida.${ctx.business.bookingUrl ? ` Si prefieres, puedes reservar aquí: ${ctx.business.bookingUrl}` : ""}`;
  }

  return { reply, toolEvents, provider: "mock", model: "demo-heuristico" };
}

// ───────────────────────── API pública ─────────────────────────

export function activeProvider(): { provider: "anthropic" | "openai" | "mock"; model: string; configured: boolean } {
  const e = env();
  if (e.LLM_PROVIDER === "anthropic") return { provider: "anthropic", model: e.ANTHROPIC_MODEL, configured: Boolean(e.ANTHROPIC_API_KEY) };
  if (e.LLM_PROVIDER === "openai") return { provider: "openai", model: e.OPENAI_MODEL, configured: Boolean(e.OPENAI_API_KEY) };
  return { provider: "mock", model: "demo-heuristico", configured: true };
}

/**
 * Ejecuta un turno del agente: construye el contexto, deja que el modelo llame
 * a las herramientas del CRM y devuelve el texto final para el cliente.
 * Nunca lanza: ante cualquier fallo devuelve un mensaje de respaldo.
 */
export async function runAgentTurn(ctx: AgentContext, handlers: ToolHandlers): Promise<AgentResult> {
  const p = activeProvider();
  const history = ctx.history.slice(-HISTORY_LIMIT);
  try {
    if (!p.configured) {
      log.warn(`Proveedor ${p.provider} sin API key: usando modo demo heurístico`);
      return await runMock({ ...ctx, history }, handlers);
    }
    if (p.provider === "anthropic") return await runAnthropic({ ...ctx, history }, handlers);
    if (p.provider === "openai") return await runOpenAI({ ...ctx, history }, handlers);
    return await runMock({ ...ctx, history }, handlers);
  } catch (err) {
    if (err instanceof Anthropic.APIError) log.error("Error de la API de Anthropic", { status: err.status, error: err });
    else if (err instanceof OpenAI.APIError) log.error("Error de la API de OpenAI", { status: err.status, error: err });
    else log.error("Error ejecutando el agente", { error: err });
    return { reply: FALLBACK_REPLY, toolEvents: [], provider: p.provider, model: p.model };
  }
}
