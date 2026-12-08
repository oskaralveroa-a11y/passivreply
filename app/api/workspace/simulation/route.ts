import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { zernioDryRunEnv } from "@/lib/processing-mode";
import { canManageWorkspace, getCurrentWorkspaceContext } from "@/lib/workspace-access";

export const runtime = "nodejs";

export async function GET() {
  const context = await getCurrentWorkspaceContext();
  if (!context) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({
    success: true,
    data: {
      enabled: context.workspace.simulationMode,
      lockedByEnv: zernioDryRunEnv(),
      canManage: canManageWorkspace(context.role),
    },
  });
}

export async function PATCH(request: Request) {
  const context = await getCurrentWorkspaceContext();
  if (!context) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  if (!canManageWorkspace(context.role)) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  if (typeof body?.enabled !== "boolean") {
    return NextResponse.json({ success: false, error: "Invalid value" }, { status: 400 });
  }
  const workspace = await prisma.workspace.update({
    where: { id: context.workspaceId },
    data: { simulationMode: body.enabled },
    select: { simulationMode: true },
  });
  return NextResponse.json({
    success: true,
    data: { enabled: workspace.simulationMode, lockedByEnv: zernioDryRunEnv() },
  });
}
