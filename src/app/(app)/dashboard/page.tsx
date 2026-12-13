import type { Metadata } from "next";
import Link from "next/link";
import { CalendarCheck, Euro, MessageCircle, PhoneMissed, ArrowRight } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { listAccessibleBusinesses, resolveBusinessScope } from "@/lib/access";
import { rangeSchema } from "@/lib/validators";
import { getDashboardMetrics, getRecentLeads, type Range } from "@/services/metrics.service";
import { PageHeader } from "@/components/page-header";
import { BusinessSelector } from "@/components/business-selector";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LeadStatusBadge, UrgencyBadge } from "@/components/status-badges";
import { DailyChart } from "@/components/dashboard/daily-chart";
import { cn, formatDateTimeEs, formatEur } from "@/lib/utils";
import { formatPhoneEs } from "@/lib/phone";

export const metadata: Metadata = { title: "Panel de ROI" };

const RANGES: { value: Range; label: string }[] = [
  { value: "7d", label: "7 días" },
  { value: "30d", label: "30 días" },
  { value: "all", label: "Todo" },
];

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ businessId?: string; range?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const scope = resolveBusinessScope(user, sp.businessId);
  const parsedRange = rangeSchema.safeParse(sp.range);
  const range: Range = parsedRange.success ? parsedRange.data : "30d";

  const [metrics, recent, businesses] = await Promise.all([getDashboardMetrics(scope, range), getRecentLeads(scope), listAccessibleBusinesses(user)]);

  const qs = (r: Range) => {
    const p = new URLSearchParams();
    if (sp.businessId) p.set("businessId", sp.businessId);
    p.set("range", r);
    return `?${p.toString()}`;
  };

  const kpis = [
    { label: "Llamadas perdidas interceptadas", value: metrics.missedCalls.toLocaleString("es-ES"), sub: `${metrics.rescued} rescates enviados por WhatsApp/SMS`, icon: PhoneMissed, color: "text-sky-600 bg-sky-50" },
    { label: "Conversaciones iniciadas", value: metrics.conversations.toLocaleString("es-ES"), sub: `Tasa de respuesta: ${metrics.responseRate}%`, icon: MessageCircle, color: "text-violet-600 bg-violet-50" },
    { label: "Leads cualificados / citas", value: metrics.qualified.toLocaleString("es-ES"), sub: `${metrics.booked} con cita agendada`, icon: CalendarCheck, color: "text-amber-600 bg-amber-50" },
  ];

  return (
    <div className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
      <PageHeader
        title="Panel de ROI"
        description="Lo que RescateIA ha recuperado de las llamadas que no se pudieron coger."
        actions={
          <>
            {user.role === "ADMIN" && <BusinessSelector businesses={businesses} value={scope} />}
            <div className="flex rounded-lg border border-zinc-200 bg-white p-0.5" role="tablist" aria-label="Periodo">
              {RANGES.map((r) => (
                <Link
                  key={r.value}
                  href={qs(r.value)}
                  role="tab"
                  aria-selected={range === r.value}
                  className={cn("rounded-md px-3 py-1.5 text-sm font-medium", range === r.value ? "bg-zinc-900 text-white" : "text-zinc-600 hover:text-zinc-900")}
                >
                  {r.label}
                </Link>
              ))}
            </div>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k) => (
          <Card key={k.label}>
            <CardContent className="flex items-start justify-between gap-3 p-5">
              <div>
                <p className="text-sm text-zinc-500">{k.label}</p>
                <p className="mt-2 text-3xl font-semibold tracking-tight">{k.value}</p>
                <p className="mt-1 text-xs text-zinc-500">{k.sub}</p>
              </div>
              <span className={cn("rounded-lg p-2", k.color)}>
                <k.icon className="h-5 w-5" />
              </span>
            </CardContent>
          </Card>
        ))}
        <Card className="border-emerald-200 bg-gradient-to-br from-emerald-600 to-emerald-700 text-white shadow-md">
          <CardContent className="flex items-start justify-between gap-3 p-5">
            <div>
              <p className="text-sm text-emerald-50">Ingresos rescatados estimados</p>
              <p className="mt-2 text-3xl font-bold tracking-tight">{formatEur(metrics.revenueEur)}</p>
              <p className="mt-1 text-xs text-emerald-100">Leads cualificados/agendados × ticket medio</p>
            </div>
            <span className="rounded-lg bg-white/15 p-2">
              <Euro className="h-5 w-5" />
            </span>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Evolución diaria</CardTitle>
          <CardDescription>Llamadas rescatadas frente a leads cualificados.</CardDescription>
        </CardHeader>
        <CardContent>
          <DailyChart data={metrics.series} />
        </CardContent>
      </Card>

      <Card className="mt-6 overflow-hidden">
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>Últimos leads rescatados</CardTitle>
            <CardDescription>Clientes que habrías perdido sin RescateIA.</CardDescription>
          </div>
          <Link href="/inbox" className="flex items-center gap-1 text-sm font-medium text-emerald-700 hover:underline">
            Ver bandeja <ArrowRight className="h-4 w-4" />
          </Link>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-y border-zinc-100 bg-zinc-50 text-left text-xs uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="px-5 py-3 font-medium">Cliente</th>
                {user.role === "ADMIN" && !scope && <th className="px-5 py-3 font-medium">Negocio</th>}
                <th className="px-5 py-3 font-medium">Necesita</th>
                <th className="px-5 py-3 font-medium">Urgencia</th>
                <th className="px-5 py-3 font-medium">Estado</th>
                <th className="px-5 py-3 font-medium text-right">Valor</th>
                <th className="px-5 py-3 font-medium">Fecha</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {recent.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-zinc-500">
                    Todavía no hay leads. Prueba el <Link href="/simulator" className="text-emerald-700 underline">simulador</Link>.
                  </td>
                </tr>
              )}
              {recent.map((l) => (
                <tr key={l.id} className="hover:bg-zinc-50">
                  <td className="px-5 py-3">
                    <p className="font-medium">{l.customerName ?? "Sin nombre"}</p>
                    <p className="text-xs text-zinc-500">{formatPhoneEs(l.phone)}</p>
                  </td>
                  {user.role === "ADMIN" && !scope && <td className="px-5 py-3 text-zinc-600">{l.business.name}</td>}
                  <td className="max-w-56 truncate px-5 py-3 text-zinc-600">{l.serviceNeeded ?? "—"}</td>
                  <td className="px-5 py-3"><UrgencyBadge urgency={l.urgency} /></td>
                  <td className="px-5 py-3"><LeadStatusBadge status={l.status} /></td>
                  <td className="px-5 py-3 text-right font-medium tabular-nums">{l.estimatedValueEur ? formatEur(l.estimatedValueEur) : "—"}</td>
                  <td className="whitespace-nowrap px-5 py-3 text-zinc-500">{formatDateTimeEs(l.createdAt)}</td>
                  <td className="px-5 py-3 text-right">
                    {l.conversations[0] && (
                      <Link href={`/inbox?c=${l.conversations[0].id}`} className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1 text-xs font-medium hover:bg-white">
                        <MessageCircle className="h-3.5 w-3.5" /> Abrir chat
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
