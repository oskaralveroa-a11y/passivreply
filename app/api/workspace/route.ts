import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { writeActiveWorkspaceId } from "@/lib/active-workspace";
import {
  canManageWorkspace,
  getCurrentWorkspaceContext,
} from "@/lib/workspace-access";
import {
  canCreateAdditionalWorkspace,
  normalizeWorkspaceName,
} from "@/lib/workspace-policy";

export const runtime = "nodejs";

async function platformRoleFor(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { platformRole: true },
  });
  return user?.platformRole ?? "NONE";
}

export async function GET() {
  const context = await getCurrentWorkspaceContext();
  if (!context) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }
  const memberships = await prisma.workspaceMember.findMany({
    where: { userId: context.userId },
    include: { workspace: { select: { id: true, name: true } } },
    orderBy: { createdAt: "asc" },
  });
  const platformRole = await platformRoleFor(context.userId);
  return NextResponse.json({
    success: true,
    data: {
      activeId: context.workspaceId,
      canRename: canManageWorkspace(context.role),
      canCreate: canCreateAdditionalWorkspace(platformRole),
      workspaces: memberships.map((membership) => ({
        id: membership.workspace.id,
        name: membership.workspace.name,
        role: membership.role,
      })),
    },
  });
}

export async function PATCH(request: NextRequest) {
  const context = await getCurrentWorkspaceContext();
  if (!context) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageWorkspace(context.role)) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  const name = normalizeWorkspaceName(body?.name);
  if (!name) {
    return NextResponse.json({ success: false, error: "Invalid name" }, { status: 400 });
  }
  const workspace = await prisma.workspace.update({
    where: { id: context.workspaceId },
    data: { name },
    select: { id: true, name: true },
  });
  await prisma.auditLog.create({
    data: {
      workspaceId: context.workspaceId,
      actorUserId: context.userId,
      action: "workspace.rename",
      targetType: "workspace",
      targetId: workspace.id,
      metadata: { name },
    },
  });
  return NextResponse.json({ success: true, data: workspace });
}

export async function POST(request: NextRequest) {
  const context = await getCurrentWorkspaceContext();
  if (!context) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }
  const platformRole = await platformRoleFor(context.userId);
  if (!canCreateAdditionalWorkspace(platformRole)) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  const name = normalizeWorkspaceName(body?.name);
  if (!name) {
    return NextResponse.json({ success: false, error: "Invalid name" }, { status: 400 });
  }
  const workspace = await prisma.workspace.create({
    data: {
      name,
      ownerId: context.userId,
      members: { create: { userId: context.userId, role: "OWNER" } },
    },
    select: { id: true, name: true },
  });
  await writeActiveWorkspaceId(workspace.id);
  await prisma.auditLog.create({
    data: {
      workspaceId: workspace.id,
      actorUserId: context.userId,
      action: "workspace.create",
      targetType: "workspace",
      targetId: workspace.id,
      metadata: { name },
    },
  });
  return NextResponse.json({ success: true, data: workspace }, { status: 201 });
}
