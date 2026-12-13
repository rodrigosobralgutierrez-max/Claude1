"use client";

import { useState } from "react";
import { Check, Copy, PhoneForwarded } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

function CopyRow({ code, label }: { code: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2">
      <div className="min-w-0">
        <code className="block truncate font-mono text-sm font-semibold text-zinc-900">{code}</code>
        <p className="text-xs text-zinc-500">{label}</p>
      </div>
      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard.writeText(code);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
        className="shrink-0 rounded-md p-1.5 text-zinc-500 hover:bg-white hover:text-zinc-900"
        aria-label={`Copiar ${code}`}
      >
        {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
      </button>
    </div>
  );
}

export function ForwardingHelp({ twilioNumber, businessName }: { twilioNumber: string | null; businessName?: string }) {
  const n = twilioNumber || "+34XXXXXXXXX";
  const [copiedMsg, setCopiedMsg] = useState(false);
  const clientMessage = `Hola${businessName ? ` equipo de ${businessName}` : ""} 👋 Para activar RescateIA en vuestro móvil, marcad este código y pulsad llamar:\n\n**61*${n}*11*15#\n\n(Así, si no cogéis una llamada en 15 segundos, os la rescatamos por WhatsApp.)\n\nPara desactivarlo en cualquier momento: ##61#`;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><PhoneForwarded className="h-4 w-4 text-emerald-600" /> Códigos de desvío en España</CardTitle>
        <CardDescription>El cliente los marca desde su móvil como si fuera una llamada. Funcionan en Movistar, Vodafone, Orange y la mayoría de OMV.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        <CopyRow code={`**61*${n}#`} label="Activar desvío si no contesta (recomendado)" />
        <CopyRow code={`**61*${n}*11*15#`} label="Igual, pero desviando a los 15 segundos de tono" />
        <CopyRow code={`**67*${n}#`} label="Desviar si está comunicando (ocupado)" />
        <CopyRow code={`**62*${n}#`} label="Desviar si está apagado o sin cobertura" />
        <CopyRow code="##61#" label="Desactivar desvío si no contesta" />
        <CopyRow code="##002#" label="Desactivar TODOS los desvíos" />
        <CopyRow code="*#61#" label="Comprobar el estado del desvío" />
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(clientMessage);
            setCopiedMsg(true);
            setTimeout(() => setCopiedMsg(false), 1500);
          }}
          className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-100"
        >
          {copiedMsg ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copiedMsg ? "Mensaje copiado" : "Copiar instrucciones para enviar al cliente"}
        </button>
      </CardContent>
    </Card>
  );
}
