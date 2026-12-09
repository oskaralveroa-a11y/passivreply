import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { requirePlatformAdmin } from "@/lib/admin/access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const access = await requirePlatformAdmin();
  if (!access.ok) {
    return NextResponse.json(
      { success: false, error: access.status === 401 ? "Unauthorized" : "Forbidden" },
      { status: access.status }
    );
  }
  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      email: true,
      disabled: true,
      platformRole: true,
      createdAt: true,
      workspaceMembers: {
        select: {
          role: true,
          workspace: {
            select: {
              id: true,
              name: true,
              simulationMode: true,
              instagramAccounts: {
                where: { explicitlyLinked: true },
                select: { username: true, provider: true, zernioAccountId: true },
              },
            },
          },
        },
      },
    },
  });
  return NextResponse.json({
    success: true,
    data: users.map((user) => ({
      ...user,
      createdAt: user.createdAt.toISOString(),
    })),
  });
}
