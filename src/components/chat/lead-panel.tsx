"use client";

import { useEffect, useState } from "react";
import { BellRing, CalendarClock, Check, Loader2, Phone, StickyNote, UserRound, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { LeadStatusBadge, UrgencyBadge } from "@/components/status-badges";
import { LEAD_STATUS_LABEL, URGENCY_LABEL } from "@/lib/labels";
import { formatPhoneEs } from "@/lib/phone";
import { cn, formatEur } from "@/lib/utils";
import type { LeadData } from "./types";

const STATUSES = Object.keys(LEAD_STATUS_LABEL) as LeadData["status"][];
const URGENCIES = Object.keys(URGENCY_LABEL) as LeadData["urgency"][];

/** Ficha de solo lectura (simulador): resalta los campos recién extraídos. */
export function LeadSummary({ lead, highlight = [] }: { lead: LeadData; highlight?: string[] }) {
  const rows: { key: keyof LeadData; label: string; icon: React.ElementType; value: React.ReactNode }[] = [
    { key: "customerName", label: "Nombre", icon: UserRound, value: lead.customerName },
    { key: "phone", label: "Teléfono", icon: Phone, value: formatPhoneEs(lead.phone) },
    { key: "serviceNeeded", label: "Servicio solicitado", icon: Wrench, value: lead.serviceNeeded },
    { key: "preferredSchedule", label: "Fecha preferida", icon: CalendarClock, value: lead.preferredSchedule },
    { key: "notes", label: "Notas", icon: StickyNote, value: lead.notes },
  ];
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <LeadStatusBadge status={lead.status} />
        <UrgencyBadge urgency={lead.urgency} />
      </div>
      <dl className="space-y-2">
        {rows.map(({ key, label, icon: Icon, value }) => (
          <div key={key} className={cn("rounded-lg border px-3 py-2 transition-colors duration-700", highlight.includes(key) ? "border-emerald-300 bg-emerald-50" : "border-zinc-100 bg-zinc-50/60")}>
            <dt className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-zinc-500">
              <Icon className="h-3 w-3" /> {label}
            </dt>
            <dd className={cn("mt-0.5 whitespace-pre-line text-sm", value ? "text-zinc-900" : "italic text-zinc-400")}>{value || "Pendiente…"}</dd>
          </div>
        ))}
      </dl>
      <div className={cn("rounded-lg border px-3 py-2", highlight.includes("estimatedValueEur") ? "border-emerald-300 bg-emerald-50" : "border-zinc-100 bg-zinc-50/60")}>
        <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-500">Valor estimado</p>
        <p className="text-lg font-semibold text-emerald-700">{lead.estimatedValueEur ? formatEur(lead.estimatedValueEur) : "—"}</p>
      </div>
      {lead.ownerNotified && (
        <div className="flex items-center gap-2 rounded-lg bg-violet-50 px-3 py-2 text-sm font-medium text-violet-800 ring-1 ring-violet-200">
          <BellRing className="h-4 w-4" /> Dueño avisado por WhatsApp
        </div>
      )}
    </div>
  );
}

/** Ficha editable (inbox). */
export function LeadEditor({ lead, averageTicketEur, onSaved }: { lead: LeadData; averageTicketEur: number; onSaved: (l: LeadData) => void }) {
  const [form, setForm] = useState(lead);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  // Sincroniza con los datos que va extrayendo la IA mientras no haya cambios locales.
  useEffect(() => {
    if (!dirty) setForm(lead);
  }, [lead, dirty]);

  function set<K extends keyof LeadData>(k: K, v: LeadData[K]) {
    setForm((f) => ({ ...f, [k]: v }));
    setDirty(true);
    setSaved(false);
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/leads/${lead.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: form.status,
          customerName: form.customerName,
          serviceNeeded: form.serviceNeeded,
          urgency: form.urgency,
          preferredSchedule: form.preferredSchedule,
          notes: form.notes,
          estimatedValueEur: form.estimatedValueEur,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error al guardar");
      onSaved(data.lead);
      setDirty(false);
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error al guardar");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <LeadStatusBadge status={lead.status} />
        {lead.ownerNotified && (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-violet-700">
            <BellRing className="h-3.5 w-3.5" /> Dueño avisado
          </span>
        )}
      </div>
      <Field label="Estado del lead" htmlFor="lead-status">
        <Select id="lead-status" value={form.status} onChange={(e) => set("status", e.target.value as LeadData["status"])}>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{LEAD_STATUS_LABEL[s]}</option>
          ))}
        </Select>
      </Field>
      <Field label="Nombre" htmlFor="lead-name">
        <Input id="lead-name" value={form.customerName ?? ""} onChange={(e) => set("customerName", e.target.value || null)} placeholder="Sin nombre" />
      </Field>
      <Field label="Teléfono">
        <a href={`tel:${lead.phone}`} className="text-sm font-medium text-emerald-700 hover:underline">{formatPhoneEs(lead.phone)}</a>
      </Field>
      <Field label="Servicio solicitado" htmlFor="lead-service">
        <Input id="lead-service" value={form.serviceNeeded ?? ""} onChange={(e) => set("serviceNeeded", e.target.value || null)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Urgencia" htmlFor="lead-urgency">
          <Select id="lead-urgency" value={form.urgency} onChange={(e) => set("urgency", e.target.value as LeadData["urgency"])}>
            {URGENCIES.map((u) => (
              <option key={u} value={u}>{URGENCY_LABEL[u]}</option>
            ))}
          </Select>
        </Field>
        <Field label="Valor (€)" htmlFor="lead-value" hint={`Ticket medio: ${formatEur(averageTicketEur)}`}>
          <Input
            id="lead-value"
            type="number"
            min={0}
            value={form.estimatedValueEur ?? ""}
            onChange={(e) => set("estimatedValueEur", e.target.value === "" ? null : Number(e.target.value))}
          />
        </Field>
      </div>
      <Field label="Fecha preferida" htmlFor="lead-schedule">
        <Input id="lead-schedule" value={form.preferredSchedule ?? ""} onChange={(e) => set("preferredSchedule", e.target.value || null)} />
      </Field>
      <Field label="Notas" htmlFor="lead-notes">
        <Textarea id="lead-notes" rows={4} value={form.notes ?? ""} onChange={(e) => set("notes", e.target.value || null)} />
      </Field>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <Button onClick={save} disabled={saving || !dirty} variant="brand" className="w-full">
        {saving ? <Loader2 className="animate-spin" /> : saved ? <Check /> : null}
        {saved && !dirty ? "Guardado" : "Guardar ficha"}
      </Button>
    </div>
  );
}
