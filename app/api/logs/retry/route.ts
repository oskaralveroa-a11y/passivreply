import { NextRequest, NextResponse } from "next/server";
import { canManageWorkspace, getCurrentWorkspaceContext } from "@/lib/workspace-access";
import { retryFailedInline } from "@/lib/zernio/inline-deliver";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const context = await getCurrentWorkspaceContext();
  if (!context) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageWorkspace(context.role)) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const logId = typeof body?.id === "string" ? body.id : "";
  const confirmed = body?.confirm === true;
  if (!logId) {
    return NextResponse.json({ success: false, error: "Eintrag fehlt" }, { status: 400 });
  }
  if (!confirmed) {
    return NextResponse.json(
      { success: false, error: "Bitte die Wiederholung bestätigen" },
      { status: 400 }
    );
  }

  const result = await retryFailedInline({ logId, workspaceId: context.workspaceId });
  if (!result.ok) {
    return NextResponse.json({ success: false, error: result.error }, { status: result.status });
  }
  return NextResponse.json({ success: true, data: { status: result.status } });
}
