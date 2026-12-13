import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { appUrl } from "@/lib/env";
import { listAccessibleBusinesses } from "@/lib/access";
import { PageHeader } from "@/components/page-header";
import { BusinessSelector } from "@/components/business-selector";
import { BusinessForm } from "@/components/business/business-form";
import { toFormValues } from "@/components/business/to-form-values";

export const metadata: Metadata = { title: "Configuración" };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ businessId?: string }> }) {
  const user = await requireUser();
  const { businessId } = await searchParams;
  const businesses = await listAccessibleBusinesses(user);

  const targetId = user.role === "CLIENT" ? user.businessId : (businessId ?? businesses[0]?.id);
  const business = targetId ? await db.business.findUnique({ where: { id: targetId } }) : null;

  return (
    <div className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
      <PageHeader
        title="Configuración del negocio"
        description="Conocimiento de la IA, horarios, ticket medio y modo de llamada."
        actions={user.role === "ADMIN" && businesses.length > 0 ? <BusinessSelector businesses={businesses} value={business?.id ?? null} allowAll={false} /> : undefined}
      />
      {business ? (
        <BusinessForm key={business.id} mode="edit" businessId={business.id} initial={toFormValues(business)} isAdmin={user.role === "ADMIN"} webhookBase={appUrl()} />
      ) : (
        <p className="text-sm text-zinc-500">No hay ningún negocio asociado a tu usuario.</p>
      )}
    </div>
  );
}
