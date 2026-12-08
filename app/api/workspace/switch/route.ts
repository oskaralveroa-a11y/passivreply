import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { writeActiveWorkspaceId } from "@/lib/active-workspace";
import { getCurrentUserId } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  const workspaceId = typeof body?.workspaceId === "string" ? body.workspaceId : "";
  if (!workspaceId) {
    return NextResponse.json({ success: false, error: "Invalid workspace" }, { status: 400 });
  }
  const membership = await prisma.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId } },
    select: { workspaceId: true },
  });
  if (!membership) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }
  await writeActiveWorkspaceId(workspaceId);
  return NextResponse.json({ success: true, data: { workspaceId } });
}
