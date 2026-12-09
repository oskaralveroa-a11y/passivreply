import { z } from "zod";

export const workspaceRoleSchema = z.enum(["OWNER", "ADMIN", "MEMBER", "VIEWER"]);

export const updateUserSchema = z.object({
  name: z.string().trim().max(80).nullable(),
  email: z.string().trim().email().max(320),
  disabled: z.boolean(),
  memberships: z
    .array(
      z.object({
        workspaceId: z.string().min(1),
        role: workspaceRoleSchema,
      })
    )
    .max(50),
});

export const deleteUserSchema = z.object({
  confirmEmail: z.string().trim().email().max(320),
  force: z.boolean().optional(),
});

const ROLE_RANK = { VIEWER: 0, MEMBER: 1, ADMIN: 2, OWNER: 3 } as const;

export type MembershipSnapshot = {
  workspaceId: string;
  role: keyof typeof ROLE_RANK;
  workspace: {
    id: string;
    name: string;
    ownerId: string;
    simulationMode: boolean;
    members: { userId: string; role: keyof typeof ROLE_RANK; createdAt: string }[];
    instagramAccounts: { zernioAccountId: string | null; username: string }[];
    profileId: string | null;
  };
};

export type RemovalPlan = {
  soleWorkspaceIds: string[];
  ownerTransfers: { workspaceId: string; nextOwnerId: string }[];
  exclusiveZernioAccountIds: string[];
  exclusiveProfileIds: string[];
};

export function planUserRemoval(input: {
  userId: string;
  memberships: MembershipSnapshot[];
  /** Zernio account ids that still exist on a workspace that will survive. */
  survivingZernioAccountIds: string[];
  survivingProfileIds: string[];
}): RemovalPlan {
  const soleWorkspaceIds: string[] = [];
  const ownerTransfers: RemovalPlan["ownerTransfers"] = [];
  const dyingZernio = new Set<string>();
  const dyingProfiles = new Set<string>();

  for (const membership of input.memberships) {
    const others = membership.workspace.members.filter((member) => member.userId !== input.userId);
    const owns = membership.workspace.ownerId === input.userId;
    if (owns && others.length === 0) {
      soleWorkspaceIds.push(membership.workspace.id);
      for (const account of membership.workspace.instagramAccounts) {
        if (account.zernioAccountId) dyingZernio.add(account.zernioAccountId);
      }
      if (membership.workspace.profileId) dyingProfiles.add(membership.workspace.profileId);
      continue;
    }
    if (owns) {
      const next = [...others].sort((a, b) => {
        const rank = ROLE_RANK[b.role] - ROLE_RANK[a.role];
        if (rank !== 0) return rank;
        return a.createdAt.localeCompare(b.createdAt);
      })[0];
      if (next) ownerTransfers.push({ workspaceId: membership.workspace.id, nextOwnerId: next.userId });
    }
  }

  const survivingAccounts = new Set(input.survivingZernioAccountIds);
  const survivingProfiles = new Set(input.survivingProfileIds);
  return {
    soleWorkspaceIds,
    ownerTransfers,
    exclusiveZernioAccountIds: [...dyingZernio].filter((id) => !survivingAccounts.has(id)),
    exclusiveProfileIds: [...dyingProfiles].filter((id) => !survivingProfiles.has(id)),
  };
}

export function emailsMatch(left: string | null | undefined, right: string) {
  return (left ?? "").trim().toLowerCase() === right.trim().toLowerCase();
}
