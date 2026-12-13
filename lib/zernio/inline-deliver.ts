import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/db/client";
import {
  createInstagramContext,
  sendCommentReply,
  sendDirectMessage,
  sendPrivateReply,
} from "@/lib/instagram/provider";
import { isLinkedZernioAccount } from "@/lib/instagram-accounts";
import { pickPublicReply, reservePublicReply } from "@/lib/campaigns/public-reply";
import { hourlyDmCap, sendsBlocked } from "@/lib/processing-mode";
import { loadSendBlock, resolveMatchMode } from "@/lib/send-policy";
import { matchKeywords } from "@/lib/utils/keyword-matcher";
import { renderMessageWithTracking } from "@/lib/tracking/message";
import { TRACKED_LINK_ORDER } from "@/lib/tracking/link-order";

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

async function recordSimulation(logId: string, dmText: string, publicReply: string | null) {
  const note = publicReply ? `${dmText}\nÖffentliche Antwort danach: ${publicReply}` : dmText;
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

  const dmText = renderMessageWithTracking({
    message: automation.dmMessage.trim(),
    commenterName: input.commenterName,
    trackedLinks: automation.trackedLinks,
  });
  const rawReply = input.kind === "comment" ? publicReplyText(automation) : null;
  const reply = rawReply
    ? renderMessageWithTracking({
        message: rawReply,
        commenterName: input.commenterName,
        trackedLinks: automation.trackedLinks,
      })
    : null;
  if (!dmText) {
    await prisma.dmLog.update({
      where: { id: claimed.id },
      data: { status: "FAILED", errorMessage: "Empty DM" },
    });
    return;
  }
  if (sendsBlocked(automation.workspace.simulationMode)) {
    if (reply && input.kind === "comment") {
      const reserved = await reservePublicReply(input.commentId, automation.id);
      if (!reserved) {
        await recordSimulation(claimed.id, dmText, null);
        return;
      }
    }
    await recordSimulation(claimed.id, dmText, reply);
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
    if (input.kind === "comment") {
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
        errorMessage: reply ? `${dmText}\nÖffentliche Antwort danach: ${reply}` : dmText,
      },
    });
    return {
      automationId: automation.id,
      automationName: automation.name,
      matchedKeyword: scoped.matchedKeyword,
      dmText,
      publicReply: reply,
    };
  }
  return null;
}
