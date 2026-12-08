import { cookies } from "next/headers";
import type { Workspace, WorkspaceRole } from "@/app/generated/prisma/client";
import { prisma } from "@/lib/db/client";
import { ensureWorkspaceForUser } from "@/lib/workspace";
import { pickActiveMembership } from "@/lib/workspace-policy";

export const ACTIVE_WORKSPACE_COOKIE = "passivreply-workspace";

export async function readActiveWorkspaceId(): Promise<string | null> {
  try {
    const store = await cookies();
    return store.get(ACTIVE_WORKSPACE_COOKIE)?.value ?? null;
  } catch {
    return null;
  }
}

export async function writeActiveWorkspaceId(workspaceId: string): Promise<void> {
  const store = await cookies();
  store.set(ACTIVE_WORKSPACE_COOKIE, workspaceId, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  });
}

type MembershipRow = {
  workspaceId: string;
  role: WorkspaceRole;
  workspace: Workspace;
};

async function membershipsFor(userId: string): Promise<MembershipRow[]> {
  return prisma.workspaceMember.findMany({
    where: { userId },
    include: { workspace: true },
    orderBy: { createdAt: "asc" },
  });
}

export async function getActiveWorkspaceForUser(userId: string): Promise<{
  workspace: Workspace;
  role: WorkspaceRole;
  memberships: MembershipRow[];
}> {
  let memberships = await membershipsFor(userId);
  if (memberships.length === 0) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true },
    });
    await ensureWorkspaceForUser(userId, user?.email);
    memberships = await membershipsFor(userId);
  }
  const active = pickActiveMembership(memberships, await readActiveWorkspaceId());
  if (!active) {
    throw new Error("Workspace membership missing after ensure");
  }
  return { workspace: active.workspace, role: active.role, memberships };
}
