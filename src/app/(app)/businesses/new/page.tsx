import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { appUrl } from "@/lib/env";
import { PageHeader } from "@/components/page-header";
import { BusinessForm, EMPTY_BUSINESS } from "@/components/business/business-form";

export const metadata: Metadata = { title: "Nuevo negocio" };

export default async function NewBusinessPage() {
  await requireAdmin();
  return (
    <div className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
      <Link href="/businesses" className="mb-4 inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900">
        <ArrowLeft className="h-4 w-4" /> Negocios
      </Link>
      <PageHeader title="Nuevo negocio" description="Rellena lo básico y el conocimiento de la IA. Podrás afinarlo después." />
      <BusinessForm mode="create" initial={EMPTY_BUSINESS} isAdmin webhookBase={appUrl()} />
    </div>
  );
}
