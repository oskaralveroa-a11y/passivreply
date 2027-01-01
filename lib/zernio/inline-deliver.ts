import { createHash, randomUUID } from "node:crypto";
import { prisma } from "@/lib/db/client";
import { isConfirmedSendRejection, isDeliveryUnconfirmed } from "@/lib/instagram/delivery-errors";
import {
  createInstagramContext,
  getUserFollowStatus,
  sendCommentReply,
  sendDirectMessage,
  sendDirectMessageWithButton,
  sendPrivateReply,
  sendPrivateReplyWithButton,
} from "@/lib/instagram/provider";
import { resolveRecipientName } from "@/lib/instagram/recipient-name";
import { isLinkedZernioAccount } from "@/lib/instagram-accounts";
import { pickPublicReply, reservePublicReply } from "@/lib/campaigns/public-reply";
import { hourlyDmCap, sendsBlocked } from "@/lib/processing-mode";
import { loadSendBlock, resolveMatchMode, type SendBlockReason } from "@/lib/send-policy";
import { matchKeywords } from "@/lib/utils/keyword-matcher";
import { renderMessageWithTracking } from "@/lib/tracking/message";
import { TRACKED_LINK_ORDER } from "@/lib/tracking/link-order";
import { ensureTrackedLinksForAutomation } from "@/lib/tracking/ensure-links";
import { hashRecipientId } from "@/lib/tracking/server";
import { rememberContact } from "@/lib/contacts/sync";
import { reserveWorkspaceDMSend } from "@/lib/billing/usage";
import {
  followGatePreviewNote,
  followPromptCopy,
  parseFollowCheckPayload,
  revealCommentId,
  zernioFollowPromptRequired,
  type FollowCopy,
} from "@/lib/zernio/follow-gate";

type AutomationRow = {
  id: string;
  name: string;
  workspaceId: string;
  instagramAccountId: string;
  postId: string | null;
  matchAnyPost: boolean;
  keywords: string[];
  matchAnyWord: boolean;
  matchMode: string | null;
  wholeWordMatch: boolean;
  dmMessage: string;
  dmTriggerEnabled: boolean;
  publicReplyEnabled: boolean;
  publicReplyMessage: string | null;
  publicReplyMessages: string[];
  lastPublicReplyText?: string | null;
  isActive: boolean;
  testMode: boolean;
  cooldownMinutes: number;
  requireFollow?: boolean;
  followPromptMessage?: string | null;
  followPromptButtonLabel?: string | null;
  workspace: { simulationMode: boolean };
  trackedLinks?: { slug: string; destinationUrl: string }[];
  instagramAccount: {
    id: string;
    instagramId: string;
    workspaceId: string;
    provider: "META" | "ZERNIO";
    metaLogin: "INSTAGRAM" | "UNIFIED";
    zernioAccountId: string | null;
    accessToken: string;
  };
};

export type PlannedReply = {
  automationId: string;
  automationName: string;
  matchedKeyword: string | null;
  dmText: string;
  publicReply: string | null;
  requireFollow: boolean;
  followPrompt: string | null;
  followPromptButton: string | null;
};

export function matchCommentAutomation(
  automation: Pick<
    AutomationRow,
    "postId" | "matchAnyPost" | "keywords" | "matchAnyWord" | "matchMode" | "wholeWordMatch"
  >,
  input: { text: string; mediaId?: string | null; originalMediaId?: string | null }
): { matched: boolean; matchedKeyword: string | null } {
  if (input.mediaId) {
    const postOk =
      automation.matchAnyPost ||
      automation.postId === input.mediaId ||
      (input.originalMediaId != null && automation.postId === input.originalMediaId);
    if (!postOk) return { matched: false, matchedKeyword: null };
  }
  const mode = resolveMatchMode(automation);
  if (mode === "any") return { matched: true, matchedKeyword: null };
  return matchKeywords(input.text, automation.keywords, mode !== "contains", mode);
}

export function publicReplyText(
  automation: {
    publicReplyEnabled: boolean;
    publicReplyMessages: string[];
    publicReplyMessage: string | null;
    lastPublicReplyText?: string | null;
  },
  random: () => number = Math.random
): string | null {
  if (!automation.publicReplyEnabled) return null;
  const pool =
    automation.publicReplyMessages.length > 0
      ? automation.publicReplyMessages
      : automation.publicReplyMessage
        ? [automation.publicReplyMessage]
        : [];
  return pickPublicReply(pool, automation.lastPublicReplyText, random);
}

function isUnique(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && (error as { code?: string }).code === "P2002";
}

async function hourlyLimitReached(instagramAccountId: string): Promise<boolean> {
  const sent = await prisma.dmLog.count({
    where: {
      instagramAccountId,
      status: "SENT",
      createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) },
    },
  });
  return sent >= hourlyDmCap();
}

async function claimLog(input: {
  automation: AutomationRow;
  commentId: string;
  commenterId: string;
  commenterName?: string | null;
  commentText: string;
  matchedKeyword: string | null;
}) {
  try {
    return await prisma.dmLog.create({
      data: {
        workspaceId: input.automation.workspaceId,
        automationId: input.automation.id,
        instagramAccountId: input.automation.instagramAccountId,
        commenterId: input.commenterId,
        commenterName: input.commenterName,
        commentText: input.commentText,
        commentId: input.commentId,
        matchedKeyword: input.matchedKeyword,
        status: "PENDING",
      },
    });
  } catch (error) {
    if (isUnique(error)) return null;
    throw error;
  }
}

async function recordSimulation(
  logId: string,
  dmText: string,
  publicReply: string | null,
  follow: FollowCopy | null = null
) {
  const note = follow
    ? followGatePreviewNote({
        prompt: follow.text,
        button: follow.button,
        dmText,
        publicReply,
      })
    : publicReply
      ? `${dmText}\nÖffentliche Antwort danach: ${publicReply}`
      : dmText;
  await prisma.dmLog.update({
    where: { id: logId },
    data: {
      status: "SIMULATED",
      errorMessage: note,
      ...(publicReply ? { publicReplyText: publicReply } : {}),
    },
  });
}

async function automationsForAccount(instagramId: string, where: Record<string, unknown>) {
  return prisma.automation.findMany({
    where: {
      isActive: true,
      instagramAccount: { instagramId },
      ...where,
    },
    include: {
      workspace: { select: { simulationMode: true } },
      instagramAccount: true,
      trackedLinks: { select: { slug: true, destinationUrl: true }, orderBy: TRACKED_LINK_ORDER },
    },
    orderBy: { createdAt: "asc" },
  }) as Promise<AutomationRow[]>;
}

export async function deliverCommentInline(input: {
  instagramId: string;
  commentId: string;
  commentText: string;
  commenterId: string;
  commenterName?: string;
  mediaId: string;
  originalMediaId?: string;
  commentedAt?: string;
}): Promise<void> {
  const automations = await automationsForAccount(input.instagramId, {
    OR: [
      { postId: input.mediaId },
      ...(input.originalMediaId ? [{ postId: input.originalMediaId }] : []),
      { matchAnyPost: true },
    ],
  });
  for (const automation of automations) {
    if (!isLinkedZernioAccount(automation.instagramAccount)) continue;
    const match = matchCommentAutomation(automation, {
      text: input.commentText,
      mediaId: input.mediaId,
      originalMediaId: input.originalMediaId,
    });
    if (!match.matched) continue;
    if (input.commenterId === input.instagramId) continue;
    await deliverOne({
      automation,
      match,
      commentId: input.commentId,
      commentText: input.commentText,
      commenterId: input.commenterId,
      commenterName: input.commenterName,
      commentedAt: input.commentedAt,
      kind: "comment",
      mediaId: input.mediaId,
    });
  }
}

export async function deliverMessageInline(input: {
  instagramId: string;
  messageId: string;
  messageText: string;
  senderId: string;
}): Promise<void> {
  const automations = await automationsForAccount(input.instagramId, { dmTriggerEnabled: true });
  for (const automation of automations) {
    if (!isLinkedZernioAccount(automation.instagramAccount)) continue;
    const match = matchCommentAutomation(automation, { text: input.messageText });
    if (!match.matched) continue;
    await deliverOne({
      automation,
      match,
      commentId: `dm:${input.messageId}`,
      commentText: input.messageText,
      commenterId: input.senderId,
      commentedAt: undefined,
      kind: "message",
      mediaId: undefined,
    });
  }
}

async function deliverOne(input: {
  automation: AutomationRow;
  match: { matchedKeyword: string | null };
  commentId: string;
  commentText: string;
  commenterId: string;
  commenterName?: string;
  commentedAt?: string;
  kind: "comment" | "message";
  mediaId?: string;
}) {
  const { automation } = input;
  const claimed = await claimLog({
    automation,
    commentId: input.commentId,
    commenterId: input.commenterId,
    commenterName: input.commenterName,
    commentText: input.commentText,
    matchedKeyword: input.match.matchedKeyword,
  });
  if (!claimed) return;
  await continueClaimedDelivery(claimed.id, input);
}

async function continueClaimedDelivery(
  logId: string,
  input: {
    automation: AutomationRow;
    match: { matchedKeyword: string | null };
    commentId: string;
    commentText: string;
    commenterId: string;
    commenterName?: string;
    commentedAt?: string;
    kind: "comment" | "message";
    mediaId?: string;
  }
) {
  const { automation } = input;
  const claimed = { id: logId };

  await rememberContact({
    workspaceId: automation.workspaceId,
    instagramUserId: input.commenterId,
    displayName: input.commenterName,
  });

  const block = await loadSendBlock(prisma as never, {
    workspaceId: automation.workspaceId,
    commenterId: input.commenterId,
    commentText: input.commentText,
    isActive: automation.isActive,
    testMode: automation.testMode,
    cooldownMinutes: automation.cooldownMinutes ?? 0,
    commentedAt: input.commentedAt ? new Date(input.commentedAt) : null,
  });
  if (block && block !== "SKIPPED_PAUSED") {
    await prisma.dmLog.update({
      where: { id: claimed.id },
      data: { status: block, errorMessage: block },
    });
    return;
  }
  if (await hourlyLimitReached(automation.instagramAccountId)) {
    await prisma.dmLog.update({
      where: { id: claimed.id },
      data: { status: "SKIPPED_RATE_LIMIT", errorMessage: "Hourly cap" },
    });
    return;
  }

  const trackedLinks = await ensureTrackedLinksForAutomation({
    workspaceId: automation.workspaceId,
    automationId: automation.id,
    dmMessage: automation.dmMessage,
    existing: automation.trackedLinks,
  });
  const recipientToken = hashRecipientId(input.commenterId);
  const dmText = renderMessageWithTracking({
    message: automation.dmMessage.trim(),
    commenterName: input.commenterName,
    trackedLinks,
    recipientToken,
  });
  const rawReply = input.kind === "comment" ? publicReplyText(automation) : null;
  const reply = rawReply
    ? renderMessageWithTracking({
        message: rawReply,
        commenterName: input.commenterName,
        trackedLinks,
        recipientToken,
      })
    : null;
  if (!dmText) {
    await prisma.dmLog.update({
      where: { id: claimed.id },
      data: { status: "FAILED", errorMessage: "Empty DM" },
    });
    return;
  }
  const followCopy = automation.requireFollow
    ? followPromptCopy(automation, input.commenterName)
    : null;
  if (sendsBlocked(automation.workspace.simulationMode)) {
    if (reply && input.kind === "comment") {
      const reserved = await reservePublicReply(input.commentId, automation.id);
      if (!reserved) {
        await recordSimulation(claimed.id, dmText, null, followCopy);
        return;
      }
    }
    await recordSimulation(claimed.id, dmText, reply, followCopy);
    if (reply) {
      await prisma.automation.update({
        where: { id: automation.id },
        data: { lastPublicReplyText: reply },
      });
    }
    return;
  }

  try {
    const context = await createInstagramContext(automation.instagramAccount, claimed.id);
    // Safety gates above already returned. Ask Zernio only when a real send is allowed.
    const sendPrompt =
      followCopy !== null &&
      zernioFollowPromptRequired(
        await getUserFollowStatus({
          context,
          recipientId: input.commenterId,
        })
      );
    if (sendPrompt && followCopy) {
      if (input.kind === "comment") {
        await sendPrivateReplyWithButton({
          context,
          instagramAccountId: automation.instagramAccount.instagramId,
          commentId: input.commentId,
          text: followCopy.text,
          buttonTitle: followCopy.button,
          payload: `followcheck:${automation.id}`,
          postId: input.mediaId,
        });
      } else {
        await sendDirectMessageWithButton({
          context,
          instagramAccountId: automation.instagramAccount.instagramId,
          userId: input.commenterId,
          text: followCopy.text,
          buttonTitle: followCopy.button,
          payload: `followcheck:${automation.id}`,
        });
      }
    } else if (input.kind === "comment") {
      await sendPrivateReply({
        context,
        instagramAccountId: automation.instagramAccount.instagramId,
        commentId: input.commentId,
        message: dmText,
        postId: input.mediaId,
      });
    } else {
      await sendDirectMessage({
        context,
        instagramAccountId: automation.instagramAccount.instagramId,
        userId: input.commenterId,
        message: dmText,
      });
    }
    await prisma.dmLog.update({
      where: { id: claimed.id },
      data: { status: "SENT", dmSentAt: new Date(), errorMessage: null },
    });
    try {
      await reserveWorkspaceDMSend(automation.workspaceId);
    } catch (error) {
      console.warn(
        "[usage] Verbrauch konnte nicht gezählt werden:",
        error instanceof Error ? error.message : "unbekannt"
      );
    }
  } catch (error) {
    await prisma.dmLog.update({
      where: { id: claimed.id },
      data: {
        status: "FAILED",
        errorMessage: error instanceof Error ? error.message : "Send failed",
      },
    });
    return;
  }

  if (!reply || input.kind !== "comment") return;
  try {
    const reserved = await reservePublicReply(input.commentId, automation.id);
    if (!reserved) return;
    const context = await createInstagramContext(automation.instagramAccount, `${claimed.id}:public`);
    await sendCommentReply({
      context,
      commentId: input.commentId,
      message: reply,
      postId: input.mediaId,
    });
    await prisma.dmLog.update({
      where: { id: claimed.id },
      data: { publicReplySentAt: new Date(), publicReplyText: reply, publicReplyError: null },
    });
    await prisma.automation.update({
      where: { id: automation.id },
      data: { lastPublicReplyText: reply },
    });
  } catch (error) {
    await prisma.dmLog.update({
      where: { id: claimed.id },
      data: {
        publicReplyError: error instanceof Error ? error.message : "Public reply failed",
        publicReplyText: reply,
      },
    });
  }
}

export async function simulateComment(input: {
  workspaceId: string;
  text: string;
  username: string;
}): Promise<PlannedReply | null> {
  const automations = (await prisma.automation.findMany({
    where: { workspaceId: input.workspaceId, isActive: true },
    include: {
      workspace: { select: { simulationMode: true } },
      instagramAccount: true,
      trackedLinks: { select: { slug: true, destinationUrl: true }, orderBy: TRACKED_LINK_ORDER },
    },
    orderBy: { createdAt: "asc" },
  })) as AutomationRow[];
  for (const automation of automations) {
    if (!isLinkedZernioAccount(automation.instagramAccount)) continue;
    const scoped = matchCommentAutomation(automation, { text: input.text });
    if (!scoped.matched) continue;
    const dmText = renderMessageWithTracking({
      message: automation.dmMessage.trim(),
      commenterName: input.username,
      trackedLinks: automation.trackedLinks,
    });
    const rawReply = publicReplyText(automation);
    const reply = rawReply
      ? renderMessageWithTracking({
          message: rawReply,
          commenterName: input.username,
          trackedLinks: automation.trackedLinks,
        })
      : null;
    const follow = automation.requireFollow ? followPromptCopy(automation, input.username) : null;
    await prisma.dmLog.create({
      data: {
        workspaceId: automation.workspaceId,
        automationId: automation.id,
        instagramAccountId: automation.instagramAccountId,
        commenterId: `sim:${input.username}`,
        commenterName: input.username.replace(/^@/, ""),
        commentText: input.text,
        commentId: `sim:${randomUUID()}`,
        matchedKeyword: scoped.matchedKeyword,
        status: "SIMULATED",
        errorMessage: follow
          ? followGatePreviewNote({
              prompt: follow.text,
              button: follow.button,
              dmText,
              publicReply: reply,
            })
          : reply
            ? `${dmText}\nÖffentliche Antwort danach: ${reply}`
            : dmText,
      },
    });
    return {
      automationId: automation.id,
      automationName: automation.name,
      matchedKeyword: scoped.matchedKeyword,
      dmText,
      publicReply: reply,
      requireFollow: Boolean(automation.requireFollow),
      followPrompt: follow?.text ?? null,
      followPromptButton: follow?.button ?? null,
    };
  }
  return null;
}

const GIFT_CLAIM_STALE_MS = 60_000;

function giftAlreadyDelivered(
  log: { status: string; dmDeliveryUnconfirmed: boolean } | null
): boolean {
  return log?.status === "SENT" || log?.dmDeliveryUnconfirmed === true;
}

function tapOperationId(parts: unknown[]): string {
  return createHash("sha256").update(JSON.stringify(parts)).digest("hex");
}

async function claimPostback(id: string): Promise<boolean> {
  try {
    await prisma.postbackDelivery.create({ data: { id } });
    return true;
  } catch (error) {
    if (isUnique(error)) return false;
    throw error;
  }
}

async function recordTapOutcome(input: {
  automation: AutomationRow;
  userId: string;
  commenterName?: string | null;
  status: Exclude<SendBlockReason, "SKIPPED_PAUSED"> | "SIMULATED" | "FAILED" | "SKIPPED_RATE_LIMIT";
  errorMessage: string | null;
}) {
  const commentId = revealCommentId(input.userId);
  const existing = await prisma.dmLog.findUnique({
    where: { automationId_commentId: { automationId: input.automation.id, commentId } },
  });
  if (giftAlreadyDelivered(existing)) return;
  const data = { status: input.status, errorMessage: input.errorMessage };
  if (existing) {
    await prisma.dmLog.update({ where: { id: existing.id }, data });
    return;
  }
  try {
    await prisma.dmLog.create({
      data: {
        workspaceId: input.automation.workspaceId,
        automationId: input.automation.id,
        instagramAccountId: input.automation.instagramAccountId,
        commenterId: input.userId,
        commenterName: input.commenterName ?? null,
        commentText: "(button tap)",
        commentId,
        ...data,
      },
    });
  } catch (error) {
    if (!isUnique(error)) throw error;
  }
}

async function claimGiftSend(input: {
  automation: AutomationRow;
  userId: string;
  commenterName: string | null;
}): Promise<boolean> {
  const commentId = revealCommentId(input.userId);
  const row = {
    workspaceId: input.automation.workspaceId,
    automationId: input.automation.id,
    instagramAccountId: input.automation.instagramAccountId,
    commenterId: input.userId,
    commenterName: input.commenterName,
    commentText: "(button tap)",
    commentId,
  };
  try {
    await prisma.dmLog.create({ data: { ...row, status: "PENDING" } });
    return true;
  } catch (error) {
    if (!isUnique(error)) throw error;
  }
  const existing = await prisma.dmLog.findUnique({
    where: { automationId_commentId: { automationId: input.automation.id, commentId } },
  });
  if (!existing || giftAlreadyDelivered(existing)) return false;
  if (existing.status === "PENDING") {
    const age = Date.now() - new Date(existing.updatedAt).getTime();
    if (!Number.isFinite(age) || age < GIFT_CLAIM_STALE_MS) return false;
  }
  const taken = await prisma.dmLog.updateMany({
    where: {
      id: existing.id,
      status: existing.status,
      dmDeliveryUnconfirmed: false,
    },
    data: { status: "PENDING", errorMessage: null, commenterName: input.commenterName },
  });
  return taken.count === 1;
}

async function resendFollowPrompt(input: {
  automation: AutomationRow;
  context: Awaited<ReturnType<typeof createInstagramContext>>;
  userId: string;
  commenterName: string | null;
  mid?: string;
}) {
  const operationId = input.mid
    ? tapOperationId([
        "follow-prompt",
        input.automation.instagramAccountId,
        input.automation.id,
        input.userId,
        input.mid,
      ])
    : null;
  if (operationId && !(await claimPostback(operationId))) return;
  const copy = followPromptCopy(input.automation, input.commenterName);
  try {
    await sendDirectMessageWithButton({
      context: input.context,
      instagramAccountId: input.automation.instagramAccount.instagramId,
      userId: input.userId,
      text: copy.text,
      buttonTitle: copy.button,
      payload: `followcheck:${input.automation.id}`,
    });
  } catch (error) {
    if (operationId && isConfirmedSendRejection(error)) {
      await prisma.postbackDelivery.delete({ where: { id: operationId } }).catch(() => {});
    }
    if (isDeliveryUnconfirmed(error)) return;
    throw error;
  }
}

async function deliverGiftOnce(input: {
  automation: AutomationRow;
  context: Awaited<ReturnType<typeof createInstagramContext>>;
  userId: string;
  commenterName: string | null;
}) {
  const dmText = renderMessageWithTracking({
    message: input.automation.dmMessage.trim(),
    commenterName: input.commenterName,
    trackedLinks: input.automation.trackedLinks,
  });
  if (!dmText) {
    await recordTapOutcome({
      automation: input.automation,
      userId: input.userId,
      commenterName: input.commenterName,
      status: "FAILED",
      errorMessage: "Empty DM",
    });
    return;
  }
  const claimed = await claimGiftSend({
    automation: input.automation,
    userId: input.userId,
    commenterName: input.commenterName,
  });
  if (!claimed) return;
  const commentId = revealCommentId(input.userId);
  try {
    await sendDirectMessage({
      context: input.context,
      instagramAccountId: input.automation.instagramAccount.instagramId,
      userId: input.userId,
      message: dmText,
    });
    await prisma.dmLog.update({
      where: {
        automationId_commentId: { automationId: input.automation.id, commentId },
      },
      data: {
        status: "SENT",
        dmSentAt: new Date(),
        errorMessage: null,
        dmDeliveryUnconfirmed: false,
        commenterName: input.commenterName,
      },
    });
  } catch (error) {
    const unconfirmed = isDeliveryUnconfirmed(error);
    await prisma.dmLog.update({
      where: {
        automationId_commentId: { automationId: input.automation.id, commentId },
      },
      data: {
        status: "FAILED",
        errorMessage: error instanceof Error ? error.message : "Send failed",
        dmDeliveryUnconfirmed: unconfirmed,
      },
    });
    if (!unconfirmed) throw error;
  }
}

/**
 * A `followcheck:` button tap while no queue worker is running.
 * The gift DM is claimed on `reveal:<userId>` so a second tap cannot send it again.
 */
export async function deliverFollowCheckInline(input: {
  instagramId: string;
  userId: string;
  payload: string;
  mid?: string;
}): Promise<void> {
  const automationId = parseFollowCheckPayload(input.payload);
  if (!automationId) return;
  const automation = (await prisma.automation.findFirst({
    where: {
      id: automationId,
      isActive: true,
      instagramAccount: { instagramId: input.instagramId },
    },
    include: {
      workspace: { select: { simulationMode: true } },
      instagramAccount: true,
      trackedLinks: {
        select: { slug: true, destinationUrl: true },
        orderBy: TRACKED_LINK_ORDER,
      },
    },
  })) as AutomationRow | null;
  if (!automation || !isLinkedZernioAccount(automation.instagramAccount)) return;

  const existingGift = await prisma.dmLog.findUnique({
    where: {
      automationId_commentId: {
        automationId: automation.id,
        commentId: revealCommentId(input.userId),
      },
    },
  });
  if (giftAlreadyDelivered(existingGift)) return;

  const block = await loadSendBlock(prisma as never, {
    workspaceId: automation.workspaceId,
    commenterId: input.userId,
    commentText: "(button tap)",
    isActive: automation.isActive,
    testMode: automation.testMode,
    cooldownMinutes: 0,
    commentedAt: null,
  });
  if (block && block !== "SKIPPED_PAUSED") {
    await recordTapOutcome({
      automation,
      userId: input.userId,
      status: block,
      errorMessage: block,
    });
    return;
  }
  const preview = followPromptCopy(automation, null);
  const dmText = renderMessageWithTracking({
    message: automation.dmMessage.trim(),
    commenterName: null,
    trackedLinks: automation.trackedLinks,
  });
  if (sendsBlocked(automation.workspace.simulationMode)) {
    await recordTapOutcome({
      automation,
      userId: input.userId,
      status: "SIMULATED",
      errorMessage: followGatePreviewNote({
        prompt: preview.text,
        button: preview.button,
        dmText,
        publicReply: null,
      }),
    });
    return;
  }
  if (await hourlyLimitReached(automation.instagramAccountId)) {
    await recordTapOutcome({
      automation,
      userId: input.userId,
      status: "SKIPPED_RATE_LIMIT",
      errorMessage: "Hourly cap",
    });
    return;
  }

  const context = await createInstagramContext(
    automation.instagramAccount,
    input.mid ?? input.payload
  );
  const commenterName = await resolveRecipientName({
    context,
    workspaceId: automation.workspaceId,
    recipientId: input.userId,
  });
  if (automation.requireFollow) {
    const follows = await getUserFollowStatus({
      context,
      recipientId: input.userId,
    });
    if (zernioFollowPromptRequired(follows)) {
      await resendFollowPrompt({
        automation,
        context,
        userId: input.userId,
        commenterName,
        mid: input.mid,
      });
      return;
    }
  }
  await deliverGiftOnce({ automation, context, userId: input.userId, commenterName });
}

/**
 * Retry one FAILED log. Reuses the existing row so (automationId, commentId)
 * stays unique. Never called automatically.
 */
export async function retryFailedInline(input: {
  logId: string;
  workspaceId: string;
}): Promise<{ ok: true; status: string } | { ok: false; error: string; status: number }> {
  const log = await prisma.dmLog.findFirst({
    where: { id: input.logId, workspaceId: input.workspaceId },
    include: {
      automation: {
        include: {
          workspace: { select: { simulationMode: true } },
          instagramAccount: true,
          trackedLinks: { select: { slug: true, destinationUrl: true }, orderBy: TRACKED_LINK_ORDER },
        },
      },
    },
  });
  if (!log) return { ok: false, error: "Eintrag nicht gefunden", status: 404 };
  if (log.status !== "FAILED") {
    return { ok: false, error: "Nur fehlgeschlagene Sendungen können wiederholt werden", status: 409 };
  }
  if (!isLinkedZernioAccount(log.automation.instagramAccount)) {
    return { ok: false, error: "Instagram-Konto ist nicht verknüpft", status: 400 };
  }

  const claimed = await prisma.dmLog.updateMany({
    where: { id: log.id, workspaceId: input.workspaceId, status: "FAILED" },
    data: { status: "PENDING", attempts: { increment: 1 }, errorMessage: null },
  });
  if (claimed.count !== 1) {
    return { ok: false, error: "Wiederholung läuft bereits", status: 409 };
  }

  const kind = log.commentId.startsWith("dm:") ? "message" : "comment";
  await continueClaimedDelivery(log.id, {
    automation: log.automation as AutomationRow,
    match: { matchedKeyword: log.matchedKeyword },
    commentId: log.commentId,
    commentText: log.commentText,
    commenterId: log.commenterId,
    commenterName: log.commenterName ?? undefined,
    commentedAt: log.createdAt.toISOString(),
    kind,
    mediaId: log.automation.postId ?? undefined,
  });

  const updated = await prisma.dmLog.findUnique({
    where: { id: log.id },
    select: { status: true },
  });
  return { ok: true, status: updated?.status ?? "PENDING" };
}
