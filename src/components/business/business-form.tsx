"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { ForwardingHelp } from "@/components/business/forwarding-help";
import { slugify } from "@/lib/utils";

export type BusinessFormValues = {
  name: string;
  slug: string;
  vertical: string;
  address: string;
  timezone: string;
  averageTicketEur: number;
  twilioPhoneNumber: string;
  ownerForwardPhone: string;
  ownerNotificationWhatsApp: string;
  callMode: "FORWARD_FIRST" | "CONDITIONAL_REDIRECT";
  ringTimeoutSeconds: number;
  aiTone: "TUTEO" | "USTED";
  businessHours: string;
  servicesAndPricing: string;
  faqAndRules: string;
  bookingUrl: string;
  whatsappTemplateSid: string;
  smsFallbackEnabled: boolean;
  cooldownMinutes: number;
  isActive: boolean;
};

export const EMPTY_BUSINESS: BusinessFormValues = {
  name: "",
  slug: "",
  vertical: "Taller mecánico",
  address: "",
  timezone: "Europe/Madrid",
  averageTicketEur: 150,
  twilioPhoneNumber: "",
  ownerForwardPhone: "",
  ownerNotificationWhatsApp: "",
  callMode: "CONDITIONAL_REDIRECT",
  ringTimeoutSeconds: 15,
  aiTone: "TUTEO",
  businessHours: "Lunes a viernes: 9:00 a 14:00 y 16:00 a 20:00\nSábados: 10:00 a 14:00",
  servicesAndPricing: "",
  faqAndRules: "",
  bookingUrl: "",
  whatsappTemplateSid: "",
  smsFallbackEnabled: true,
  cooldownMinutes: 120,
  isActive: true,
};

const VERTICALS = ["Taller mecánico", "Clínica dental", "Fisioterapia", "Reformas", "Fontanería", "Electricista", "Instalaciones / climatización", "Cerrajería", "Peluquería / estética", "Otro"];

type FieldErrors = Record<string, string[] | undefined>;

export function BusinessForm({
  mode,
  businessId,
  initial,
  isAdmin,
  webhookBase,
}: {
  mode: "create" | "edit";
  businessId?: string;
  initial: BusinessFormValues;
  isAdmin: boolean;
  webhookBase: string;
}) {
  const router = useRouter();
  const [v, setV] = useState<BusinessFormValues>(initial);
  const [client, setClient] = useState({ enabled: false, name: "", email: "", password: "" });
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [slugTouched, setSlugTouched] = useState(mode === "edit");

  function set<K extends keyof BusinessFormValues>(k: K, val: BusinessFormValues[K]) {
    setV((prev) => {
      const next = { ...prev, [k]: val };
      if (k === "name" && !slugTouched) next.slug = slugify(String(val));
      return next;
    });
  }

  const err = (k: string) => errors[k]?.[0];

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setErrors({});
    const payload: Record<string, unknown> = {
      ...v,
      address: v.address || null,
      twilioPhoneNumber: v.twilioPhoneNumber || null,
      ownerForwardPhone: v.ownerForwardPhone || null,
      ownerNotificationWhatsApp: v.ownerNotificationWhatsApp || null,
      bookingUrl: v.bookingUrl || null,
      whatsappTemplateSid: v.whatsappTemplateSid || null,
    };
    if (!isAdmin) {
      delete payload.slug;
      delete payload.twilioPhoneNumber;
      delete payload.whatsappTemplateSid;
    }
    if (mode === "create" && client.enabled) payload.clientUser = { name: client.name, email: client.email, password: client.password };

    try {
      const res = await fetch(mode === "create" ? "/api/businesses" : `/api/businesses/${businessId}`, {
        method: mode === "create" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.details?.fieldErrors) setErrors(data.details.fieldErrors);
        throw new Error(data.error ?? "No se pudo guardar");
      }
      if (mode === "create") {
        router.push(`/businesses/${data.business.id}?created=1`);
        router.refresh();
        return;
      }
      setMessage({ type: "ok", text: "Cambios guardados. La IA ya usa la nueva configuración." });
      router.refresh();
    } catch (e2) {
      setMessage({ type: "error", text: e2 instanceof Error ? e2.message : "No se pudo guardar" });
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!businessId) return;
    if (!confirm(`¿Seguro que quieres eliminar "${v.name}"? Se borrarán sus llamadas, leads y conversaciones. Esta acción no se puede deshacer.`)) return;
    setDeleting(true);
    const res = await fetch(`/api/businesses/${businessId}`, { method: "DELETE" });
    if (res.ok) {
      router.push("/businesses");
      router.refresh();
    } else {
      setDeleting(false);
      setMessage({ type: "error", text: "No se pudo eliminar el negocio" });
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Datos del negocio</CardTitle>
            <CardDescription>Información básica y ticket medio para calcular el ROI.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Field label="Nombre comercial" htmlFor="name" error={err("name")} className="sm:col-span-2">
              <Input id="name" required value={v.name} onChange={(e) => set("name", e.target.value)} placeholder="Taller Hermanos García" />
            </Field>
            <Field label="Sector" htmlFor="vertical" error={err("vertical")}>
              <Select id="vertical" value={VERTICALS.includes(v.vertical) ? v.vertical : "Otro"} onChange={(e) => set("vertical", e.target.value)}>
                {VERTICALS.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </Select>
            </Field>
            <Field label="Ticket medio (€)" htmlFor="ticket" error={err("averageTicketEur")} hint="Valor medio de un cliente nuevo.">
              <Input id="ticket" type="number" min={0} required value={v.averageTicketEur} onChange={(e) => set("averageTicketEur", Number(e.target.value))} />
            </Field>
            <Field label="Dirección" htmlFor="address" className="sm:col-span-2">
              <Input id="address" value={v.address} onChange={(e) => set("address", e.target.value)} placeholder="Calle Mayor 1, 28013 Madrid" />
            </Field>
            {isAdmin && (
              <Field label="Identificador (slug)" htmlFor="slug" error={err("slug")}>
                <Input
                  id="slug"
                  value={v.slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    set("slug", e.target.value);
                  }}
                />
              </Field>
            )}
            <Field label="Zona horaria" htmlFor="tz">
              <Select id="tz" value={v.timezone} onChange={(e) => set("timezone", e.target.value)}>
                <option value="Europe/Madrid">Península y Baleares (Europe/Madrid)</option>
                <option value="Atlantic/Canary">Canarias (Atlantic/Canary)</option>
              </Select>
            </Field>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Telefonía y WhatsApp</CardTitle>
            <CardDescription>Cómo llegan las llamadas perdidas y a quién avisamos.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Field label="Modo de llamada" htmlFor="callMode" className="sm:col-span-2" hint={v.callMode === "CONDITIONAL_REDIRECT" ? "El negocio mantiene su número. Desvía sus llamadas no contestadas a Twilio con **61* (lo más habitual en España)." : "El número de Twilio es el público: primero suena el teléfono del dueño y, si no contesta, se rescata."}>
              <Select id="callMode" value={v.callMode} onChange={(e) => set("callMode", e.target.value as BusinessFormValues["callMode"])}>
                <option value="CONDITIONAL_REDIRECT">Desvío condicional desde el móvil del dueño (**61*)</option>
                <option value="FORWARD_FIRST">Número Twilio público → primero llama al dueño</option>
              </Select>
            </Field>
            <Field label="Número Twilio (+34)" htmlFor="twilio" error={err("twilioPhoneNumber")} hint={isAdmin ? "Número comprado en Twilio, en formato E.164." : "Lo gestiona tu agencia."}>
              <Input id="twilio" value={v.twilioPhoneNumber} onChange={(e) => set("twilioPhoneNumber", e.target.value.replace(/\s/g, ""))} placeholder="+34911234567" disabled={!isAdmin} />
            </Field>
            <Field label="Teléfono real del negocio" htmlFor="fwd" error={err("ownerForwardPhone")} hint={v.callMode === "FORWARD_FIRST" ? "Obligatorio: aquí suena primero la llamada." : "Para avisos por SMS si falla WhatsApp."}>
              <Input id="fwd" value={v.ownerForwardPhone} onChange={(e) => set("ownerForwardPhone", e.target.value.replace(/\s/g, ""))} placeholder="+34612345678" required={v.callMode === "FORWARD_FIRST"} />
            </Field>
            <Field label="WhatsApp del dueño para alertas" htmlFor="ownerWa" error={err("ownerNotificationWhatsApp")} hint="Recibe un resumen de cada lead caliente.">
              <Input id="ownerWa" value={v.ownerNotificationWhatsApp} onChange={(e) => set("ownerNotificationWhatsApp", e.target.value.replace(/\s/g, ""))} placeholder="+34612345678" />
            </Field>
            {v.callMode === "FORWARD_FIRST" && (
              <Field label="Segundos de tono antes del rescate" htmlFor="ring" error={err("ringTimeoutSeconds")}>
                <Input id="ring" type="number" min={5} max={60} value={v.ringTimeoutSeconds} onChange={(e) => set("ringTimeoutSeconds", Number(e.target.value))} />
              </Field>
            )}
            <Field label="Plantilla WhatsApp aprobada (ContentSid)" htmlFor="tpl" error={err("whatsappTemplateSid")} hint="HX… de Twilio Content. Obligatoria en producción para el primer mensaje.">
              <Input id="tpl" value={v.whatsappTemplateSid} onChange={(e) => set("whatsappTemplateSid", e.target.value.trim())} placeholder="HXxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" disabled={!isAdmin} />
            </Field>
            <Field label="Cooldown entre rescates (min)" htmlFor="cool" error={err("cooldownMinutes")} hint="Evita escribir varias veces a quien llama seguido.">
              <Input id="cool" type="number" min={0} value={v.cooldownMinutes} onChange={(e) => set("cooldownMinutes", Number(e.target.value))} />
            </Field>
            <div className="flex items-center justify-between gap-3 rounded-lg border border-zinc-200 px-3 py-2.5 sm:col-span-2">
              <div>
                <p className="text-sm font-medium">SMS de respaldo</p>
                <p className="text-xs text-zinc-500">Si el número no tiene WhatsApp, enviamos un SMS con enlace a WhatsApp.</p>
              </div>
              <Switch checked={v.smsFallbackEnabled} onCheckedChange={(x) => set("smsFallbackEnabled", x)} label="SMS de respaldo" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Conocimiento de la IA</CardTitle>
            <CardDescription>Todo lo que la IA puede decir. Si algo no está aquí, no lo inventará: avisará al dueño.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <Field label="Trato al cliente" htmlFor="tone">
              <Select id="tone" value={v.aiTone} onChange={(e) => set("aiTone", e.target.value as BusinessFormValues["aiTone"])}>
                <option value="TUTEO">Tuteo (cercano: “¿en qué te ayudo?”)</option>
                <option value="USTED">Usted (formal: “¿en qué puedo ayudarle?”)</option>
              </Select>
            </Field>
            <Field label="Horarios" htmlFor="hours">
              <Textarea id="hours" rows={3} value={v.businessHours} onChange={(e) => set("businessHours", e.target.value)} />
            </Field>
            <Field label="Servicios y precios orientativos" htmlFor="services" hint="Una línea por servicio: nombre, precio “desde” y tiempo aproximado.">
              <Textarea id="services" rows={8} value={v.servicesAndPricing} onChange={(e) => set("servicesAndPricing", e.target.value)} placeholder={"- Cambio de aceite y filtros: desde 120 €. 1 hora.\n- Pastillas de freno: desde 90 €. Mismo día."} />
            </Field>
            <Field label="Preguntas frecuentes y reglas" htmlFor="faq" hint="Ej.: “No damos presupuestos cerrados sin ver el coche”, “Urgencias 24h con recargo de 50 €”.">
              <Textarea id="faq" rows={6} value={v.faqAndRules} onChange={(e) => set("faqAndRules", e.target.value)} />
            </Field>
            <Field label="Enlace de reserva (opcional)" htmlFor="booking" error={err("bookingUrl")} hint="Cal.com, Calendly, Doctoralia… La IA lo comparte cuando el cliente está listo.">
              <Input id="booking" type="url" value={v.bookingUrl} onChange={(e) => set("bookingUrl", e.target.value)} placeholder="https://cal.com/tu-negocio" />
            </Field>
          </CardContent>
        </Card>

        {mode === "create" && (
          <Card>
            <CardHeader>
              <CardTitle>Acceso para el cliente</CardTitle>
              <CardDescription>Crea el usuario con el que el dueño verá su panel (opcional).</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-3">
              <div className="flex items-center gap-3 sm:col-span-3">
                <Switch checked={client.enabled} onCheckedChange={(x) => setClient((c) => ({ ...c, enabled: x }))} label="Crear usuario cliente" />
                <span className="text-sm">Crear usuario para el dueño</span>
              </div>
              {client.enabled && (
                <>
                  <Field label="Nombre" htmlFor="cname">
                    <Input id="cname" required value={client.name} onChange={(e) => setClient((c) => ({ ...c, name: e.target.value }))} />
                  </Field>
                  <Field label="Correo" htmlFor="cemail">
                    <Input id="cemail" type="email" required value={client.email} onChange={(e) => setClient((c) => ({ ...c, email: e.target.value }))} />
                  </Field>
                  <Field label="Contraseña" htmlFor="cpass" hint="Mínimo 8 caracteres.">
                    <Input id="cpass" type="text" minLength={8} required value={client.password} onChange={(e) => setClient((c) => ({ ...c, password: e.target.value }))} />
                  </Field>
                </>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      <div className="space-y-6">
        <Card className="xl:sticky xl:top-6">
          <CardContent className="space-y-4 p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium">Bot activo</p>
                <p className="text-xs text-zinc-500">{v.isActive ? "Rescatando llamadas perdidas" : "En pausa: no se envían mensajes"}</p>
              </div>
              <Switch checked={v.isActive} onCheckedChange={(x) => set("isActive", x)} label="Bot activo" />
            </div>
            {message && (
              <p role="status" className={message.type === "ok" ? "rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800" : "rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700"}>
                {message.text}
              </p>
            )}
            <Button type="submit" variant="brand" className="w-full" disabled={saving}>
              {saving ? <Loader2 className="animate-spin" /> : <Save />}
              {mode === "create" ? "Dar de alta negocio" : "Guardar cambios"}
            </Button>
            {mode === "edit" && isAdmin && (
              <Button type="button" variant="ghost" className="w-full text-red-600 hover:bg-red-50" onClick={remove} disabled={deleting}>
                {deleting ? <Loader2 className="animate-spin" /> : <Trash2 />}
                Eliminar negocio
              </Button>
            )}
          </CardContent>
        </Card>

        {v.callMode === "CONDITIONAL_REDIRECT" && <ForwardingHelp twilioNumber={v.twilioPhoneNumber || null} businessName={v.name} />}

        {isAdmin && (
          <Card>
            <CardHeader>
              <CardTitle>Webhooks de Twilio</CardTitle>
              <CardDescription>Configúralos en el número de Twilio (método POST).</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              <p className="font-medium text-zinc-700">Voz · “A call comes in”</p>
              <code className="block break-all rounded bg-zinc-100 px-2 py-1">{webhookBase}/api/webhooks/twilio/voice</code>
              <p className="pt-1 font-medium text-zinc-700">Mensajería · “A message comes in”</p>
              <code className="block break-all rounded bg-zinc-100 px-2 py-1">{webhookBase}/api/webhooks/twilio/whatsapp</code>
            </CardContent>
          </Card>
        )}
      </div>
    </form>
  );
}
