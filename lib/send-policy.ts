/**
 * Decisions that must be true before a private reply is sent.
 * Pure where possible so the acceptance tests do not need Instagram.
 */

import type { KeywordMatchMode } from "@/lib/utils/keyword-matcher";

/** Meta private replies: 7 days after the comment, except Live (not modelled here). */
export const PRIVATE_REPLY_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

/** Whole-word opt-out. Documented in the privacy draft. */
export const OPT_OUT_KEYWORDS = ["stop", "stopp", "abmelden", "unsubscribe"] as const;

export type SendBlockReason =
  | "SKIPPED_KILLSWITCH"
  | "SKIPPED_OPTOUT"
  | "SKIPPED_COOLDOWN"
  | "SKIPPED_WINDOW"
  | "SKIPPED_TEST"
  | "SKIPPED_PAUSED";

export function resolveMatchMode(automation: {
  matchAnyWord?: boolean;
  matchMode?: string | null;
  wholeWordMatch?: boolean;
}): "any" | KeywordMatchMode {
  if (automation.matchAnyWord) return "any";
  if (automation.matchMode === "EXACT") return "exact";
  if (automation.matchMode === "CONTAINS") return "contains";
  if (automation.matchMode === "WHOLE_WORD") return "whole_word";
  return automation.wholeWordMatch === false ? "contains" : "whole_word";
}

export function isOptOutMessage(text: string): boolean {
  const cleaned = text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return false;
  return OPT_OUT_KEYWORDS.some((keyword) => {
    const regex = new RegExp(
      `(?<![\\p{L}\\p{N}])${keyword}(?![\\p{L}\\p{N}])`,
      "iu"
    );
    return regex.test(cleaned);
  });
}

export function commentWindowExpired(
  commentedAt: Date | null,
  now: Date
): boolean {
  if (!commentedAt) return false;
  return now.getTime() - commentedAt.getTime() > PRIVATE_REPLY_WINDOW_MS;
}

export function decideSend(input: {
  isActive: boolean;
  killSwitchOn: boolean;
  optedOut: boolean;
  blocked: boolean;
  optOutMessage: boolean;
  testMode: boolean;
  cooldownMinutes: number;
  lastDmAt: Date | null;
  now: Date;
  commentedAt: Date | null;
}): SendBlockReason | null {
  if (input.killSwitchOn) return "SKIPPED_KILLSWITCH";
  if (!input.isActive) return "SKIPPED_PAUSED";
  if (input.optOutMessage || input.optedOut || input.blocked) return "SKIPPED_OPTOUT";
  if (commentWindowExpired(input.commentedAt, input.now)) return "SKIPPED_WINDOW";
  if (
    input.cooldownMinutes > 0 &&
    input.lastDmAt &&
    input.now.getTime() - input.lastDmAt.getTime() < input.cooldownMinutes * 60_000
  ) {
    return "SKIPPED_COOLDOWN";
  }
  if (input.testMode) return "SKIPPED_TEST";
  return null;
}

type ContactRow = {
  optedOutAt: Date | null;
  blockedAt: Date | null;
};

type GateDb = {
  killSwitch?: {
    findUnique: (args: {
      where: { id: string };
    }) => Promise<{ sendingDisabled: boolean } | null>;
  };
  contact?: {
    findUnique: (args: {
      where: { workspaceId_instagramUserId: { workspaceId: string; instagramUserId: string } };
    }) => Promise<ContactRow | null>;
    upsert: (args: unknown) => Promise<unknown>;
  };
  dmLog?: {
    findFirst: (args: unknown) => Promise<{ dmSentAt: Date | null } | null>;
  };
};

/**
 * Loads kill switch, opt-out and cooldown. A missing delegate means the
 * feature table is not on this Prisma client (unit tests). A kill-switch
 * read that throws fails closed so a database blip cannot keep sending.
 */
export async function loadSendBlock(
  db: GateDb,
  input: {
    workspaceId: string;
    commenterId: string;
    commentText: string;
    isActive: boolean;
    testMode: boolean;
    cooldownMinutes: number;
    commentedAt: Date | null;
    now?: Date;
  }
): Promise<SendBlockReason | null> {
  const now = input.now ?? new Date();
  let killSwitchOn = false;
  if (db.killSwitch?.findUnique) {
    try {
      const row = await db.killSwitch.findUnique({ where: { id: "global" } });
      killSwitchOn = Boolean(row?.sendingDisabled);
    } catch {
      killSwitchOn = true;
    }
  }

  let contact: ContactRow | null = null;
  if (db.contact?.findUnique) {
    contact = await db.contact.findUnique({
      where: {
        workspaceId_instagramUserId: {
          workspaceId: input.workspaceId,
          instagramUserId: input.commenterId,
        },
      },
    });
  }

  let lastDmAt: Date | null = null;
  if (input.cooldownMinutes > 0 && db.dmLog?.findFirst) {
    const recent = await db.dmLog.findFirst({
      where: {
        workspaceId: input.workspaceId,
        commenterId: input.commenterId,
        status: "SENT",
        dmSentAt: { gte: new Date(now.getTime() - input.cooldownMinutes * 60_000) },
      },
      orderBy: { dmSentAt: "desc" },
      select: { dmSentAt: true },
    });
    lastDmAt = recent?.dmSentAt ?? null;
  }

  const optOutMessage = isOptOutMessage(input.commentText);
  if (optOutMessage && db.contact?.upsert) {
    await db.contact.upsert({
      where: {
        workspaceId_instagramUserId: {
          workspaceId: input.workspaceId,
          instagramUserId: input.commenterId,
        },
      },
      create: {
        workspaceId: input.workspaceId,
        instagramUserId: input.commenterId,
        optedOutAt: now,
      },
      update: { optedOutAt: now, lastSeenAt: now },
    });
  }

  return decideSend({
    isActive: input.isActive,
    killSwitchOn,
    optedOut: Boolean(contact?.optedOutAt),
    blocked: Boolean(contact?.blockedAt),
    optOutMessage,
    testMode: input.testMode,
    cooldownMinutes: input.cooldownMinutes,
    lastDmAt,
    now,
    commentedAt: input.commentedAt,
  });
}
