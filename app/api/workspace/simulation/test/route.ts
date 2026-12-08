import { NextResponse } from "next/server";
import { simulateComment } from "@/lib/zernio/inline-deliver";
import { canManageWorkspace, getCurrentWorkspaceContext } from "@/lib/workspace-access";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const context = await getCurrentWorkspaceContext();
  if (!context) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  if (!canManageWorkspace(context.role)) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  const username = typeof body?.username === "string" ? body.username.trim().replace(/^@/, "") : "";
  if (!text || text.length > 1000 || !username || username.length > 80) {
    return NextResponse.json({ success: false, error: "Invalid comment" }, { status: 400 });
  }
  const planned = await simulateComment({
    workspaceId: context.workspaceId,
    text,
    username,
  });
  return NextResponse.json({
    success: true,
    data: planned ?? { matched: false },
  });
}
