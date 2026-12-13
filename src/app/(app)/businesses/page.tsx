import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { formatPhoneEs } from "@/lib/phone";
import { formatEur } from "@/lib/utils";

export const metadata: Metadata = { title: "Negocios" };

export default async function BusinessesPage() {
  await requireAdmin();
  const businesses = await db.business.findMany({
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { leads: { where: { isSimulation: false } }, callLogs: true, users: true } } },
  });

  return (
    <div className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
      <PageHeader
        title="Negocios"
        description="Clientes de la agencia. Da de alta uno nuevo en menos de 3 minutos."
        actions={
          <Link href="/businesses/new" className={buttonVariants({ variant: "brand" })}>
            <Plus /> Nuevo negocio
          </Link>
        }
      />
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-zinc-100 bg-zinc-50 text-left text-xs uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="px-5 py-3 font-medium">Negocio</th>
                <th className="px-5 py-3 font-medium">Número Twilio</th>
                <th className="px-5 py-3 font-medium">Modo</th>
                <th className="px-5 py-3 font-medium text-right">Ticket medio</th>
                <th className="px-5 py-3 font-medium text-right">Llamadas</th>
                <th className="px-5 py-3 font-medium text-right">Leads</th>
                <th className="px-5 py-3 font-medium">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {businesses.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-zinc-500">Aún no hay negocios.</td>
                </tr>
              )}
              {businesses.map((b) => (
                <tr key={b.id} className="hover:bg-zinc-50">
                  <td className="px-5 py-3">
                    <Link href={`/businesses/${b.id}`} className="font-medium hover:text-emerald-700 hover:underline">{b.name}</Link>
                    <p className="text-xs text-zinc-500">{b.vertical}{b._count.users > 0 ? ` · ${b._count.users} usuario(s)` : ""}</p>
                  </td>
                  <td className="px-5 py-3 font-mono text-xs">{formatPhoneEs(b.twilioPhoneNumber)}</td>
                  <td className="px-5 py-3 text-xs text-zinc-600">{b.callMode === "FORWARD_FIRST" ? "Primero al dueño" : "Desvío **61*"}</td>
                  <td className="px-5 py-3 text-right tabular-nums">{formatEur(b.averageTicketEur)}</td>
                  <td className="px-5 py-3 text-right tabular-nums">{b._count.callLogs}</td>
                  <td className="px-5 py-3 text-right tabular-nums">{b._count.leads}</td>
                  <td className="px-5 py-3">
                    {b.isActive ? <Badge className="bg-emerald-100 text-emerald-800 ring-emerald-200">Activo</Badge> : <Badge className="bg-zinc-100 text-zinc-600 ring-zinc-200">Pausado</Badge>}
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
