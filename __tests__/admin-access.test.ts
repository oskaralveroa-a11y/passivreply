import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({
  getCurrentUserId: vi.fn(),
}));
vi.mock("@/lib/db/client", () => ({
  prisma: { user: { findUnique: vi.fn() } },
}));

import { getCurrentUserId } from "@/lib/auth";
import { prisma } from "@/lib/db/client";
import { requirePlatformAdmin } from "@/lib/admin/access";
import { isOpenPlatformInvite, latestActivity, usageSince } from "@/lib/admin/usage-overview";

describe("platform admin access", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects a missing session and a user who is not a platform admin", async () => {
    vi.mocked(getCurrentUserId).mockResolvedValueOnce(null);
    await expect(requirePlatformAdmin()).resolves.toEqual({ ok: false, status: 401 });

    vi.mocked(getCurrentUserId).mockResolvedValueOnce("user_1");
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({ platformRole: "NONE" } as never);
    await expect(requirePlatformAdmin()).resolves.toEqual({ ok: false, status: 403 });
    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { id: "user_1" },
      select: { platformRole: true },
    });
  });

  it("allows only PLATFORM_ADMIN", async () => {
    vi.mocked(getCurrentUserId).mockResolvedValue("admin_1");
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ platformRole: "PLATFORM_ADMIN" } as never);
    await expect(requirePlatformAdmin()).resolves.toEqual({ ok: true, userId: "admin_1" });
  });
});

describe("usage overview helpers", () => {
  const now = new Date("2026-12-09T12:00:00.000Z");

  it("keeps open invites to those still waiting", () => {
    expect(isOpenPlatformInvite({
      acceptedAt: null,
      revokedAt: null,
      expiresAt: new Date("2026-12-20T00:00:00.000Z"),
    }, now)).toBe(true);
    expect(isOpenPlatformInvite({
      acceptedAt: now,
      revokedAt: null,
      expiresAt: new Date("2026-12-20T00:00:00.000Z"),
    }, now)).toBe(false);
    expect(isOpenPlatformInvite({
      acceptedAt: null,
      revokedAt: now,
      expiresAt: new Date("2026-12-20T00:00:00.000Z"),
    }, now)).toBe(false);
    expect(isOpenPlatformInvite({
      acceptedAt: null,
      revokedAt: null,
      expiresAt: new Date("2026-12-01T00:00:00.000Z"),
    }, now)).toBe(false);
  });

  it("uses the later of profile update and audit time", () => {
    const updated = new Date("2026-12-08T10:00:00.000Z");
    const audit = new Date("2026-12-09T09:00:00.000Z");
    expect(latestActivity(updated, audit)).toEqual(audit);
    expect(latestActivity(audit, updated)).toEqual(audit);
    expect(latestActivity(updated, null)).toEqual(updated);
    expect(usageSince("30", now)?.toISOString()).toBe("2026-11-09T12:00:00.000Z");
    expect(usageSince("alle", now)).toBeNull();
  });
});
