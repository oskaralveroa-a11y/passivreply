import { NextRequest, NextResponse } from "next/server";
import { getCurrentUserId, getCurrentWorkspaceId } from "@/lib/auth";
import { linkedAccountWhere } from "@/lib/instagram-accounts";
import { prisma } from "@/lib/db/client";
import { zurichDayStart, zurichMonthStart } from "@/lib/billing/month";
import { backfillContactsFromDmLogs } from "@/lib/contacts/sync";
import { ensureWorkspaceTrackedLinks } from "@/lib/tracking/ensure-links";
import {
  calculateCtr,
  CLICK_ROW_SELECT,
  countUniqueClicks,
  normalizeTopKeywords,
  summarizeDmStatuses,
} from "@/lib/tracking/analytics";

export async function GET(request: NextRequest) {
  const workspaceId = await getCurrentWorkspaceId();
  if (!workspaceId) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 }
    );
  }

  const userId = await getCurrentUserId();

  const now = new Date();
  const todayStart = zurichDayStart(now);
  const weekStart = new Date(todayStart);
  weekStart.setDate(weekStart.getDate() - 7);
  const chartStart = new Date(todayStart);
  chartStart.setDate(chartStart.getDate() - 6);
  const monthStart = zurichMonthStart(now);
  await backfillContactsFromDmLogs(workspaceId);
  await ensureWorkspaceTrackedLinks(workspaceId);
  const requestedInstagramAccountId =
    request.nextUrl.searchParams.get("instagramAccountId");
  const selectedAccountId =
    requestedInstagramAccountId && requestedInstagramAccountId !== "all"
      ? requestedInstagramAccountId
      : null;
  const accountFilter = selectedAccountId
    ? { instagramAccountId: selectedAccountId }
    : {};

  const [
    workspace,
    instagramAccount,
    instagramAccounts,
    totalAutomations,
    activeAutomations,
    dmsSentToday,
    dmsSentWeek,
    dmsSentMonth,
    totalDMs,
    dmStatusCountsThisMonth,
    clickRowsThisMonth,
    allClickRows,
    topKeywordRows,
    recentLogs,
    user,
    contactsCount,
    sentTimes,
  ] = await Promise.all([
    prisma.workspace.findUnique({
      where: { id: workspaceId },
      select: {
        name: true,
        dmsSentThisPeriod: true,
      },
    }),
    prisma.instagramAccount.findFirst({
      where: linkedAccountWhere(workspaceId),
      orderBy: { connectedAt: "desc" },
      select: {
        id: true,
        username: true,
        instagramId: true,
        provider: true,
        tokenExpiresAt: true,
        webhookSubscribed: true,
      },
    }),
    prisma.instagramAccount.findMany({
      where: linkedAccountWhere(workspaceId),
      orderBy: { connectedAt: "desc" },
      select: {
        id: true,
        username: true,
        instagramId: true,
        name: true,
        provider: true,
        tokenExpiresAt: true,
        webhookSubscribed: true,
      },
    }),
    prisma.automation.count({ where: { workspaceId, ...accountFilter } }),
    prisma.automation.count({
      where: { workspaceId, isActive: true, ...accountFilter },
    }),
    prisma.dmLog.count({
      where: {
        workspaceId,
        status: "SENT",
        createdAt: { gte: todayStart },
        ...accountFilter,
      },
    }),
    prisma.dmLog.count({
      where: {
        workspaceId,
        status: "SENT",
        createdAt: { gte: weekStart },
        ...accountFilter,
      },
    }),
    prisma.dmLog.count({
      where: {
        workspaceId,
        status: "SENT",
        createdAt: { gte: monthStart },
        ...accountFilter,
      },
    }),
    prisma.dmLog.count({
      where: { workspaceId, status: "SENT", ...accountFilter },
    }),
    prisma.dmLog.groupBy({
      by: ["status"],
      where: { workspaceId, createdAt: { gte: monthStart }, ...accountFilter },
      _count: { _all: true },
    }),
    prisma.linkClick.findMany({
      where: { workspaceId, createdAt: { gte: monthStart }, ...accountFilter },
      select: CLICK_ROW_SELECT,
    }),
    prisma.linkClick.findMany({
      where: { workspaceId, ...accountFilter },
      select: CLICK_ROW_SELECT,
    }),
    prisma.dmLog.groupBy({
      by: ["matchedKeyword"],
      where: { workspaceId, matchedKeyword: { not: null }, ...accountFilter },
      _count: { _all: true },
    }),
    prisma.dmLog.findMany({
      where: { workspaceId, ...accountFilter },
      orderBy: { createdAt: "desc" },
      take: 10,
      include: {
        automation: { select: { name: true } },
        instagramAccount: { select: { username: true } },
      },
    }),
    userId
      ? prisma.user.findUnique({
          where: { id: userId },
          select: { name: true, email: true },
        })
      : Promise.resolve(null),
    prisma.contact.count({ where: { workspaceId } }),
    prisma.dmLog.findMany({
      where: {
        workspaceId,
        status: "SENT",
        createdAt: { gte: chartStart },
        ...accountFilter,
      },
      select: { createdAt: true },
    }),
  ]);

  const dailyDMs: { date: string; count: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const dayStart = new Date(todayStart);
    dayStart.setDate(dayStart.getDate() - i);
    const dayEnd = new Date(dayStart);
    dayEnd.setDate(dayEnd.getDate() + 1);
    const count = sentTimes.filter(
      (row) => row.createdAt >= dayStart && row.createdAt < dayEnd
    ).length;
    dailyDMs.push({
      date: dayStart.toLocaleDateString("en-US", { weekday: "short" }),
      count,
    });
  }

  const trackedLinkCount = await prisma.trackedLink.count({ where: { workspaceId, ...accountFilter } });
  const trackingAvailable = trackedLinkCount > 0;
  const clicksThisMonth = trackingAvailable ? countUniqueClicks(clickRowsThisMonth) : null;
  const totalClicks = trackingAvailable ? countUniqueClicks(allClickRows) : null;

  const monthlyStatusSummary = summarizeDmStatuses(
    dmStatusCountsThisMonth.map((row) => ({
      status: row.status,
      _count: row._count._all,
    }))
  );
  const topKeywords = normalizeTopKeywords(
    topKeywordRows.map((row) => ({
      matchedKeyword: row.matchedKeyword,
      _count: row._count._all,
    }))
  );

  const firstName =
    user?.name?.trim().split(/\s+/)[0] ||
    user?.email?.split("@")[0] ||
    null;

  return NextResponse.json({
    success: true,
    data: {
      userName: firstName,
      contactsCount,
      workspace: workspace
        ? { ...workspace, dmsSentThisPeriod: dmsSentMonth }
        : workspace,
      instagramAccount,
      instagramAccounts,
      selectedInstagramAccountId: selectedAccountId,
      totalAutomations,
      activeAutomations,
      dmsSentToday,
      dmsSentWeek,
      dmsSentMonth,
      dmsSkippedMonth: monthlyStatusSummary.skipped,
      dmsFailedMonth: monthlyStatusSummary.failed,
      totalDMs,
      clicksThisMonth,
      totalClicks,
      trackingAvailable,
      ctrThisMonth: trackingAvailable && clicksThisMonth != null ? calculateCtr(clicksThisMonth, dmsSentMonth) : null,
      topKeywords,
      dailyDMs,
      recentLogs,
    },
  });
}
