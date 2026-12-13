import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, FlaskConical } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { appUrl } from "@/lib/env";
import { PageHeader } from "@/components/page-header";
import { BusinessForm } from "@/components/business/business-form";
import { toFormValues } from "@/components/business/to-form-values";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Editar negocio" };

export default async function EditBusinessPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const { created } = await searchParams;
  const business = await db.business.findUnique({ where: { id } });
  if (!business) notFound();

  return (
    <div className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
      <Link href="/businesses" className="mb-4 inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900">
        <ArrowLeft className="h-4 w-4" /> Negocios
      </Link>
      {created && (
        <div className="mb-4 flex items-center gap-2 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800 ring-1 ring-emerald-200">
          <CheckCircle2 className="h-4 w-4" /> Negocio dado de alta. Pruébalo ya en el simulador y envía al cliente los códigos de desvío.
        </div>
      )}
      <PageHeader
        title={business.name}
        description={business.vertical}
        actions={
          <Link href="/simulator" className={buttonVariants({ variant: "outline" })}>
            <FlaskConical /> Probar en el simulador
          </Link>
        }
      />
      <BusinessForm mode="edit" businessId={business.id} initial={toFormValues(business)} isAdmin webhookBase={appUrl()} />
    </div>
  );
}
