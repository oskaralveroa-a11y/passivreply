import { prisma } from "@/lib/db/client";

/** Instagram comment text limit used by the Graph API. */
export const PUBLIC_REPLY_LIMIT = 2200;
export const PUBLIC_REPLY_MAX_VARIANTS = 10;

export const PUBLIC_REPLY_SUGGESTIONS = [
  "Schau in deine DMs 📩",
  "Ist unterwegs zu dir ✨",
  "Liegt in deinen Nachrichten",
  "Ich hab dir geschrieben",
  "Der Link ist in den DMs",
  "Schau kurz in den Posteingang",
  "Die Antwort ist bei dir",
  "Geschickt, schau in die DMs",
  "Du findest es in den Nachrichten",
  "Ich hab es dir privat geschickt",
] as const;

export function normalizePublicReplyList(messages: string[]): string[] {
  return messages.map((line) => line.trim()).filter(Boolean).slice(0, PUBLIC_REPLY_MAX_VARIANTS);
}

/** Picks one variant and skips the text used for the previous comment on this campaign. */
export function pickPublicReply(
  variants: string[],
  previous: string | null | undefined,
  random: () => number = Math.random
): string | null {
  const pool = normalizePublicReplyList(variants).map((line) => line.slice(0, PUBLIC_REPLY_LIMIT));
  if (pool.length === 0) return null;
  const choices = previous && pool.length > 1 ? pool.filter((line) => line !== previous) : pool;
  const usable = choices.length > 0 ? choices : pool;
  const index = Math.min(usable.length - 1, Math.max(0, Math.floor(random() * usable.length)));
  return usable[index] ?? null;
}

function isUnique(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && (error as { code?: string }).code === "P2002";
}

/** One public reply per Instagram comment, across campaigns. */
export async function reservePublicReply(commentId: string, automationId: string): Promise<boolean> {
  try {
    await prisma.publicReplyClaim.create({ data: { commentId, automationId } });
    return true;
  } catch (error) {
    if (isUnique(error)) return false;
    throw error;
  }
}
