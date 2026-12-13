"use client";

import { useEffect, useRef, useState } from "react";
import { BellRing, Bot, CheckCircle2, Loader2, PhoneCall, PhoneMissed, RotateCcw, Send, Sparkles, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { ChatMessages } from "@/components/chat/chat-messages";
import { LeadSummary } from "@/components/chat/lead-panel";
import type { ConversationDetail, LeadData } from "@/components/chat/types";
import { LEAD_STATUS_LABEL, URGENCY_LABEL } from "@/lib/labels";
import { cn } from "@/lib/utils";

type Biz = { id: string; name: string; vertical: string };
type ToolEvent = { name: "update_lead_info" | "notify_owner_and_handoff"; input: Record<string, unknown>; result: string; ok: boolean };
type TimelineItem = { id: string; at: Date; kind: "call" | "rescue" | "update" | "notify" | "info" | "error"; title: string; detail?: string };

const FIELD_LABEL: Record<string, string> = {
  customerName: "nombre",
  serviceNeeded: "servicio",
  urgency: "urgencia",
  preferredSchedule: "fecha preferida",
  notes: "notas",
  status: "estado",
  estimatedValueEur: "valor estimado",
};

const SUGGESTIONS: Record<string, string[]> = {
  default: ["Hola, quería pedir cita", "¿Cuánto cuesta?", "Es urgente, ¿podéis hoy?"],
  taller: ["Hola, me chirrían los frenos del coche", "Tengo un Seat Ibiza del 2016", "Me llamo Carlos", "Mañana por la mañana me viene bien"],
  clinica: ["Hola, me duele mucho una muela", "Me llamo Ana García", "¿Podría ir hoy por la tarde?", "¿Trabajan con Sanitas?"],
};

function suggestionsFor(b?: Biz) {
  if (!b) return SUGGESTIONS.default;
  const v = b.vertical.toLowerCase();
  if (v.includes("taller")) return SUGGESTIONS.taller;
  if (v.includes("dental") || v.includes("clínica") || v.includes("clinica")) return SUGGESTIONS.clinica;
  return SUGGESTIONS.default;
}

export function SimulatorView({ businesses, ai }: { businesses: Biz[]; ai: { provider: string; model: string; configured: boolean } }) {
  const [businessId, setBusinessId] = useState(businesses[0]?.id ?? "");
  const [phase, setPhase] = useState<"idle" | "ringing" | "missed" | "chat">("idle");
  const [conversation, setConversation] = useState<ConversationDetail | null>(null);
  const [draft, setDraft] = useState("");
  const [thinking, setThinking] = useState(false);
  const [timeline, setTimeline] = useState<TimelineItem[]>([]);
  const [highlight, setHighlight] = useState<string[]>([]);
  const [ownerAlert, setOwnerAlert] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rescueMs, setRescueMs] = useState<number | null>(null);
  const highlightTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const business = businesses.find((b) => b.id === businessId);
  const aiReal = ai.configured && ai.provider !== "mock";

  function push(item: Omit<TimelineItem, "id" | "at">) {
    setTimeline((t) => [{ ...item, id: crypto.randomUUID(), at: new Date() }, ...t]);
  }

  async function refresh(id: string) {
    const res = await fetch(`/api/conversations/${id}`, { cache: "no-store" });
    if (res.ok) setConversation((await res.json()).conversation);
  }

  useEffect(() => () => {
    if (highlightTimer.current) clearTimeout(highlightTimer.current);
  }, []);

  function reset() {
    setPhase("idle");
    setConversation(null);
    setTimeline([]);
    setOwnerAlert(null);
    setError(null);
    setHighlight([]);
    setRescueMs(null);
  }

  async function simulateCall() {
    if (!businessId) return;
    reset();
    setPhase("ringing");
    push({ kind: "call", title: "Llamada entrante", detail: `Al número de ${business?.name}` });
    const t0 = performance.now();
    await new Promise((r) => setTimeout(r, 1800));
    setPhase("missed");
    push({ kind: "call", title: "Nadie contesta: llamada perdida", detail: "Se dispara el rescate automático" });
    try {
      const res = await fetch("/api/simulator/start", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ businessId }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "No se pudo iniciar la simulación");
      await new Promise((r) => setTimeout(r, 700));
      await refresh(data.conversationId);
      setRescueMs(Math.round(performance.now() - t0 - 1800));
      setPhase("chat");
      push({ kind: "rescue", title: "WhatsApp de rescate enviado", detail: "El cliente recibe el mensaje en segundos" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
      setPhase("idle");
    }
  }

  async function sendAsCustomer(text?: string) {
    const body = (text ?? draft).trim();
    if (!conversation || !body || thinking) return;
    setDraft("");
    setError(null);
    // Pintamos el mensaje del cliente al instante
    setConversation((c) => (c ? { ...c, messages: [...c.messages, { id: `tmp-${Date.now()}`, direction: "INBOUND", sender: "CUSTOMER", body, createdAt: new Date().toISOString() }] } : c));
    setThinking(true);
    try {
      const res = await fetch("/api/simulator/message", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ conversationId: conversation.id, body }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error del agente");

      const events = (data.toolEvents ?? []) as ToolEvent[];
      const changed = new Set<string>();
      for (const ev of events) {
        if (ev.name === "update_lead_info" && ev.ok) {
          const fields = Object.entries(ev.input)
            .filter(([, v]) => v !== undefined && v !== null && v !== "")
            .map(([k, v]) => {
              changed.add(k);
              const val = k === "status" ? LEAD_STATUS_LABEL[v as LeadData["status"]] : k === "urgency" ? URGENCY_LABEL[v as LeadData["urgency"]] : String(v);
              return `${FIELD_LABEL[k] ?? k}: ${val}`;
            });
          push({ kind: "update", title: "La IA ha actualizado el CRM", detail: fields.join(" · ") });
        } else if (ev.name === "notify_owner_and_handoff" && ev.ok) {
          changed.add("status");
          setOwnerAlert(String(ev.input.summary ?? ""));
          push({ kind: "notify", title: "🔔 Alerta enviada al dueño por WhatsApp", detail: String(ev.input.summary ?? "") });
        } else if (!ev.ok) {
          push({ kind: "error", title: `Herramienta con error: ${ev.name}`, detail: ev.result });
        }
      }
      setHighlight([...changed]);
      if (highlightTimer.current) clearTimeout(highlightTimer.current);
      highlightTimer.current = setTimeout(() => setHighlight([]), 2500);
      await refresh(conversation.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error del agente");
    } finally {
      setThinking(false);
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="space-y-4">
        <Card>
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
            <Select value={businessId} onChange={(e) => { setBusinessId(e.target.value); reset(); }} aria-label="Negocio" className="sm:max-w-xs">
              {businesses.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </Select>
            <div className="flex gap-2">
              <Button variant="brand" size="lg" onClick={simulateCall} disabled={!businessId || phase === "ringing" || phase === "missed"}>
                {phase === "ringing" || phase === "missed" ? <Loader2 className="animate-spin" /> : <PhoneMissed />}
                Simular llamada perdida
              </Button>
              {phase !== "idle" && (
                <Button variant="outline" size="lg" onClick={reset} aria-label="Reiniciar">
                  <RotateCcw />
                </Button>
              )}
            </div>
            <div className={cn("whitespace-nowrap text-xs sm:ml-auto", aiReal ? "text-emerald-700" : "text-amber-700")}>
              {aiReal ? <span className="flex items-center gap-1"><Sparkles className="h-3.5 w-3.5" /> Motor real de IA · {ai.model}</span> : <span title="Configura ANTHROPIC_API_KEY u OPENAI_API_KEY para usar el motor real">Modo demo sin API key</span>}
            </div>
          </CardContent>
        </Card>

        {/* Teléfono del cliente */}
        <div className="mx-auto w-full max-w-md">
          <div className="overflow-hidden rounded-[2.2rem] border-[10px] border-zinc-900 bg-zinc-900 shadow-2xl">
            <div className="flex items-center gap-3 bg-[#008069] px-4 py-3 text-white">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 text-sm font-semibold">{business?.name.charAt(0) ?? "?"}</div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{business?.name ?? "Negocio"}</p>
                <p className="text-[11px] text-white/80">{thinking ? "escribiendo…" : "en línea"}</p>
              </div>
            </div>
            <div className="relative h-[520px] bg-[#efeae2]">
              {phase === "idle" && (
                <div className="flex h-full flex-col items-center justify-center gap-3 px-8 text-center text-zinc-500">
                  <PhoneCall className="h-10 w-10" />
                  <p className="text-sm">Pulsa <strong>Simular llamada perdida</strong> para ver cómo RescateIA recupera al cliente en tiempo real.</p>
                </div>
              )}
              {(phase === "ringing" || phase === "missed") && (
                <div className="flex h-full flex-col items-center justify-center gap-4 bg-gradient-to-b from-zinc-800 to-zinc-900 text-white">
                  <div className={cn("flex h-20 w-20 items-center justify-center rounded-full", phase === "ringing" ? "animate-pulse bg-emerald-500" : "bg-red-500")}>
                    {phase === "ringing" ? <PhoneCall className="h-9 w-9" /> : <PhoneMissed className="h-9 w-9" />}
                  </div>
                  <p className="text-lg font-medium">{phase === "ringing" ? "Llamando…" : "Llamada perdida"}</p>
                  <p className="text-sm text-white/70">{business?.name}</p>
                </div>
              )}
              {phase === "chat" && conversation && (
                <div className="scrollbar-thin h-full overflow-y-auto">
                  <ChatMessages messages={conversation.messages.filter((m) => m.sender !== "SYSTEM")} perspective="customer" typing={thinking} />
                </div>
              )}
            </div>
            <form
              className="flex items-center gap-2 bg-[#f0f2f5] p-2"
              onSubmit={(e) => {
                e.preventDefault();
                sendAsCustomer();
              }}
            >
              <Input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={phase === "chat" ? "Escribe como si fueras el cliente…" : "Primero simula una llamada"} disabled={phase !== "chat"} className="rounded-full" aria-label="Mensaje del cliente" />
              <Button type="submit" size="icon" className="rounded-full bg-[#008069] hover:bg-[#006e5a]" disabled={phase !== "chat" || thinking || !draft.trim()} aria-label="Enviar">
                {thinking ? <Loader2 className="animate-spin" /> : <Send />}
              </Button>
            </form>
          </div>
          {phase === "chat" && (
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              {suggestionsFor(business).map((s) => (
                <button key={s} onClick={() => sendAsCustomer(s)} disabled={thinking} className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs text-zinc-700 hover:border-emerald-300 hover:bg-emerald-50 disabled:opacity-50">
                  {s}
                </button>
              ))}
            </div>
          )}
          {error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-center text-sm text-red-700">{error}</p>}
        </div>
      </div>

      {/* Panel lateral en vivo */}
      <div className="space-y-4">
        {rescueMs !== null && (
          <div className="flex items-center gap-3 rounded-xl bg-emerald-600 px-4 py-3 text-white shadow">
            <Zap className="h-5 w-5" />
            <div>
              <p className="text-sm font-semibold">Cliente rescatado en {(rescueMs / 1000).toFixed(1)} s</p>
              <p className="text-xs text-emerald-100">Antes de que llame a la competencia.</p>
            </div>
          </div>
        )}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Bot className="h-4 w-4 text-emerald-600" /> Datos extraídos por la IA</CardTitle>
            <CardDescription>Se actualizan en directo mientras el cliente escribe.</CardDescription>
          </CardHeader>
          <CardContent>
            {conversation ? <LeadSummary lead={conversation.lead} highlight={highlight} /> : <p className="text-sm text-zinc-500">Aún no hay lead. Simula una llamada.</p>}
          </CardContent>
        </Card>

        {ownerAlert && (
          <Card className="border-violet-200">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-violet-800"><BellRing className="h-4 w-4" /> WhatsApp que recibe el dueño</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="rounded-lg bg-[#d9fdd3] p-3 text-sm shadow-sm">
                <p className="font-semibold">🔔 RescateIA · Nuevo lead</p>
                <p className="mt-1 whitespace-pre-line">{ownerAlert}</p>
              </div>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Actividad en vivo</CardTitle>
          </CardHeader>
          <CardContent>
            {timeline.length === 0 ? (
              <p className="text-sm text-zinc-500">Aquí verás cada paso del motor de rescate y del agente.</p>
            ) : (
              <ol className="space-y-3">
                {timeline.map((t) => (
                  <li key={t.id} className="flex gap-3">
                    <span
                      className={cn(
                        "mt-1 h-2.5 w-2.5 shrink-0 rounded-full",
                        t.kind === "notify" ? "bg-violet-500" : t.kind === "update" ? "bg-emerald-500" : t.kind === "rescue" ? "bg-sky-500" : t.kind === "error" ? "bg-red-500" : "bg-zinc-400",
                      )}
                    />
                    <div className="min-w-0">
                      <p className="flex items-center gap-1 text-sm font-medium">
                        {t.kind === "rescue" && <CheckCircle2 className="h-3.5 w-3.5 text-sky-600" />}
                        {t.title}
                      </p>
                      {t.detail && <p className="break-words text-xs text-zinc-500">{t.detail}</p>}
                      <p className="text-[10px] text-zinc-400">{t.at.toLocaleTimeString("es-ES")}</p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
