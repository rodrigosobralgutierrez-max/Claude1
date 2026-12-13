"use client";

import { useEffect, useRef } from "react";
import { Bot, Info, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ChatMessage } from "./types";

function time(d: string) {
  return new Intl.DateTimeFormat("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" }).format(new Date(d));
}

function dayLabel(d: string) {
  const date = new Date(d);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Hoy";
  if (date.toDateString() === yesterday.toDateString()) return "Ayer";
  return new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long" }).format(date);
}

/** Burbujas estilo WhatsApp. "perspective" = de quién es la vista (negocio o cliente). */
export function ChatMessages({ messages, perspective = "business", typing = false }: { messages: ChatMessage[]; perspective?: "business" | "customer"; typing?: boolean }) {
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, typing]);

  let lastDay = "";
  return (
    <div className="flex flex-col gap-1.5 px-4 py-4">
      {messages.map((m) => {
        const day = dayLabel(m.createdAt);
        const showDay = day !== lastDay;
        lastDay = day;

        if (m.sender === "SYSTEM") {
          return (
            <div key={m.id}>
              {showDay && <DaySeparator label={day} />}
              <div className="my-1 flex justify-center">
                <div className="flex max-w-[85%] items-start gap-1.5 whitespace-pre-line rounded-lg bg-amber-50 px-3 py-1.5 text-center text-xs text-amber-900 shadow-sm ring-1 ring-amber-200">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{m.body}</span>
                </div>
              </div>
            </div>
          );
        }

        const mine = perspective === "business" ? m.direction === "OUTBOUND" : m.direction === "INBOUND";
        return (
          <div key={m.id}>
            {showDay && <DaySeparator label={day} />}
            <div className={cn("flex", mine ? "justify-end" : "justify-start")}>
              <div className={cn("max-w-[80%] rounded-lg px-3 py-1.5 text-sm shadow-sm", mine ? "rounded-tr-none bg-[#d9fdd3]" : "rounded-tl-none bg-white")}>
                {perspective === "business" && m.direction === "OUTBOUND" && (
                  <p className={cn("mb-0.5 flex items-center gap-1 text-[11px] font-semibold", m.sender === "AI" ? "text-emerald-700" : "text-sky-700")}>
                    {m.sender === "AI" ? <Bot className="h-3 w-3" /> : <UserRound className="h-3 w-3" />}
                    {m.sender === "AI" ? "IA" : "Equipo"}
                  </p>
                )}
                <p className="whitespace-pre-wrap break-words leading-snug">{m.body}</p>
                <p className="mt-0.5 text-right text-[10px] text-zinc-500">{time(m.createdAt)}</p>
              </div>
            </div>
          </div>
        );
      })}
      {typing && (
        <div className="flex justify-start">
          <div className="flex gap-1 rounded-lg rounded-tl-none bg-white px-3 py-3 shadow-sm" aria-label="Escribiendo">
            {[0, 150, 300].map((d) => (
              <span key={d} className="h-1.5 w-1.5 animate-bounce rounded-full bg-zinc-400" style={{ animationDelay: `${d}ms` }} />
            ))}
          </div>
        </div>
      )}
      <div ref={endRef} />
    </div>
  );
}

function DaySeparator({ label }: { label: string }) {
  return (
    <div className="my-2 flex justify-center">
      <span className="rounded-md bg-white/90 px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide text-zinc-500 shadow-sm">{label}</span>
    </div>
  );
}
