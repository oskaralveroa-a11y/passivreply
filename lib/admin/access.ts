import { getCurrentUserId } from "@/lib/auth";
import { prisma } from "@/lib/db/client";

export type AdminAccess =
  | { ok: true; userId: string }
  | { ok: false; status: 401 | 403 };

/** Server-side gate. The browser role is never trusted. */
export async function requirePlatformAdmin(): Promise<AdminAccess> {
  const userId = await getCurrentUserId();
  if (!userId) return { ok: false, status: 401 };
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { platformRole: true },
  });
  if (user?.platformRole !== "PLATFORM_ADMIN") return { ok: false, status: 403 };
  return { ok: true, userId };
}
