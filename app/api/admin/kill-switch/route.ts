import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { getCurrentUserId } from "@/lib/auth";

export const runtime = "nodejs";

const bodySchema = z.object({
  sendingDisabled: z.boolean(),
  reason: z.string().max(500).optional(),
});

async function requirePlatformAdmin(): Promise<string | null> {
  const userId = await getCurrentUserId();
  if (!userId) return null;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { platformRole: true },
  });
  return user?.platformRole === "PLATFORM_ADMIN" ? userId : null;
}

export async function GET() {
  const userId = await requirePlatformAdmin();
  if (!userId) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }
  const row = await prisma.killSwitch.findUnique({ where: { id: "global" } });
  return NextResponse.json({
    success: true,
    data: {
      sendingDisabled: row?.sendingDisabled ?? false,
      reason: row?.reason ?? null,
      updatedAt: row?.updatedAt ?? null,
    },
  });
}

export async function POST(request: NextRequest) {
  const userId = await requirePlatformAdmin();
  if (!userId) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: "Invalid input" }, { status: 400 });
  }

  const row = await prisma.killSwitch.upsert({
    where: { id: "global" },
    create: {
      id: "global",
      sendingDisabled: parsed.data.sendingDisabled,
      reason: parsed.data.reason ?? null,
      updatedByUserId: userId,
    },
    update: {
      sendingDisabled: parsed.data.sendingDisabled,
      reason: parsed.data.reason ?? null,
      updatedByUserId: userId,
    },
  });

  await prisma.auditLog.create({
    data: {
      actorUserId: userId,
      action: parsed.data.sendingDisabled ? "kill_switch.on" : "kill_switch.off",
      targetType: "kill_switch",
      targetId: "global",
      metadata: { reason: parsed.data.reason ?? null },
    },
  });

  return NextResponse.json({
    success: true,
    data: { sendingDisabled: row.sendingDisabled, reason: row.reason },
  });
}
