import { prisma } from "@/lib/db/client";

const SKIP_PREFIXES = ["sim:"];

function usableCommenterId(commenterId: string) {
  return Boolean(commenterId) && !SKIP_PREFIXES.some((prefix) => commenterId.startsWith(prefix));
}

/** Remember a person who matched a campaign. Safe to call more than once. */
export async function rememberContact(input: {
  workspaceId: string;
  instagramUserId: string;
  displayName?: string | null;
  seenAt?: Date;
}) {
  if (!usableCommenterId(input.instagramUserId)) return;
  if (typeof prisma.contact?.upsert !== "function") return;
  const seenAt = input.seenAt ?? new Date();
  const displayName = input.displayName?.replace(/^@/, "").trim() || null;
  try {
    await prisma.contact.upsert({
      where: {
        workspaceId_instagramUserId: {
          workspaceId: input.workspaceId,
          instagramUserId: input.instagramUserId,
        },
      },
      create: {
        workspaceId: input.workspaceId,
        instagramUserId: input.instagramUserId,
        displayName,
        firstSeenAt: seenAt,
        lastSeenAt: seenAt,
      },
      update: {
        lastSeenAt: seenAt,
        ...(displayName ? { displayName } : {}),
      },
    });
  } catch (error) {
    console.warn(
      "[contacts] Kontakt konnte nicht gespeichert werden:",
      error instanceof Error ? error.message : "unbekannt"
    );
  }
}

/**
 * Insert missing Contact rows from existing DmLog recipients.
 * Only writes Contact. Does not change campaigns, logs or simulation.
 */
export async function backfillContactsFromDmLogs(workspaceId?: string) {
  if (typeof prisma.dmLog?.findMany !== "function" || typeof prisma.contact?.upsert !== "function") {
    return 0;
  }
  const logs = await prisma.dmLog.findMany({
    where: {
      ...(workspaceId ? { workspaceId } : {}),
      NOT: { commenterId: { startsWith: "sim:" } },
    },
    select: {
      workspaceId: true,
      commenterId: true,
      commenterName: true,
      createdAt: true,
    },
    orderBy: { createdAt: "asc" },
  });

  const grouped = new Map<
    string,
    { workspaceId: string; instagramUserId: string; displayName: string | null; firstSeenAt: Date; lastSeenAt: Date }
  >();
  for (const log of logs) {
    if (!usableCommenterId(log.commenterId)) continue;
    const key = `${log.workspaceId}:${log.commenterId}`;
    const current = grouped.get(key);
    const displayName = log.commenterName?.replace(/^@/, "").trim() || null;
    if (!current) {
      grouped.set(key, {
        workspaceId: log.workspaceId,
        instagramUserId: log.commenterId,
        displayName,
        firstSeenAt: log.createdAt,
        lastSeenAt: log.createdAt,
      });
      continue;
    }
    if (log.createdAt < current.firstSeenAt) current.firstSeenAt = log.createdAt;
    if (log.createdAt > current.lastSeenAt) current.lastSeenAt = log.createdAt;
    if (displayName) current.displayName = displayName;
  }

  let written = 0;
  for (const row of grouped.values()) {
    await prisma.contact.upsert({
      where: {
        workspaceId_instagramUserId: {
          workspaceId: row.workspaceId,
          instagramUserId: row.instagramUserId,
        },
      },
      create: row,
      update: {
        lastSeenAt: row.lastSeenAt,
        ...(row.displayName ? { displayName: row.displayName } : {}),
      },
    });
    written += 1;
  }
  return written;
}

export type ContactListRow = {
  id: string;
  instagramUserId: string;
  displayName: string | null;
  optedOutAt: Date | null;
  lastSeenAt: Date;
  campaign: string | null;
  tag: string | null;
};

export async function listContactsWithActivity(workspaceId: string): Promise<ContactListRow[]> {
  await backfillContactsFromDmLogs(workspaceId);
  const contacts = await prisma.contact.findMany({
    where: { workspaceId },
    orderBy: { lastSeenAt: "desc" },
    take: 500,
  });
  if (contacts.length === 0) return [];

  const logs = await prisma.dmLog.findMany({
    where: {
      workspaceId,
      commenterId: { in: contacts.map((contact) => contact.instagramUserId) },
    },
    orderBy: { createdAt: "desc" },
    select: {
      commenterId: true,
      matchedKeyword: true,
      createdAt: true,
      automation: { select: { name: true } },
    },
  });
  const latest = new Map<string, { campaign: string; tag: string | null; at: Date }>();
  for (const log of logs) {
    if (latest.has(log.commenterId)) continue;
    latest.set(log.commenterId, {
      campaign: log.automation.name,
      tag: log.matchedKeyword,
      at: log.createdAt,
    });
  }

  return contacts.map((contact) => {
    const activity = latest.get(contact.instagramUserId);
    return {
      id: contact.id,
      instagramUserId: contact.instagramUserId,
      displayName: contact.displayName,
      optedOutAt: contact.optedOutAt,
      lastSeenAt: activity && activity.at > contact.lastSeenAt ? activity.at : contact.lastSeenAt,
      campaign: activity?.campaign ?? null,
      tag: activity?.tag ?? null,
    };
  });
}
