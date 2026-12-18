import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db/client", () => ({
  prisma: {
    webhookEvent: { create: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
    instagramAccount: { findMany: vi.fn() },
  },
}));
vi.mock("@/lib/queue/client", () => ({
  getDMQueue: vi.fn(),
  commentJobId: (accountId: string, commentId: string) => `comment_${accountId}_${commentId}`,
  MESSAGE_JOB_NAME: "process-message",
  POSTBACK_JOB_NAME: "process-postback",
}));
vi.mock("@/lib/zernio/inline-deliver", () => ({
  deliverCommentInline: vi.fn(),
  deliverMessageInline: vi.fn(),
  deliverFollowCheckInline: vi.fn(),
}));

import { prisma } from "@/lib/db/client";
import { getDMQueue, POSTBACK_JOB_NAME } from "@/lib/queue/client";
import { processInstagramWebhook } from "@/lib/queue/process-webhook";
import { deliverFollowCheckInline } from "@/lib/zernio/inline-deliver";

function postback(payload: string) {
  return {
    object: "instagram" as const,
    entry: [
      {
        id: "ig",
        time: 1_700_000_000,
        messaging: [
          {
            sender: { id: "person" },
            recipient: { id: "ig" },
            postback: { payload, mid: "mid-1" },
          },
        ],
      },
    ],
  };
}

describe("inline follow-gate webhook", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.INSTAGRAM_PROVIDER = "zernio";
    delete process.env.PROCESSING_MODE;
    vi.mocked(prisma.webhookEvent.create).mockResolvedValue({ id: "evt" } as never);
    vi.mocked(prisma.webhookEvent.update).mockResolvedValue({} as never);
    vi.mocked(prisma.instagramAccount.findMany).mockResolvedValue([
      { id: "acc", instagramId: "ig", workspaceId: "ws" },
    ] as never);
  });

  it("handles a followcheck tap inline instead of dropping it", async () => {
    await processInstagramWebhook({
      payload: postback("followcheck:camp"),
      provider: "ZERNIO",
    });
    expect(deliverFollowCheckInline).toHaveBeenCalledWith({
      instagramId: "ig",
      userId: "person",
      payload: "followcheck:camp",
      mid: "mid-1",
    });
    expect(getDMQueue).not.toHaveBeenCalled();
    expect(prisma.webhookEvent.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: "PROCESSED" }) })
    );
  });

  it("still queues a followcheck tap when a worker is configured", async () => {
    process.env.PROCESSING_MODE = "queue";
    const add = vi.fn();
    vi.mocked(getDMQueue).mockReturnValue({ add } as never);
    await processInstagramWebhook({
      payload: postback("followcheck:camp"),
      provider: "ZERNIO",
    });
    expect(deliverFollowCheckInline).not.toHaveBeenCalled();
    expect(add).toHaveBeenCalledWith(
      POSTBACK_JOB_NAME,
      expect.objectContaining({ payload: "followcheck:camp", userId: "person" }),
      expect.any(Object)
    );
  });
});
