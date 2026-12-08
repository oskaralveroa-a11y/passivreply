import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { getCurrentUserId } from "@/lib/auth";

export const runtime = "nodejs";

const bodySchema = z.object({
  email: z.string().email().max(320),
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

export async function POST(request: NextRequest) {
  const userId = await requirePlatformAdmin();
  if (!userId) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: "Invalid email" }, { status: 400 });
  }

  const email = parsed.data.email.trim().toLowerCase();
  const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
  const invite = await prisma.platformInvite.create({
    data: {
      email,
      token: randomBytes(24).toString("base64url"),
      expiresAt,
      invitedByUserId: userId,
    },
  });

  await prisma.auditLog.create({
    data: {
      actorUserId: userId,
      action: "platform.invite",
      targetType: "platform_invite",
      targetId: invite.id,
      metadata: { email },
    },
  });

  return NextResponse.json({
    success: true,
    data: { email: invite.email, expiresAt: invite.expiresAt },
  });
}
