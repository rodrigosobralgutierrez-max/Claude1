import { requireUser } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";
import { activeProvider } from "@/services/ai.service";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const ai = activeProvider();
  return (
    <AppShell user={{ name: user.name, email: user.email, role: user.role }} ai={{ provider: ai.provider, model: ai.model, configured: ai.configured }}>
      {children}
    </AppShell>
  );
}
