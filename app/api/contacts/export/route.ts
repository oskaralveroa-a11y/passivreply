import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import {
  canExportWorkspaceData,
  getCurrentWorkspaceContext,
} from "@/lib/workspace-access";
import { toCsv } from "@/lib/utils/csv";

export const runtime = "nodejs";

const buckets = new Map<string, { count: number; resetAt: number }>();

function allowExport(key: string): boolean {
  const now = Date.now();
  const current = buckets.get(key);
  if (!current || current.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + 60 * 60 * 1000 });
    return true;
  }
  if (current.count >= 10) return false;
  current.count += 1;
  return true;
}

export async function GET() {
  const context = await getCurrentWorkspaceContext();
  if (!context) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }
  if (!canExportWorkspaceData(context.role)) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }
  if (!allowExport(context.userId)) {
    return NextResponse.json({ success: false, error: "Export rate limit" }, { status: 429 });
  }

  const contacts = await prisma.contact.findMany({
    where: { workspaceId: context.workspaceId },
    orderBy: { lastSeenAt: "desc" },
  });

  const csv = toCsv(
    ["instagram_user_id", "display_name", "opted_out_at", "blocked_at", "first_seen_at", "last_seen_at"],
    contacts.map((contact) => [
      contact.instagramUserId,
      contact.displayName ?? "",
      contact.optedOutAt?.toISOString() ?? "",
      contact.blockedAt?.toISOString() ?? "",
      contact.firstSeenAt.toISOString(),
      contact.lastSeenAt.toISOString(),
    ])
  );

  await prisma.auditLog.create({
    data: {
      workspaceId: context.workspaceId,
      actorUserId: context.userId,
      action: "contacts.export",
      targetType: "workspace",
      targetId: context.workspaceId,
      metadata: { rows: contacts.length },
    },
  });

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": "attachment; filename=\"kontakte.csv\"",
      "Cache-Control": "no-store",
    },
  });
}
