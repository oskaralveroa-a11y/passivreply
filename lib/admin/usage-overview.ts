import type { DmStatus, PlatformRole, WorkspaceRole } from "@/app/generated/prisma/client";
import { prisma } from "@/lib/db/client";
import { backfillContactsFromDmLogs } from "@/lib/contacts/sync";

export function usageSince(period: string | undefined, now = new Date()): Date | null {
  if (period === "7" || period === "30") {
    return new Date(now.getTime() - Number(period) * 24 * 60 * 60 * 1000);
  }
  return null;
}

export function latestActivity(updatedAt: Date, auditAt: Date | null): Date {
  if (!auditAt || updatedAt.getTime() >= auditAt.getTime()) return updatedAt;
  return auditAt;
}

export function isOpenPlatformInvite(
  invite: { acceptedAt: Date | null; revokedAt: Date | null; expiresAt: Date },
  now: Date
): boolean {
  return invite.acceptedAt == null && invite.revokedAt == null && invite.expiresAt.getTime() > now.getTime();
}

const STATUS_LABEL: Record<string, string> = {
  PENDING: "ausstehend",
  SENT: "gesendet",
  FAILED: "fehlgeschlagen",
  SKIPPED_DEDUP: "doppelt",
  SKIPPED_RATE_LIMIT: "Limit",
  SKIPPED_PLAN_LIMIT: "Kontingent",
  SKIPPED_NO_MATCH: "kein Treffer",
  UNKNOWN: "unklar",
  SKIPPED_OPTOUT: "abgemeldet",
  SKIPPED_COOLDOWN: "Pause",
  SKIPPED_WINDOW: "Fenster",
  SKIPPED_KILLSWITCH: "Not-Aus",
  SKIPPED_TEST: "Test",
  SIMULATED: "simuliert",
};

export function dmStatusLabel(status: string): string {
  return STATUS_LABEL[status] ?? status.toLowerCase();
}

export function platformRoleLabel(role: PlatformRole): string {
  return role === "PLATFORM_ADMIN" ? "Plattform-Admin" : "Nutzer";
}

export function workspaceRoleLabel(role: WorkspaceRole): string {
  if (role === "OWNER") return "Inhaber";
  if (role === "ADMIN") return "Admin";
  if (role === "VIEWER") return "Leser";
  return "Mitglied";
}

export async function loadUsageOverview(period: string | undefined) {
  await backfillContactsFromDmLogs();
  const now = new Date();
  const since = usageSince(period, now);
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const dated = since ? { createdAt: { gte: since } } : {};

  const [
    totalLogins,
    logins7,
    logins30,
    openInvites,
    users,
    auditPeaks,
    workspaces,
    accounts,
    campaigns,
    dmStatuses,
    contacts,
    clicks,
    campaignActivity,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { createdAt: { gte: weekAgo } } }),
    prisma.user.count({ where: { createdAt: { gte: monthAgo } } }),
    prisma.platformInvite.count({
      where: { acceptedAt: null, revokedAt: null, expiresAt: { gt: now } },
    }),
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
        updatedAt: true,
        platformRole: true,
        workspaceMembers: {
          select: {
            role: true,
            workspace: { select: { id: true, name: true } },
          },
        },
      },
    }),
    prisma.auditLog.groupBy({
      by: ["actorUserId"],
      where: { actorUserId: { not: null } },
      _max: { createdAt: true },
    }),
    prisma.workspace.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.instagramAccount.findMany({
      select: { workspaceId: true, username: true },
      orderBy: { username: "asc" },
    }),
    prisma.automation.groupBy({
      by: ["workspaceId", "isActive"],
      _count: { _all: true },
    }),
    prisma.dmLog.groupBy({
      by: ["workspaceId", "status"],
      where: dated,
      _count: { _all: true },
    }),
    prisma.contact.groupBy({
      by: ["workspaceId"],
      where: since ? { firstSeenAt: { gte: since } } : {},
      _count: { _all: true },
    }),
    prisma.linkClick.groupBy({
      by: ["workspaceId"],
      where: dated,
      _count: { _all: true },
    }),
    prisma.automation.groupBy({
      by: ["workspaceId"],
      _max: { updatedAt: true },
    }),
  ]);

  const auditByUser = new Map(
    auditPeaks.map((row) => [row.actorUserId, row._max.createdAt])
  );
  const userRows = users.map((user) => ({
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
    lastActivity: latestActivity(user.updatedAt, auditByUser.get(user.id) ?? null),
    role: platformRoleLabel(user.platformRole),
    workspaces: user.workspaceMembers.map((member) => ({
      id: member.workspace.id,
      name: member.workspace.name,
      role: workspaceRoleLabel(member.role),
    })),
  }));

  const usernames = new Map<string, string[]>();
  for (const account of accounts) {
    const list = usernames.get(account.workspaceId) ?? [];
    list.push(account.username);
    usernames.set(account.workspaceId, list);
  }
  const campaignCounts = new Map<string, { total: number; active: number }>();
  for (const row of campaigns) {
    const current = campaignCounts.get(row.workspaceId) ?? { total: 0, active: 0 };
    current.total += row._count._all;
    if (row.isActive) current.active += row._count._all;
    campaignCounts.set(row.workspaceId, current);
  }
  const statusCounts = new Map<string, Map<DmStatus, number>>();
  for (const row of dmStatuses) {
    const current = statusCounts.get(row.workspaceId) ?? new Map();
    current.set(row.status, row._count._all);
    statusCounts.set(row.workspaceId, current);
  }
  const contactCounts = new Map(contacts.map((row) => [row.workspaceId, row._count._all]));
  const clickCounts = new Map(clicks.map((row) => [row.workspaceId, row._count._all]));
  const activity = new Map(campaignActivity.map((row) => [row.workspaceId, row._max.updatedAt]));

  const workspaceRows = workspaces.map((workspace) => {
    const statuses = statusCounts.get(workspace.id) ?? new Map<DmStatus, number>();
    let matches = 0;
    for (const count of statuses.values()) matches += count;
    const breakdown = [...statuses.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([status, count]) => `${dmStatusLabel(status)} ${count}`);
    return {
      id: workspace.id,
      name: workspace.name,
      instagram: usernames.get(workspace.id) ?? [],
      campaigns: campaignCounts.get(workspace.id) ?? { total: 0, active: 0 },
      matches,
      simulated: statuses.get("SIMULATED") ?? 0,
      sent: statuses.get("SENT") ?? 0,
      breakdown,
      contacts: contactCounts.get(workspace.id) ?? 0,
      clicks: clickCounts.get(workspace.id) ?? 0,
      lastCampaignAt: activity.get(workspace.id) ?? null,
    };
  });

  return {
    period: since ? period : "alle",
    totalLogins,
    logins7,
    logins30,
    openInvites,
    users: userRows,
    workspaces: workspaceRows,
  };
}
