import { prisma } from "@/lib/db/client";
import { emailsMatch, planUserRemoval, type MembershipSnapshot } from "@/lib/admin/manage-users";
import { cleanupExclusiveZernio } from "@/lib/admin/zernio-cleanup";

export type UserRemoval =
  | { ok: true; simulatedZernio: boolean; disconnectedAccountIds: string[]; orphaned: string[] }
  | { ok: false; status: number; error: string; orphans?: { id: string; kind: string; detail: string }[] };

export async function removePlatformUser(input: {
  actorUserId: string;
  targetUserId: string;
  confirmEmail: string;
  force: boolean;
}): Promise<UserRemoval> {
  if (input.actorUserId === input.targetUserId) {
    return { ok: false, status: 400, error: "Du kannst dich nicht selbst löschen." };
  }
  const user = await prisma.user.findUnique({
    where: { id: input.targetUserId },
    include: {
      workspaceMembers: {
        include: {
          workspace: {
            include: {
              members: { select: { userId: true, role: true, createdAt: true } },
              instagramAccounts: { select: { zernioAccountId: true, username: true } },
              zernioConnection: { select: { profileId: true } },
            },
          },
        },
      },
    },
  });
  if (!user) return { ok: false, status: 404, error: "Benutzer nicht gefunden." };
  if (!emailsMatch(user.email, input.confirmEmail)) {
    return { ok: false, status: 400, error: "Die E-Mail stimmt nicht." };
  }

  const memberships: MembershipSnapshot[] = user.workspaceMembers.map((membership) => ({
    workspaceId: membership.workspaceId,
    role: membership.role,
    workspace: {
      id: membership.workspace.id,
      name: membership.workspace.name,
      ownerId: membership.workspace.ownerId,
      simulationMode: membership.workspace.simulationMode,
      members: membership.workspace.members.map((member) => ({
        userId: member.userId,
        role: member.role,
        createdAt: member.createdAt.toISOString(),
      })),
      instagramAccounts: membership.workspace.instagramAccounts,
      profileId: membership.workspace.zernioConnection?.profileId ?? null,
    },
  }));

  const draft = planUserRemoval({
    userId: user.id,
    memberships,
    survivingZernioAccountIds: [],
    survivingProfileIds: [],
  });
  const [otherAccounts, otherProfiles] = await Promise.all([
    draft.exclusiveZernioAccountIds.length
      ? prisma.instagramAccount.findMany({
          where: {
            zernioAccountId: { in: draft.exclusiveZernioAccountIds },
            workspaceId: { notIn: draft.soleWorkspaceIds },
          },
          select: { zernioAccountId: true },
        })
      : [],
    draft.exclusiveProfileIds.length
      ? prisma.zernioConnection.findMany({
          where: {
            profileId: { in: draft.exclusiveProfileIds },
            workspaceId: { notIn: draft.soleWorkspaceIds },
          },
          select: { profileId: true },
        })
      : [],
  ]);
  const plan = planUserRemoval({
    userId: user.id,
    memberships,
    survivingZernioAccountIds: otherAccounts
      .map((row) => row.zernioAccountId)
      .filter((id): id is string => Boolean(id)),
    survivingProfileIds: otherProfiles
      .map((row) => row.profileId)
      .filter((id): id is string => Boolean(id)),
  });

  const cleanup = await cleanupExclusiveZernio({
    accountIds: plan.exclusiveZernioAccountIds,
    profileIds: plan.exclusiveProfileIds,
  });
  if (cleanup.failed.length > 0 && !input.force) {
    return {
      ok: false,
      status: 409,
      error: "Zernio konnte nicht jedes Konto trennen. Die Datenbank ist unverändert.",
      orphans: cleanup.failed,
    };
  }

  await prisma.$transaction(async (tx) => {
    for (const transfer of plan.ownerTransfers) {
      await tx.workspace.update({
        where: { id: transfer.workspaceId },
        data: { ownerId: transfer.nextOwnerId },
      });
      await tx.workspaceMember.update({
        where: { workspaceId_userId: { workspaceId: transfer.workspaceId, userId: transfer.nextOwnerId } },
        data: { role: "OWNER" },
      });
    }
    if (plan.soleWorkspaceIds.length > 0) {
      const logs = await tx.dmLog.findMany({
        where: { workspaceId: { in: plan.soleWorkspaceIds } },
        select: { id: true },
      });
      if (logs.length > 0) {
        await tx.deliveryAttempt.deleteMany({ where: { dmLogId: { in: logs.map((log) => log.id) } } });
      }
      await tx.workspace.deleteMany({ where: { id: { in: plan.soleWorkspaceIds } } });
    }
    await tx.user.delete({ where: { id: user.id } });
    await tx.auditLog.create({
      data: {
        actorUserId: input.actorUserId,
        action: "admin.user.delete",
        targetType: "user",
        targetId: user.id,
        metadata: {
          email: user.email,
          soleWorkspaceIds: plan.soleWorkspaceIds,
          simulatedZernio: cleanup.simulated,
          disconnectedAccountIds: cleanup.disconnectedAccountIds,
          orphaned: cleanup.failed,
        },
      },
    });
  });

  return {
    ok: true,
    simulatedZernio: cleanup.simulated,
    disconnectedAccountIds: cleanup.disconnectedAccountIds,
    orphaned: cleanup.failed.map((item) => item.id),
  };
}
