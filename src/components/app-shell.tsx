"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Building2, FlaskConical, LayoutDashboard, LogOut, Menu, MessagesSquare, Settings, X } from "lucide-react";
import { Logo } from "@/components/logo";
import { cn } from "@/lib/utils";

type Props = {
  user: { name: string; email: string; role: "ADMIN" | "CLIENT" };
  ai: { provider: string; model: string; configured: boolean };
  children: React.ReactNode;
};

const NAV = [
  { href: "/dashboard", label: "Panel de ROI", icon: LayoutDashboard },
  { href: "/inbox", label: "Conversaciones", icon: MessagesSquare },
  { href: "/simulator", label: "Simulador en vivo", icon: FlaskConical },
  { href: "/businesses", label: "Negocios", icon: Building2, adminOnly: true },
  { href: "/settings", label: "Configuración", icon: Settings },
];

export function AppShell({ user, ai, children }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  const nav = NAV.filter((n) => !n.adminOnly || user.role === "ADMIN");
  const aiLabel = !ai.configured || ai.provider === "mock" ? "IA en modo demo" : `IA: ${ai.provider === "anthropic" ? "Anthropic" : "OpenAI"}`;

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center px-5">
        <Logo />
      </div>
      <nav className="flex-1 space-y-1 px-3 py-2" aria-label="Navegación principal">
        {nav.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              onClick={() => setOpen(false)}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                active ? "bg-emerald-50 text-emerald-700" : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900",
              )}
            >
              <Icon className="h-4 w-4" />
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-zinc-200 p-4">
        <div className="mb-3 flex items-center gap-2 text-xs text-zinc-500" title={ai.model}>
          <span className={cn("h-2 w-2 rounded-full", ai.configured && ai.provider !== "mock" ? "bg-emerald-500" : "bg-amber-400")} />
          {aiLabel}
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{user.name}</p>
            <p className="truncate text-xs text-zinc-500">{user.role === "ADMIN" ? "Administrador" : user.email}</p>
          </div>
          <button onClick={logout} className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900" aria-label="Cerrar sesión" title="Cerrar sesión">
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden">
      <aside className="hidden w-64 shrink-0 border-r border-zinc-200 bg-white lg:block">{sidebar}</aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/30" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64 bg-white shadow-xl">
            <button className="absolute right-3 top-4 rounded p-1 text-zinc-500" onClick={() => setOpen(false)} aria-label="Cerrar menú">
              <X className="h-5 w-5" />
            </button>
            {sidebar}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center gap-3 border-b border-zinc-200 bg-white px-4 lg:hidden">
          <button onClick={() => setOpen(true)} aria-label="Abrir menú" className="rounded p-1 text-zinc-600">
            <Menu className="h-5 w-5" />
          </button>
          <Logo />
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
