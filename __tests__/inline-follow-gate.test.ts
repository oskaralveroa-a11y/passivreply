import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db/client", () => ({
  prisma: {
    automation: { findMany: vi.fn(), findFirst: vi.fn(), update: vi.fn() },
    dmLog: {
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      count: vi.fn(),
      findUnique: vi.fn(),
      findFirst: vi.fn(),
    },
    publicReplyClaim: { create: vi.fn() },
    postbackDelivery: { create: vi.fn(), delete: vi.fn() },
    killSwitch: { findUnique: vi.fn() },
    contact: { findUnique: vi.fn(), upsert: vi.fn() },
  },
}));
vi.mock("@/lib/instagram/provider", () => ({
  createInstagramContext: vi.fn(async () => ({
    provider: "ZERNIO",
    apiKey: "k",
    accountId: "za",
    instagramId: "ig",
  })),
  sendPrivateReply: vi.fn(),
  sendDirectMessage: vi.fn(),
  sendCommentReply: vi.fn(),
  sendPrivateReplyWithButton: vi.fn(),
  sendDirectMessageWithButton: vi.fn(),
  getUserFollowStatus: vi.fn(),
}));

import { prisma } from "@/lib/db/client";
import {
  getUserFollowStatus,
  sendCommentReply,
  sendDirectMessage,
  sendDirectMessageWithButton,
  sendPrivateReply,
  sendPrivateReplyWithButton,
} from "@/lib/instagram/provider";
import { describePlannedReply, FOLLOW_BUTTON_FALLBACK } from "@/lib/zernio/follow-gate";
import {
  deliverCommentInline,
  deliverFollowCheckInline,
  deliverMessageInline,
  simulateComment,
} from "@/lib/zernio/inline-deliver";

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
  dmMessage: "Hier ist der Link fuer {name}",
  dmTriggerEnabled: true,
  publicReplyEnabled: true,
  publicReplyMessage: "Schau in deine DMs",
  publicReplyMessages: [],
  isActive: true,
  testMode: false,
  cooldownMinutes: 0,
  requireFollow: true,
  followPromptMessage: "",
  followPromptButtonLabel: "",
  workspace: { simulationMode: false },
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

const comment = {
  instagramId: "ig",
  commentId: "c1",
  commentText: "START",
  commenterId: "person",
  commenterName: "Ada",
  mediaId: "post",
};

function campaign(overrides: Record<string, unknown> = {}) {
  return { ...automation, ...overrides, instagramAccount: automation.instagramAccount };
}

describe("inline follow gate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.INSTAGRAM_PROVIDER = "zernio";
    process.env.ZERNIO_DRY_RUN = "false";
    delete process.env.PROCESSING_MODE;
    vi.mocked(prisma.dmLog.count).mockResolvedValue(0);
    vi.mocked(prisma.dmLog.create).mockResolvedValue({ id: "log" } as never);
    vi.mocked(prisma.dmLog.update).mockResolvedValue({} as never);
    vi.mocked(prisma.dmLog.updateMany).mockResolvedValue({ count: 1 } as never);
    vi.mocked(prisma.dmLog.findUnique).mockResolvedValue(null);
    vi.mocked(prisma.dmLog.findFirst).mockResolvedValue({ commenterName: "Ada" } as never);
    vi.mocked(prisma.publicReplyClaim.create).mockResolvedValue({} as never);
    vi.mocked(prisma.automation.update).mockResolvedValue({} as never);
    vi.mocked(prisma.automation.findMany).mockResolvedValue([campaign()] as never);
    vi.mocked(prisma.automation.findFirst).mockResolvedValue(campaign() as never);
    vi.mocked(prisma.postbackDelivery.create).mockResolvedValue({ id: "op" } as never);
    vi.mocked(prisma.killSwitch.findUnique).mockResolvedValue(null);
    vi.mocked(prisma.contact.findUnique).mockResolvedValue(null);
    vi.mocked(getUserFollowStatus).mockResolvedValue(true);
  });

  it("delivers the DM when the commenter already follows", async () => {
    await deliverCommentInline(comment);
    expect(getUserFollowStatus).toHaveBeenCalledWith(
      expect.objectContaining({ recipientId: "person" })
    );
    expect(sendPrivateReply).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Hier ist der Link fuer Ada", commentId: "c1" })
    );
    expect(sendPrivateReplyWithButton).not.toHaveBeenCalled();
    expect(sendCommentReply).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Schau in deine DMs" })
    );
  });

  it("delivers the DM when Zernio cannot tell whether they follow", async () => {
    vi.mocked(getUserFollowStatus).mockResolvedValue(null);
    await deliverCommentInline(comment);
    expect(sendPrivateReply).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Hier ist der Link fuer Ada" })
    );
    expect(sendPrivateReplyWithButton).not.toHaveBeenCalled();
  });

  it("sends the Swiss follow prompt with a button when they do not follow", async () => {
    vi.mocked(getUserFollowStatus).mockResolvedValue(false);
    await deliverCommentInline(comment);
    expect(sendPrivateReplyWithButton).toHaveBeenCalledWith(
      expect.objectContaining({
        commentId: "c1",
        text: "Hey Ada, folge kurz dem Konto und tippe dann auf die Schaltfläche. Danach kommt der Link.",
        buttonTitle: FOLLOW_BUTTON_FALLBACK,
        payload: "followcheck:camp",
        postId: "post",
      })
    );
    expect(sendPrivateReply).not.toHaveBeenCalled();
    expect(sendDirectMessage).not.toHaveBeenCalled();
    expect(sendCommentReply).toHaveBeenCalled();
    expect(FOLLOW_BUTTON_FALLBACK).toBe("Ich folge");
  });

  it("uses the campaign prompt and replaces {name}", async () => {
    vi.mocked(getUserFollowStatus).mockResolvedValue(false);
    vi.mocked(prisma.automation.findMany).mockResolvedValue([
      campaign({
        followPromptMessage: "Hey {name}, bitte folgen.",
        followPromptButtonLabel: "Bin dabei",
      }),
    ] as never);
    await deliverCommentInline(comment);
    expect(sendPrivateReplyWithButton).toHaveBeenCalledWith(
      expect.objectContaining({
        text: "Hey Ada, bitte folgen.",
        buttonTitle: "Bin dabei",
      })
    );
  });

  it("leaves a normal campaign and its public reply unchanged", async () => {
    vi.mocked(getUserFollowStatus).mockResolvedValue(false);
    vi.mocked(prisma.automation.findMany).mockResolvedValue([
      campaign({ requireFollow: false }),
    ] as never);
    await deliverCommentInline(comment);
    expect(getUserFollowStatus).not.toHaveBeenCalled();
    expect(sendPrivateReply).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Hier ist der Link fuer Ada" })
    );
    expect(sendPrivateReplyWithButton).not.toHaveBeenCalled();
    expect(sendCommentReply).toHaveBeenCalled();
  });

  it("blocks the follow prompt for test mode, simulation, dry-run, opt-out and the kill switch", async () => {
    vi.mocked(getUserFollowStatus).mockResolvedValue(false);

    vi.mocked(prisma.automation.findMany).mockResolvedValue([
      campaign({ testMode: true }),
    ] as never);
    await deliverCommentInline({ ...comment, commentId: "test" });
    expect(prisma.dmLog.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: "SKIPPED_TEST" }) })
    );

    vi.mocked(prisma.automation.findMany).mockResolvedValue([
      campaign({ workspace: { simulationMode: true } }),
    ] as never);
    await deliverCommentInline({ ...comment, commentId: "sim" });
    expect(prisma.dmLog.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: "SIMULATED",
          errorMessage: expect.stringContaining("Zuerst folgen, dann die Nachricht"),
        }),
      })
    );

    process.env.ZERNIO_DRY_RUN = "true";
    vi.mocked(prisma.automation.findMany).mockResolvedValue([campaign()] as never);
    await deliverCommentInline({ ...comment, commentId: "dry" });
    process.env.ZERNIO_DRY_RUN = "false";

    vi.mocked(prisma.automation.findMany).mockResolvedValue([campaign()] as never);
    await deliverCommentInline({ ...comment, commentId: "opt", commentText: "START STOP" });
    expect(prisma.dmLog.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: "SKIPPED_OPTOUT" }) })
    );

    vi.mocked(prisma.killSwitch.findUnique).mockResolvedValue({ sendingDisabled: true } as never);
    await deliverCommentInline({ ...comment, commentId: "kill" });
    expect(prisma.dmLog.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: "SKIPPED_KILLSWITCH" }) })
    );

    expect(getUserFollowStatus).not.toHaveBeenCalled();
    expect(sendPrivateReply).not.toHaveBeenCalled();
    expect(sendPrivateReplyWithButton).not.toHaveBeenCalled();
    expect(sendCommentReply).not.toHaveBeenCalled();
  });

  it("prompts on a keyword DM when the sender does not follow", async () => {
    vi.mocked(getUserFollowStatus).mockResolvedValue(false);
    await deliverMessageInline({
      instagramId: "ig",
      messageId: "m1",
      messageText: "START",
      senderId: "person",
    });
    expect(sendDirectMessageWithButton).toHaveBeenCalledWith(
      expect.objectContaining({ payload: "followcheck:camp", userId: "person" })
    );
    expect(sendDirectMessage).not.toHaveBeenCalled();
  });

  it("delivers the gift once when a follow tap now follows", async () => {
    vi.mocked(prisma.dmLog.findUnique)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ status: "SENT", dmDeliveryUnconfirmed: false } as never);
    await deliverFollowCheckInline({
      instagramId: "ig",
      userId: "person",
      payload: "followcheck:camp",
      mid: "tap-1",
    });
    await deliverFollowCheckInline({
      instagramId: "ig",
      userId: "person",
      payload: "followcheck:camp",
      mid: "tap-2",
    });
    expect(sendDirectMessage).toHaveBeenCalledTimes(1);
    expect(sendDirectMessage).toHaveBeenCalledWith(
      expect.objectContaining({ userId: "person", message: "Hier ist der Link fuer Ada" })
    );
    expect(sendDirectMessageWithButton).not.toHaveBeenCalled();
    expect(prisma.dmLog.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { automationId_commentId: { automationId: "camp", commentId: "reveal:person" } },
        data: expect.objectContaining({ status: "SENT" }),
      })
    );
  });

  it("delivers the gift when the tap follow check is unknown", async () => {
    vi.mocked(getUserFollowStatus).mockResolvedValue(null);
    await deliverFollowCheckInline({
      instagramId: "ig",
      userId: "person",
      payload: "followcheck:camp:open",
      mid: "tap-open",
    });
    expect(sendDirectMessage).toHaveBeenCalledTimes(1);
    expect(sendDirectMessageWithButton).not.toHaveBeenCalled();
  });

  it("sends the follow prompt again when the tap still does not follow", async () => {
    vi.mocked(getUserFollowStatus).mockResolvedValue(false);
    await deliverFollowCheckInline({
      instagramId: "ig",
      userId: "person",
      payload: "followcheck:camp",
      mid: "tap-a",
    });
    await deliverFollowCheckInline({
      instagramId: "ig",
      userId: "person",
      payload: "followcheck:camp",
      mid: "tap-b",
    });
    expect(sendDirectMessageWithButton).toHaveBeenCalledTimes(2);
    expect(sendDirectMessageWithButton).toHaveBeenCalledWith(
      expect.objectContaining({
        text: "Hey Ada, folge kurz dem Konto und tippe dann auf die Schaltfläche. Danach kommt der Link.",
        buttonTitle: "Ich folge",
        payload: "followcheck:camp",
      })
    );
    expect(sendDirectMessage).not.toHaveBeenCalled();
  });

  it("does not send the prompt twice for the same tap", async () => {
    vi.mocked(getUserFollowStatus).mockResolvedValue(false);
    vi.mocked(prisma.postbackDelivery.create)
      .mockResolvedValueOnce({ id: "op" } as never)
      .mockRejectedValueOnce({ code: "P2002" });
    const tap = {
      instagramId: "ig",
      userId: "person",
      payload: "followcheck:camp",
      mid: "same-tap",
    };
    await deliverFollowCheckInline(tap);
    await deliverFollowCheckInline(tap);
    expect(sendDirectMessageWithButton).toHaveBeenCalledTimes(1);
  });

  it("blocks a button tap for test mode, simulation, dry-run, opt-out and the kill switch", async () => {
    vi.mocked(getUserFollowStatus).mockResolvedValue(true);

    vi.mocked(prisma.automation.findFirst).mockResolvedValue(campaign({ testMode: true }) as never);
    await deliverFollowCheckInline({
      instagramId: "ig",
      userId: "person",
      payload: "followcheck:camp",
      mid: "t1",
    });
    expect(prisma.dmLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "SKIPPED_TEST", commentId: "reveal:person" }),
      })
    );

    vi.mocked(prisma.automation.findFirst).mockResolvedValue(
      campaign({ workspace: { simulationMode: true } }) as never
    );
    await deliverFollowCheckInline({
      instagramId: "ig",
      userId: "person",
      payload: "followcheck:camp",
      mid: "t2",
    });
    expect(prisma.dmLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: "SIMULATED",
          errorMessage: expect.stringContaining("Zuerst folgen"),
        }),
      })
    );

    process.env.ZERNIO_DRY_RUN = "true";
    vi.mocked(prisma.automation.findFirst).mockResolvedValue(campaign() as never);
    await deliverFollowCheckInline({
      instagramId: "ig",
      userId: "person",
      payload: "followcheck:camp",
      mid: "t3",
    });
    process.env.ZERNIO_DRY_RUN = "false";

    vi.mocked(prisma.contact.findUnique).mockResolvedValue({
      optedOutAt: new Date(),
      blockedAt: null,
    } as never);
    vi.mocked(prisma.automation.findFirst).mockResolvedValue(campaign() as never);
    await deliverFollowCheckInline({
      instagramId: "ig",
      userId: "person",
      payload: "followcheck:camp",
      mid: "t4",
    });
    expect(prisma.dmLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "SKIPPED_OPTOUT" }),
      })
    );

    vi.mocked(prisma.contact.findUnique).mockResolvedValue(null);
    vi.mocked(prisma.killSwitch.findUnique).mockResolvedValue({ sendingDisabled: true } as never);
    await deliverFollowCheckInline({
      instagramId: "ig",
      userId: "person",
      payload: "followcheck:camp",
      mid: "t5",
    });
    expect(prisma.dmLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "SKIPPED_KILLSWITCH" }),
      })
    );

    expect(getUserFollowStatus).not.toHaveBeenCalled();
    expect(sendDirectMessage).not.toHaveBeenCalled();
    expect(sendDirectMessageWithButton).not.toHaveBeenCalled();
  });

  it("previews the follow prompt and the later DM without calling Zernio", async () => {
    const planned = await simulateComment({
      workspaceId: "ws",
      text: "START bitte",
      username: "Ada",
    });
    expect(planned?.requireFollow).toBe(true);
    expect(planned?.followPromptButton).toBe("Ich folge");
    expect(planned?.followPrompt).toContain("Ada");
    expect(planned?.dmText).toBe("Hier ist der Link fuer Ada");
    expect(describePlannedReply(planned!)).toContain("Zuerst folgen, dann die Nachricht");
    expect(describePlannedReply(planned!)).not.toMatch(/ß/);
    expect(getUserFollowStatus).not.toHaveBeenCalled();
    expect(
      describePlannedReply({
        automationName: "START",
        dmText: "Hier ist der Link",
        publicReply: "Schau in deine DMs",
        requireFollow: false,
        followPrompt: null,
        followPromptButton: null,
      })
    ).toBe(
      "Kampagne «START». Direktnachricht: Hier ist der Link Öffentliche Antwort: Schau in deine DMs"
    );
  });
});
