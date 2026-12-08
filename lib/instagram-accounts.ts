import { prisma } from "@/lib/db/client";
import { instagramProviderMode } from "@/lib/env";

/** Accounts a campaign, simulation, webhook or poll may use. */
export function linkedAccountWhere(workspaceId: string) {
  if (instagramProviderMode() === "zernio") {
    return {
      workspaceId,
      provider: "ZERNIO" as const,
      zernioAccountId: { not: null },
      explicitlyLinked: true,
    };
  }
  return { workspaceId };
}

export function isLinkedZernioAccount(account: {
  provider: string;
  zernioAccountId?: string | null;
  explicitlyLinked?: boolean;
}) {
  return (
    account.provider === "ZERNIO" &&
    Boolean(account.zernioAccountId) &&
    account.explicitlyLinked === true
  );
}

export async function canConnectInstagramAccount({
  workspaceId,
  instagramId,
}: {
  workspaceId: string;
  instagramId: string;
}) {
  const existingAccount = await prisma.instagramAccount.findUnique({
    where: { instagramId },
    select: { workspaceId: true, provider: true },
  });

  if (existingAccount && (existingAccount.workspaceId !== workspaceId || existingAccount.provider === "ZERNIO")) {
    return {
      allowed: false,
      reason: "already_connected" as const,
    };
  }

  return {
    allowed: true,
    reason: null,
  };
}

export async function getWorkspaceInstagramAccount(
  workspaceId: string,
  instagramAccountId?: string | null
) {
  if (instagramAccountId && instagramAccountId !== "all") {
    return prisma.instagramAccount.findFirst({
      where: { ...linkedAccountWhere(workspaceId), id: instagramAccountId },
    });
  }

  return prisma.instagramAccount.findFirst({
    where: linkedAccountWhere(workspaceId),
    orderBy: { connectedAt: "desc" },
  });
}

