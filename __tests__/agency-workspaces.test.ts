import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    instagramAccount: {
      count: vi.fn(),
      findUnique: vi.fn(),
      findFirst: vi.fn(),
    },
  },
}));

vi.mock("@/lib/db/client", () => ({
  prisma: mockPrisma,
}));

import {
  canConnectInstagramAccount,
  getWorkspaceInstagramAccount,
  isLinkedZernioAccount,
  linkedAccountWhere,
} from "../lib/instagram-accounts";
import {
  buildInvitationUrl,
  normalizeInvitationEmail,
} from "../lib/workspace-invitations";

beforeEach(() => {
  vi.clearAllMocks();
    expect(isLinkedZernioAccount({
      provider: "ZERNIO",
      zernioAccountId: "6a2b1930",
      explicitlyLinked: false,
    })).toBe(false);
    expect(isLinkedZernioAccount({
      provider: "ZERNIO",
      zernioAccountId: "6b18319e",
      explicitlyLinked: true,
    })).toBe(true);
  });

describe("agency workspace helpers", () => {
  it("allows reconnecting an account already owned by the workspace", async () => {
    mockPrisma.instagramAccount.findUnique.mockResolvedValue({
      workspaceId: "workspace_123",
    });

    await expect(
      canConnectInstagramAccount({
        workspaceId: "workspace_123",
        instagramId: "ig_123",
      })
    ).resolves.toMatchObject({ allowed: true, reason: null });
  });

  it("blocks accounts already connected to another workspace", async () => {
    mockPrisma.instagramAccount.findUnique.mockResolvedValue({
      workspaceId: "workspace_other",
    });

    await expect(
      canConnectInstagramAccount({
        workspaceId: "workspace_123",
        instagramId: "ig_123",
      })
    ).resolves.toMatchObject({
      allowed: false,
      reason: "already_connected",
    });
  });

  it("allows connecting additional accounts with no plan limit", async () => {
    mockPrisma.instagramAccount.findUnique.mockResolvedValue(null);

    await expect(
      canConnectInstagramAccount({
        workspaceId: "workspace_123",
        instagramId: "ig_123",
      })
    ).resolves.toMatchObject({ allowed: true, reason: null });
  });

  it("selects a requested workspace account or falls back to the latest account", async () => {
    mockPrisma.instagramAccount.findFirst.mockResolvedValue({ id: "account_1" });

    await getWorkspaceInstagramAccount("workspace_123", "account_1");
    expect(mockPrisma.instagramAccount.findFirst).toHaveBeenCalledWith({
      where: { id: "account_1", workspaceId: "workspace_123" },
    });

    await getWorkspaceInstagramAccount("workspace_123", "all");
    expect(mockPrisma.instagramAccount.findFirst).toHaveBeenLastCalledWith({
      where: { workspaceId: "workspace_123" },
      orderBy: { connectedAt: "desc" },
    });
  });

  it("offers only Zernio accounts linked to the workspace", async () => {
    process.env.INSTAGRAM_PROVIDER = "zernio";
    mockPrisma.instagramAccount.findFirst.mockResolvedValue({ id: "linked" });
    expect(linkedAccountWhere("workspace_123")).toEqual({
      workspaceId: "workspace_123",
      provider: "ZERNIO",
      zernioAccountId: { not: null },
      explicitlyLinked: true,
    });
    await getWorkspaceInstagramAccount("workspace_123");
    expect(mockPrisma.instagramAccount.findFirst).toHaveBeenCalledWith({
      where: {
        workspaceId: "workspace_123",
        provider: "ZERNIO",
        zernioAccountId: { not: null },
        explicitlyLinked: true,
      },
      orderBy: { connectedAt: "desc" },
    });
    expect(isLinkedZernioAccount({
      provider: "ZERNIO",
      zernioAccountId: "6a2b1930",
      explicitlyLinked: false,
    })).toBe(false);
    expect(isLinkedZernioAccount({
      provider: "ZERNIO",
      zernioAccountId: "6b18319e",
      explicitlyLinked: true,
    })).toBe(true);
  });

  it("normalizes invitation emails and builds invite URLs", () => {
    expect(normalizeInvitationEmail(" Team@Agency.COM ")).toBe(
      "team@agency.com"
    );
    expect(buildInvitationUrl("token_123", "https://manychat-alternative.com/")).toBe(
      "https://manychat-alternative.com/invite/token_123"
    );
  });
});



it("does not silently replace a Zernio connection through direct Meta OAuth", async () => {
  mockPrisma.instagramAccount.findUnique.mockResolvedValue({ workspaceId: "workspace_123", provider: "ZERNIO" });
  await expect(canConnectInstagramAccount({ workspaceId: "workspace_123", instagramId: "ig_123" })).resolves.toMatchObject({ allowed: false });
});
