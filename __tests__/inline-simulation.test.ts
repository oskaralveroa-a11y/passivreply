import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db/client", () => ({
  prisma: {
    automation: { findMany: vi.fn(), update: vi.fn() },
    dmLog: { create: vi.fn(), update: vi.fn(), count: vi.fn() },
    publicReplyClaim: { create: vi.fn() },
  },
}));
vi.mock("@/lib/instagram/provider", () => ({
  createInstagramContext: vi.fn(async () => ({ provider: "ZERNIO", apiKey: "k", accountId: "za", instagramId: "ig" })),
  sendPrivateReply: vi.fn(),
  sendDirectMessage: vi.fn(),
  sendCommentReply: vi.fn(),
}));

import { prisma } from "@/lib/db/client";
import { sendCommentReply, sendPrivateReply } from "@/lib/instagram/provider";
import { processingMode, sendsBlocked, zernioDryRunEnv } from "@/lib/processing-mode";
import { deliverCommentInline, simulateComment } from "@/lib/zernio/inline-deliver";

const automation = {
  id: "camp",
  name: "START",
  workspaceId: "ws",
  instagramAccountId: "acc",
  postId: null,
  matchAnyPost: true,
  keywords: ["START"],
  matchAnyWord: false,
  matchMode: "WHOLE_WORD",
  wholeWordMatch: true,
  dmMessage: "Hier ist der Link",
  dmTriggerEnabled: false,
  publicReplyEnabled: true,
  publicReplyMessage: "Schau in deine DMs",
  publicReplyMessages: [],
  isActive: true,
  testMode: false,
  cooldownMinutes: 0,
  workspace: { simulationMode: true },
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

describe("inline Zernio processing", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.INSTAGRAM_PROVIDER;
    delete process.env.PROCESSING_MODE;
    delete process.env.ZERNIO_DRY_RUN;
    vi.mocked(prisma.dmLog.count).mockResolvedValue(0);
    vi.mocked(prisma.dmLog.create).mockResolvedValue({ id: "log" } as never);
    vi.mocked(prisma.dmLog.update).mockResolvedValue({} as never);
    vi.mocked(prisma.publicReplyClaim.create).mockResolvedValue({} as never);
    vi.mocked(prisma.automation.update).mockResolvedValue({} as never);
    vi.mocked(prisma.automation.findMany).mockResolvedValue([automation] as never);
  });

  it("defaults Zernio to inline and dry-run", () => {
    expect(processingMode()).toBe("queue");
    process.env.INSTAGRAM_PROVIDER = "zernio";
    expect(processingMode()).toBe("inline");
    expect(zernioDryRunEnv()).toBe(true);
    process.env.ZERNIO_DRY_RUN = "false";
    expect(zernioDryRunEnv()).toBe(false);
    expect(sendsBlocked(true)).toBe(true);
    expect(sendsBlocked(false)).toBe(false);
  });

  it("logs the DM it would send and does not call Zernio", async () => {
    process.env.INSTAGRAM_PROVIDER = "zernio";
    await deliverCommentInline({
      instagramId: "ig",
      commentId: "c1",
      commentText: "START",
      commenterId: "person",
      mediaId: "post",
    });
    expect(sendPrivateReply).not.toHaveBeenCalled();
    expect(prisma.dmLog.update).toHaveBeenCalledWith({
      where: { id: "log" },
      data: {
        status: "SIMULATED",
        errorMessage: "Hier ist der Link\nÖffentliche Antwort danach: Schau in deine DMs",
        publicReplyText: "Schau in deine DMs",
      },
    });
  });

  it("does not send again when the comment was already claimed", async () => {
    process.env.INSTAGRAM_PROVIDER = "zernio";
    process.env.ZERNIO_DRY_RUN = "false";
    vi.mocked(prisma.automation.findMany).mockResolvedValue([{ ...automation, workspace: { simulationMode: false } }] as never);
    vi.mocked(prisma.dmLog.create).mockRejectedValue({ code: "P2002" });
    await deliverCommentInline({
      instagramId: "ig",
      commentId: "c1",
      commentText: "START",
      commenterId: "person",
      mediaId: "post",
    });
    expect(sendPrivateReply).not.toHaveBeenCalled();
  });

  it("does not send when the workspace is simulating, even if dry-run is off", async () => {
    process.env.INSTAGRAM_PROVIDER = "zernio";
    process.env.ZERNIO_DRY_RUN = "false";
    await deliverCommentInline({
      instagramId: "ig",
      commentId: "c1",
      commentText: "START",
      commenterId: "person",
      mediaId: "post",
    });
    expect(sendPrivateReply).not.toHaveBeenCalled();
    expect(sendCommentReply).not.toHaveBeenCalled();
    expect(prisma.dmLog.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: "SIMULATED" }) })
    );
  });

  it("does not send when dry-run is on, even if simulation is off", async () => {
    process.env.INSTAGRAM_PROVIDER = "zernio";
    process.env.ZERNIO_DRY_RUN = "true";
    vi.mocked(prisma.automation.findMany).mockResolvedValue([
      { ...automation, workspace: { simulationMode: false } },
    ] as never);
    await deliverCommentInline({
      instagramId: "ig",
      commentId: "c1",
      commentText: "START",
      commenterId: "person",
      mediaId: "post",
    });
    expect(sendPrivateReply).not.toHaveBeenCalled();
    expect(sendCommentReply).not.toHaveBeenCalled();
  });

  it("does not post a public reply when the commenter opted out", async () => {
    process.env.INSTAGRAM_PROVIDER = "zernio";
    process.env.ZERNIO_DRY_RUN = "false";
    vi.mocked(prisma.automation.findMany).mockResolvedValue([
      { ...automation, workspace: { simulationMode: false } },
    ] as never);
    await deliverCommentInline({
      instagramId: "ig",
      commentId: "c-opt",
      commentText: "START STOP",
      commenterId: "person",
      mediaId: "post",
    });
    expect(sendPrivateReply).not.toHaveBeenCalled();
    expect(sendCommentReply).not.toHaveBeenCalled();
    expect(prisma.dmLog.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: "SKIPPED_OPTOUT" }) })
    );
  });

  it("keeps the DM sent when the public reply fails", async () => {
    process.env.INSTAGRAM_PROVIDER = "zernio";
    process.env.ZERNIO_DRY_RUN = "false";
    vi.mocked(prisma.automation.findMany).mockResolvedValue([
      { ...automation, workspace: { simulationMode: false } },
    ] as never);
    vi.mocked(sendCommentReply).mockRejectedValueOnce(new Error("reply failed"));
    await deliverCommentInline({
      instagramId: "ig",
      commentId: "c-fail",
      commentText: "START",
      commenterId: "person",
      mediaId: "post",
    });
    expect(sendPrivateReply).toHaveBeenCalled();
    expect(prisma.dmLog.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: "SENT" }) })
    );
    expect(prisma.dmLog.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ publicReplyError: "reply failed" }),
      })
    );
    expect(prisma.dmLog.update).not.toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: "FAILED" }) })
    );
  });

  it("sends the private reply and then the public reply when simulation is off", async () => {
    process.env.INSTAGRAM_PROVIDER = "zernio";
    process.env.ZERNIO_DRY_RUN = "false";
    vi.mocked(prisma.automation.findMany).mockResolvedValue([{ ...automation, workspace: { simulationMode: false } }] as never);
    await deliverCommentInline({
      instagramId: "ig",
      commentId: "c1",
      commentText: "START",
      commenterId: "person",
      mediaId: "post",
    });
    expect(sendPrivateReply).toHaveBeenCalledWith(expect.objectContaining({ message: "Hier ist der Link", commentId: "c1" }));
    expect(sendCommentReply).toHaveBeenCalledWith(expect.objectContaining({ message: "Schau in deine DMs" }));
  });

  it("ignores an account that was not linked", async () => {
    process.env.INSTAGRAM_PROVIDER = "zernio";
    vi.mocked(prisma.automation.findMany).mockResolvedValue([
      { ...automation, instagramAccount: { ...automation.instagramAccount, provider: "META", zernioAccountId: null } },
    ] as never);
    await deliverCommentInline({
      instagramId: "ig",
      commentId: "c1",
      commentText: "START",
      commenterId: "person",
      mediaId: "post",
    });
    expect(prisma.dmLog.create).not.toHaveBeenCalled();
    expect(sendPrivateReply).not.toHaveBeenCalled();
  });

  it("records a sandbox comment without a webhook", async () => {
    const planned = await simulateComment({ workspaceId: "ws", text: "START bitte", username: "ada" });
    expect(planned?.automationName).toBe("START");
    expect(planned?.dmText).toBe("Hier ist der Link");
    expect(prisma.dmLog.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ status: "SIMULATED", commenterName: "ada" }),
    }));
  });
});
