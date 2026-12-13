import "server-only";
import { db } from "@/lib/db";
import { WON_STATUSES } from "@/lib/labels";

export type Range = "7d" | "30d" | "all";

function rangeStart(range: Range): Date | null {
  if (range === "all") return null;
  const days = range === "7d" ? 7 : 30;
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - (days - 1));
  return d;
}

function dayKey(d: Date, timeZone = "Europe/Madrid"): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

export async function getDashboardMetrics(scope: string | null, range: Range) {
  const start = rangeStart(range);
  const businessFilter = scope ? { businessId: scope } : {};
  const dateFilter = start ? { createdAt: { gte: start } } : {};

  const [missedCalls, rescued, conversations, wonLeads, bookedCount, businesses, calls] = await Promise.all([
    db.callLog.count({ where: { ...businessFilter, ...dateFilter, status: { in: ["MISSED", "BUSY", "FAILED"] } } }),
    db.callLog.count({ where: { ...businessFilter, ...dateFilter, rescueTriggered: true, status: { not: "SIMULATED" } } }),
    db.conversation.count({
      where: { ...businessFilter, ...dateFilter, channel: { not: "SIMULATOR" }, messages: { some: { direction: "INBOUND" } } },
    }),
    db.lead.findMany({
      where: { ...businessFilter, ...dateFilter, isSimulation: false, status: { in: WON_STATUSES } },
      select: { createdAt: true, estimatedValueEur: true, businessId: true },
    }),
    db.lead.count({ where: { ...businessFilter, ...dateFilter, isSimulation: false, status: "BOOKED" } }),
    db.business.findMany({ where: scope ? { id: scope } : {}, select: { id: true, averageTicketEur: true } }),
    db.callLog.findMany({
      where: { ...businessFilter, ...dateFilter, rescueTriggered: true, status: { not: "SIMULATED" } },
      select: { createdAt: true },
    }),
  ]);

  const ticketByBusiness = new Map(businesses.map((b) => [b.id, b.averageTicketEur]));
  const revenueEur = wonLeads.reduce((acc, l) => acc + (l.estimatedValueEur ?? ticketByBusiness.get(l.businessId) ?? 0), 0);
  const responseRate = rescued > 0 ? Math.round((conversations / rescued) * 100) : 0;

  // Serie diaria
  const days = range === "7d" ? 7 : range === "30d" ? 30 : Math.min(90, Math.max(14, daysSince(calls.map((c) => c.createdAt))));
  const series: { date: string; label: string; rescatadas: number; cualificados: number }[] = [];
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    series.push({ date: dayKey(d), label: new Intl.DateTimeFormat("es-ES", { day: "2-digit", month: "short" }).format(d), rescatadas: 0, cualificados: 0 });
  }
  const idx = new Map(series.map((s, i) => [s.date, i]));
  for (const c of calls) {
    const i = idx.get(dayKey(c.createdAt));
    if (i !== undefined) series[i].rescatadas++;
  }
  for (const l of wonLeads) {
    const i = idx.get(dayKey(l.createdAt));
    if (i !== undefined) series[i].cualificados++;
  }

  return {
    missedCalls,
    rescued,
    conversations,
    responseRate,
    qualified: wonLeads.length,
    booked: bookedCount,
    revenueEur,
    series,
  };
}

function daysSince(dates: Date[]): number {
  if (dates.length === 0) return 14;
  const min = Math.min(...dates.map((d) => d.getTime()));
  return Math.ceil((Date.now() - min) / (24 * 3600 * 1000)) + 1;
}

export async function getRecentLeads(scope: string | null, limit = 10) {
  return db.lead.findMany({
    where: { ...(scope ? { businessId: scope } : {}), isSimulation: false },
    orderBy: { createdAt: "desc" },
    take: limit,
    include: {
      business: { select: { name: true, averageTicketEur: true } },
      conversations: { select: { id: true }, orderBy: { lastMessageAt: "desc" }, take: 1 },
    },
  });
}

export type DashboardMetrics = Awaited<ReturnType<typeof getDashboardMetrics>>;
