import { beforeEach, describe, expect, it, vi } from "vitest";
import { planUserRemoval, type MembershipSnapshot } from "../lib/admin/manage-users";

const passiv: MembershipSnapshot = {
  workspaceId: "ws-passiv",
  role: "OWNER",
  workspace: {
    id: "ws-passiv",
    name: "passivstrategie",
    ownerId: "oskar",
    simulationMode: false,
    members: [
      { userId: "oskar", role: "OWNER", createdAt: "2026-01-01T00:00:00.000Z" },
      { userId: "guest", role: "MEMBER", createdAt: "2026-02-01T00:00:00.000Z" },
    ],
    instagramAccounts: [{ zernioAccountId: "6b18319e", username: "passivstrategie" }],
    profileId: "profile-oskar",
  },
};

function sole(userId: string): MembershipSnapshot {
  return {
    workspaceId: "ws-solo",
    role: "OWNER",
    workspace: {
      id: "ws-solo",
      name: "ki_statt_ueberstunden",
      ownerId: userId,
      simulationMode: true,
      members: [{ userId, role: "OWNER", createdAt: "2026-03-01T00:00:00.000Z" }],
      instagramAccounts: [{ zernioAccountId: "za-solo", username: "neu" }],
      profileId: "profile-solo",
    },
  };
}

describe("user removal plan", () => {
  it("deletes a sole workspace and keeps a shared Zernio account", () => {
    const plan = planUserRemoval({
      userId: "guest",
      memberships: [passiv, sole("guest")],
      survivingZernioAccountIds: ["6b18319e"],
      survivingProfileIds: ["profile-oskar"],
    });
    expect(plan.soleWorkspaceIds).toEqual(["ws-solo"]);
    expect(plan.exclusiveZernioAccountIds).toEqual(["za-solo"]);
    expect(plan.exclusiveProfileIds).toEqual(["profile-solo"]);
    expect(plan.exclusiveZernioAccountIds).not.toContain("6b18319e");
    expect(plan.ownerTransfers).toEqual([]);
  });

  it("transfers a shared workspace the person owns", () => {
    const owned = {
      ...passiv,
      workspaceId: "ws-passiv",
      workspace: { ...passiv.workspace, ownerId: "guest" },
    };
    const plan = planUserRemoval({
      userId: "guest",
      memberships: [owned],
      survivingZernioAccountIds: ["6b18319e"],
      survivingProfileIds: [],
    });
    expect(plan.soleWorkspaceIds).toEqual([]);
    expect(plan.ownerTransfers).toEqual([{ workspaceId: "ws-passiv", nextOwnerId: "oskar" }]);
    expect(plan.exclusiveZernioAccountIds).toEqual([]);
  });
});

const tx = {
  workspace: { update: vi.fn(), deleteMany: vi.fn() },
  workspaceMember: { update: vi.fn() },
  dmLog: { findMany: vi.fn().mockResolvedValue([]) },
  deliveryAttempt: { deleteMany: vi.fn() },
  user: { delete: vi.fn() },
  auditLog: { create: vi.fn() },
};

vi.mock("@/lib/db/client", () => ({
  prisma: {
    user: { findUnique: vi.fn() },
    instagramAccount: { findMany: vi.fn().mockResolvedValue([]) },
    zernioConnection: { findMany: vi.fn().mockResolvedValue([]) },
    session: { deleteMany: vi.fn() },
    $transaction: vi.fn(async (run: (client: typeof tx) => Promise<void>) => run(tx)),
  },
}));

vi.mock("@/lib/admin/zernio-cleanup", () => ({
  cleanupExclusiveZernio: vi.fn(async (input: { accountIds: string[] }) => ({
    simulated: false,
    disconnectedAccountIds: input.accountIds,
    disconnectedProfileIds: [],
    failed: [],
  })),
}));

import { prisma } from "@/lib/db/client";
import { cleanupExclusiveZernio } from "@/lib/admin/zernio-cleanup";
import { removePlatformUser } from "@/lib/admin/delete-platform-user";

describe("removePlatformUser", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    tx.dmLog.findMany.mockResolvedValue([]);
  });

  it("refuses to delete the acting admin", async () => {
    await expect(
      removePlatformUser({ actorUserId: "admin", targetUserId: "admin", confirmEmail: "a@b.c", force: false })
    ).resolves.toMatchObject({ ok: false, status: 400 });
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it("deletes the sole workspace and disconnects only its Zernio account", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      id: "guest",
      email: "neu@example.com",
      workspaceMembers: [
        {
          workspaceId: "ws-solo",
          role: "OWNER",
          workspace: {
            id: "ws-solo",
            name: "ki",
            ownerId: "guest",
            simulationMode: true,
            members: [{ userId: "guest", role: "OWNER", createdAt: new Date("2026-03-01") }],
            instagramAccounts: [{ zernioAccountId: "za-solo", username: "neu" }],
            zernioConnection: { profileId: "profile-solo" },
          },
        },
      ],
    } as never);
    const result = await removePlatformUser({
      actorUserId: "admin",
      targetUserId: "guest",
      confirmEmail: "neu@example.com",
      force: false,
    });
    expect(result.ok).toBe(true);
    expect(cleanupExclusiveZernio).toHaveBeenCalledWith({
      accountIds: ["za-solo"],
      profileIds: ["profile-solo"],
    });
    expect(tx.workspace.deleteMany).toHaveBeenCalledWith({ where: { id: { in: ["ws-solo"] } } });
    expect(tx.user.delete).toHaveBeenCalledWith({ where: { id: "guest" } });
    expect(tx.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ action: "admin.user.delete" }) })
    );
  });

  it("stops before the database delete when Zernio refuses", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      id: "guest",
      email: "neu@example.com",
      workspaceMembers: [
        {
          workspaceId: "ws-solo",
          role: "OWNER",
          workspace: {
            id: "ws-solo",
            name: "ki",
            ownerId: "guest",
            simulationMode: true,
            members: [{ userId: "guest", role: "OWNER", createdAt: new Date("2026-03-01") }],
            instagramAccounts: [{ zernioAccountId: "za-solo", username: "neu" }],
            zernioConnection: null,
          },
        },
      ],
    } as never);
    vi.mocked(cleanupExclusiveZernio).mockResolvedValueOnce({
      simulated: false,
      disconnectedAccountIds: [],
      disconnectedProfileIds: [],
      failed: [{ id: "za-solo", kind: "account", detail: "Zernio request failed (HTTP 500)" }],
    });
    const result = await removePlatformUser({
      actorUserId: "admin",
      targetUserId: "guest",
      confirmEmail: "neu@example.com",
      force: false,
    });
    expect(result).toMatchObject({ ok: false, status: 409 });
    expect(tx.user.delete).not.toHaveBeenCalled();
  });
});

vi.mock("@/lib/admin/access", () => ({
  requirePlatformAdmin: vi.fn(),
}));

import { requirePlatformAdmin } from "@/lib/admin/access";
import { DELETE } from "@/app/api/admin/users/[id]/route";

describe("admin user route", () => {
  it("returns 403 for someone who is not a platform admin", async () => {
    vi.mocked(requirePlatformAdmin).mockResolvedValue({ ok: false, status: 403 });
    const response = await DELETE(
      new Request("http://localhost/api/admin/users/guest", {
        method: "DELETE",
        body: JSON.stringify({ confirmEmail: "neu@example.com" }),
      }),
      { params: Promise.resolve({ id: "guest" }) }
    );
    expect(response.status).toBe(403);
  });
});
