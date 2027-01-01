import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db/client", () => ({
  prisma: {
    dmLog: { findFirst: vi.fn(), updateMany: vi.fn(), update: vi.fn(), findUnique: vi.fn(), count: vi.fn() },
    automation: { update: vi.fn() },
    publicReplyClaim: { create: vi.fn() },
    killSwitch: { findUnique: vi.fn() },
    contact: { findUnique: vi.fn(), upsert: vi.fn() },
  },
}));
vi.mock("@/lib/instagram/provider", () => ({
  createInstagramContext: vi.fn(async () => ({ provider: "ZERNIO", apiKey: "k", accountId: "za", instagramId: "ig" })),
  sendPrivateReply: vi.fn(),
  sendDirectMessage: vi.fn(),
  sendCommentReply: vi.fn(),
  getUserFollowStatus: vi.fn(),
}));

import { prisma } from "@/lib/db/client";
import { sendPrivateReply } from "@/lib/instagram/provider";
import { retryFailedInline } from "@/lib/zernio/inline-deliver";

const automation = {
  id: "camp",
  name: "PLAN",
  workspaceId: "ws",
  instagramAccountId: "acc",
  postId: "post",
  matchAnyPost: false,
  keywords: ["PLAN"],
  matchAnyWord: false,
  matchMode: "EXACT",
  wholeWordMatch: true,
  dmMessage: "Hier ist der Link",
  dmTriggerEnabled: false,
  publicReplyEnabled: false,
  publicReplyMessage: null,
  publicReplyMessages: [],
  isActive: true,
  testMode: false,
  cooldownMinutes: 0,
  requireFollow: false,
  workspace: { simulationMode: true },
  trackedLinks: [],
  instagramAccount: {
    id: "acc",
    instagramId: "ig",
    workspaceId: "ws",
    provider: "ZERNIO",
    metaLogin: "INSTAGRAM",
    zernioAccountId: "za",
    explicitlyLinked: true,
    accessToken: "",
  },
};

describe("retry failed DM", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.INSTAGRAM_PROVIDER = "zernio";
    process.env.ZERNIO_DRY_RUN = "false";
    vi.mocked(prisma.killSwitch.findUnique).mockResolvedValue(null);
    vi.mocked(prisma.contact.findUnique).mockResolvedValue(null);
    vi.mocked(prisma.dmLog.update).mockResolvedValue({} as never);
    vi.mocked(prisma.dmLog.count).mockResolvedValue(0);
    vi.mocked(prisma.dmLog.updateMany).mockResolvedValue({ count: 1 } as never);
    vi.mocked(prisma.dmLog.findUnique).mockResolvedValue({ status: "SIMULATED" } as never);
  });

  it("refuses a log that is not failed", async () => {
    vi.mocked(prisma.dmLog.findFirst).mockResolvedValue({
      id: "log",
      status: "SENT",
      automation,
    } as never);
    await expect(retryFailedInline({ logId: "log", workspaceId: "ws" })).resolves.toMatchObject({
      ok: false,
      status: 409,
    });
    expect(sendPrivateReply).not.toHaveBeenCalled();
  });

  it("reuses the failed row and respects simulation mode", async () => {
    vi.mocked(prisma.dmLog.findFirst).mockResolvedValue({
      id: "log",
      status: "FAILED",
      commentId: "c1",
      commentText: "PLAN",
      commenterId: "person",
      commenterName: "Ada",
      matchedKeyword: "PLAN",
      createdAt: new Date(),
      automation,
    } as never);

    await expect(retryFailedInline({ logId: "log", workspaceId: "ws" })).resolves.toEqual({
      ok: true,
      status: "SIMULATED",
    });
    expect(prisma.dmLog.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: "log", status: "FAILED" }),
      })
    );
    expect(sendPrivateReply).not.toHaveBeenCalled();
    expect(prisma.dmLog.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: "SIMULATED" }) })
    );
  });
});
