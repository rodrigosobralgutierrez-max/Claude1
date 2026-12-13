"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Bot, Loader2, MessageSquareOff, PauseCircle, PlayCircle, Search, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { LeadStatusBadge } from "@/components/status-badges";
import { ChatMessages } from "@/components/chat/chat-messages";
import { LeadEditor } from "@/components/chat/lead-panel";
import type { ConversationDetail, LeadData } from "@/components/chat/types";
import { formatPhoneEs } from "@/lib/phone";
import { cn, formatTimeShortEs } from "@/lib/utils";

type ConversationRow = {
  id: string;
  channel: "WHATSAPP" | "SMS" | "SIMULATOR";
  aiPaused: boolean;
  lastMessageAt: string;
  lead: { id: string; phone: string; customerName: string | null; status: LeadData["status"]; urgency: LeadData["urgency"]; serviceNeeded: string | null };
  business: { id: string; name: string };
  lastMessage: { body: string; sender: string; createdAt: string } | null;
};

const POLL_MS = 5000;

export function InboxView({ businessId, initialConversationId, showBusiness }: { businessId: string | null; initialConversationId: string | null; showBusiness: boolean }) {
  const [list, setList] = useState<ConversationRow[] | null>(null);
  const [q, setQ] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(initialConversationId);
  const [detail, setDetail] = useState<ConversationDetail | null>(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadList = useCallback(async () => {
    const p = new URLSearchParams();
    if (businessId) p.set("businessId", businessId);
    if (q.trim()) p.set("q", q.trim());
    const res = await fetch(`/api/conversations?${p.toString()}`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setList(data.conversations);
    }
  }, [businessId, q]);

  const loadDetail = useCallback(async (id: string) => {
    const res = await fetch(`/api/conversations/${id}`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setDetail((prev) => {
        const next = data.conversation as ConversationDetail;
        // Evita re-render si nada cambió (mantiene el scroll estable).
        if (prev && prev.id === next.id && prev.messages.length === next.messages.length && prev.aiPaused === next.aiPaused && JSON.stringify(prev.lead) === JSON.stringify(next.lead)) return prev;
        return next;
      });
    }
  }, []);

  useEffect(() => {
    loadList();
    const t = setInterval(loadList, POLL_MS);
    return () => clearInterval(t);
  }, [loadList]);

  useEffect(() => {
    if (!selectedId) return;
    loadDetail(selectedId);
    const t = setInterval(() => loadDetail(selectedId), POLL_MS);
    return () => clearInterval(t);
  }, [selectedId, loadDetail]);

  // Selecciona la primera conversación en escritorio si no hay ninguna elegida.
  useEffect(() => {
    if (!selectedId && list && list.length > 0 && typeof window !== "undefined" && window.innerWidth >= 1024) setSelectedId(list[0].id);
  }, [list, selectedId]);

  async function send() {
    if (!detail || !draft.trim()) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch(`/api/conversations/${detail.id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: draft }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "No se pudo enviar");
      setDraft("");
      await loadDetail(detail.id);
      loadList();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo enviar");
    } finally {
      setSending(false);
    }
  }

  async function toggleAi() {
    if (!detail) return;
    setToggling(true);
    try {
      await fetch(`/api/conversations/${detail.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aiPaused: !detail.aiPaused }),
      });
      await loadDetail(detail.id);
      loadList();
    } finally {
      setToggling(false);
    }
  }

  return (
    <div className="grid h-full grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)] xl:grid-cols-[320px_minmax(0,1fr)_320px]">
      {/* Columna izquierda: lista */}
      <section className={cn("flex min-h-0 flex-col border-r border-zinc-200 bg-white", selectedId && "hidden lg:flex")} aria-label="Conversaciones">
        <div className="border-b border-zinc-200 p-3">
          <h1 className="mb-2 px-1 text-lg font-semibold">Conversaciones</h1>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-zinc-400" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre, teléfono o servicio" className="pl-8" aria-label="Buscar" />
          </div>
        </div>
        <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">
          {list === null && (
            <div className="flex justify-center p-8 text-zinc-400"><Loader2 className="h-5 w-5 animate-spin" /></div>
          )}
          {list?.length === 0 && <p className="p-6 text-center text-sm text-zinc-500">No hay conversaciones todavía.</p>}
          {list?.map((c) => (
            <button
              key={c.id}
              onClick={() => setSelectedId(c.id)}
              className={cn("flex w-full flex-col gap-1 border-b border-zinc-100 px-4 py-3 text-left hover:bg-zinc-50", selectedId === c.id && "bg-emerald-50/60 hover:bg-emerald-50")}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-sm font-medium">{c.lead.customerName ?? formatPhoneEs(c.lead.phone)}</span>
                <span className="shrink-0 text-xs text-zinc-400">{formatTimeShortEs(c.lastMessageAt)}</span>
              </div>
              {showBusiness && <span className="truncate text-[11px] text-zinc-400">{c.business.name}</span>}
              <p className="line-clamp-1 text-xs text-zinc-500">
                {c.lastMessage ? `${c.lastMessage.sender === "CUSTOMER" ? "" : c.lastMessage.sender === "AI" ? "IA: " : c.lastMessage.sender === "HUMAN" ? "Tú: " : ""}${c.lastMessage.body}` : "Sin mensajes"}
              </p>
              <div className="flex items-center gap-2">
                <LeadStatusBadge status={c.lead.status} />
                {c.aiPaused && <span className="text-[11px] font-medium text-amber-700">IA pausada</span>}
                {c.channel === "SMS" && <span className="text-[11px] font-medium text-zinc-500">SMS</span>}
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Columna central: chat */}
      <section className={cn("flex min-h-0 flex-col bg-[#efeae2]", !selectedId && "hidden lg:flex")} aria-label="Chat">
        {!detail || detail.id !== selectedId ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 text-zinc-500">
            {selectedId ? <Loader2 className="h-5 w-5 animate-spin" /> : <><MessageSquareOff className="h-8 w-8" /><p className="text-sm">Selecciona una conversación</p></>}
          </div>
        ) : (
          <>
            <header className="flex items-center gap-3 border-b border-zinc-200 bg-white px-4 py-2.5">
              <button className="lg:hidden" onClick={() => setSelectedId(null)} aria-label="Volver a la lista">
                <ArrowLeft className="h-5 w-5" />
              </button>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{detail.lead.customerName ?? formatPhoneEs(detail.lead.phone)}</p>
                <p className="truncate text-xs text-zinc-500">
                  {formatPhoneEs(detail.lead.phone)} · {detail.channel === "SMS" ? "SMS" : "WhatsApp"} · {detail.business.name}
                </p>
              </div>
              <Button onClick={toggleAi} disabled={toggling} variant={detail.aiPaused ? "brand" : "warning"} size="sm" className="shrink-0">
                {toggling ? <Loader2 className="animate-spin" /> : detail.aiPaused ? <PlayCircle /> : <PauseCircle />}
                {detail.aiPaused ? "Reactivar IA" : "Pausar IA"}
              </Button>
            </header>
            <div className={cn("flex items-center justify-center gap-2 px-4 py-1.5 text-xs font-medium", detail.aiPaused ? "bg-amber-100 text-amber-900" : "bg-emerald-100 text-emerald-900")}>
              <Bot className="h-3.5 w-3.5" />
              {detail.aiPaused ? "IA en pausa: el equipo responde manualmente." : "IA activa: responde automáticamente a este cliente."}
            </div>
            <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">
              <ChatMessages messages={detail.messages} />
            </div>
            <form
              className="flex items-end gap-2 border-t border-zinc-200 bg-[#f0f2f5] p-3"
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
            >
              <Textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
                rows={1}
                placeholder="Escribe un mensaje manual (pausa la IA automáticamente)…"
                className="min-h-10 resize-none"
                aria-label="Mensaje"
              />
              <Button type="submit" variant="brand" size="icon" disabled={sending || !draft.trim()} aria-label="Enviar">
                {sending ? <Loader2 className="animate-spin" /> : <Send />}
              </Button>
            </form>
            {error && <p className="bg-red-50 px-4 py-1.5 text-xs text-red-700">{error}</p>}
          </>
        )}
      </section>

      {/* Columna derecha: ficha del lead */}
      <aside className="hidden min-h-0 flex-col overflow-y-auto border-l border-zinc-200 bg-white p-4 xl:flex" aria-label="Ficha del lead">
        <h2 className="mb-3 text-sm font-semibold">Ficha del lead</h2>
        {detail && detail.id === selectedId ? (
          <LeadEditor
            key={detail.lead.id}
            lead={detail.lead}
            averageTicketEur={detail.business.averageTicketEur}
            onSaved={(lead) => setDetail((d) => (d ? { ...d, lead } : d))}
          />
        ) : (
          <p className="text-sm text-zinc-500">Selecciona una conversación para ver los datos extraídos por la IA.</p>
        )}
      </aside>
    </div>
  );
}
