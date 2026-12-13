import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { listAccessibleBusinesses } from "@/lib/access";
import { activeProvider } from "@/services/ai.service";
import { PageHeader } from "@/components/page-header";
import { SimulatorView } from "@/components/simulator/simulator-view";

export const metadata: Metadata = { title: "Simulador en vivo" };

export default async function SimulatorPage() {
  const user = await requireUser();
  const businesses = await listAccessibleBusinesses(user);
  const ai = activeProvider();
  return (
    <div className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
      <PageHeader
        title="Simulador en vivo"
        description="Prueba el flujo completo contra el motor real de IA, sin gastar saldo de Twilio ni usar un teléfono. Ideal para cerrar clientes en una llamada comercial."
      />
      {businesses.length === 0 ? (
        <p className="text-sm text-zinc-500">No hay negocios configurados todavía.</p>
      ) : (
        <SimulatorView businesses={businesses.map((b) => ({ id: b.id, name: b.name, vertical: b.vertical }))} ai={ai} />
      )}
    </div>
  );
}
