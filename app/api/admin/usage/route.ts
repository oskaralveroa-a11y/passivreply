import { NextRequest, NextResponse } from "next/server";
import { requirePlatformAdmin } from "@/lib/admin/access";
import { loadUsageOverview } from "@/lib/admin/usage-overview";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const access = await requirePlatformAdmin();
  if (!access.ok) {
    return NextResponse.json(
      { success: false, error: access.status === 401 ? "Unauthorized" : "Forbidden" },
      { status: access.status }
    );
  }
  const data = await loadUsageOverview(request.nextUrl.searchParams.get("zeit") ?? undefined);
  return NextResponse.json({ success: true, data });
}
