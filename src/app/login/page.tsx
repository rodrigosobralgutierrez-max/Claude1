import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { Logo } from "@/components/logo";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Iniciar sesión" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const user = await getCurrentUser();
  const { next } = await searchParams;
  if (user) redirect(next && next.startsWith("/") ? next : "/dashboard");

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-emerald-50 via-white to-zinc-50 px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <Logo className="text-xl" />
          <p className="text-sm text-zinc-500">Cada llamada perdida, convertida en un cliente por WhatsApp.</p>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <h1 className="mb-1 text-lg font-semibold">Inicia sesión</h1>
          <p className="mb-6 text-sm text-zinc-500">Accede al panel de tu negocio.</p>
          <LoginForm next={next} />
        </div>
        <p className="mt-6 text-center text-xs text-zinc-400">Demo: admin@rescateia.es · Admin123!</p>
      </div>
    </main>
  );
}
