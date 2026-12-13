import { NextResponse } from "next/server";
import { withUser } from "@/lib/api";
import { resolveBusinessScope } from "@/lib/access";
import { rangeSchema } from "@/lib/validators";
import { getDashboardMetrics, getRecentLeads } from "@/services/metrics.service";

export const dynamic = "force-dynamic";

export const GET = withUser(async (user, req: Request) => {
  const url = new URL(req.url);
  const scope = resolveBusinessScope(user, url.searchParams.get("businessId"));
  const range = rangeSchema.parse(url.searchParams.get("range") ?? undefined);
  const [metrics, recentLeads] = await Promise.all([getDashboardMetrics(scope, range), getRecentLeads(scope)]);
  return NextResponse.json({ metrics, recentLeads });
});
