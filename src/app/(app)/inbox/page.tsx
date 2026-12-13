import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { assertBusinessAccess, listAccessibleBusinesses, resolveBusinessScope } from "@/lib/access";
import { BusinessSelector } from "@/components/business-selector";
import { InboxView } from "@/components/inbox/inbox-view";

export const metadata: Metadata = { title: "Conversaciones" };

export default async function InboxPage({ searchParams }: { searchParams: Promise<{ businessId?: string; c?: string; lead?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const scope = resolveBusinessScope(user, sp.businessId);

  let initial: string | null = sp.c ?? null;
  if (!initial && sp.lead) {
    const conv = await db.conversation.findFirst({ where: { leadId: sp.lead }, orderBy: { lastMessageAt: "desc" }, select: { id: true, businessId: true } });
    if (conv) {
      assertBusinessAccess(user, conv.businessId);
      initial = conv.id;
    }
  }
  const businesses = user.role === "ADMIN" ? await listAccessibleBusinesses(user) : [];

  return (
    <div className="flex h-full flex-col">
      {user.role === "ADMIN" && (
        <div className="flex items-center justify-end gap-2 border-b border-zinc-200 bg-white px-4 py-2">
          <BusinessSelector businesses={businesses} value={scope} />
        </div>
      )}
      <div className="min-h-0 flex-1">
        <InboxView key={scope ?? "all"} businessId={scope} initialConversationId={initial} showBusiness={user.role === "ADMIN" && !scope} />
      </div>
    </div>
  );
}
