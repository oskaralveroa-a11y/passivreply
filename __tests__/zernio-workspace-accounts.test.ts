import { beforeEach, describe, expect, it, vi } from "vitest";

const { findMany, context } = vi.hoisted(() => ({
  findMany: vi.fn(),
  context: { workspaceId: "ws-new", role: "OWNER" },
}));

vi.mock("@/lib/db/client", () => ({
  prisma: { instagramAccount: { findMany, findUnique: vi.fn(), update: vi.fn(), create: vi.fn(), updateMany: vi.fn() } },
}));
vi.mock("@/lib/workspace-access", () => ({
  getCurrentWorkspaceContext: async () => context,
  canManageWorkspace: (role: string) => role === "OWNER" || role === "ADMIN",
}));
vi.mock("@/lib/zernio/platform-accounts", () => ({
  listZernioInstagramAccounts: vi.fn(),
  linkedAccountWrite: vi.fn(),
  unlinkAccountPatch: vi.fn(),
}));

import { listZernioInstagramAccounts } from "@/lib/zernio/platform-accounts";
import { GET } from "@/app/api/zernio/platform/route";

describe("Zernio settings list", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.INSTAGRAM_PROVIDER = "zernio";
    findMany.mockResolvedValue([
      {
        zernioAccountId: "own",
        username: "neu",
        name: null,
        profilePictureUrl: null,
      },
    ]);
  });

  it("returns only accounts already linked to this workspace", async () => {
    const response = await GET();
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.data.accounts).toEqual([
      {
        id: "own",
        username: "neu",
        name: null,
        profilePictureUrl: null,
        linked: true,
      },
    ]);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ workspaceId: "ws-new", explicitlyLinked: true }),
      })
    );
    expect(listZernioInstagramAccounts).not.toHaveBeenCalled();
  });
});
