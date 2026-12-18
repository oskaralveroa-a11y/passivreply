import { FIELD_SUGGESTIONS } from "@/lib/campaigns/field-suggestions";
import { renderMessageWithoutLink } from "@/lib/tracking/message";

/** First editor suggestion. A blank campaign uses this Swiss text, not the worker's English default. */
export const FOLLOW_PROMPT_FALLBACK = FIELD_SUGGESTIONS.followMessage[0].text;
export const FOLLOW_BUTTON_FALLBACK = FIELD_SUGGESTIONS.followButton[0].text;

export type FollowCopy = { text: string; button: string };

/**
 * Zernio follow check used by inline delivery.
 *
 * `getUserFollowStatus` calls
 * `GET /accounts/{accountId}/follow-status/{recipientId}?refresh=true`
 * and reads `isFollower`. Only a definite `false` sends the follow prompt.
 * `true` and `null` (unverifiable, or the request failed) deliver `dmMessage`.
 * That is the queue worker's rule for Zernio comments and for a `followcheck:`
 * tap. Meta's worker is fail-closed on a first comment (`null` prompts); inline
 * delivery only runs for a linked Zernio account.
 *
 * The queue worker then waits 20s and 40s, because Instagram can still report
 * a brand-new follow as `false`. A Vercel Hobby function must not block for
 * that. A tap checks once. A still-false result sends the prompt again, and
 * the next tap checks again.
 */
export function zernioFollowPromptRequired(follows: boolean | null): boolean {
  return follows === false;
}

export function followPromptCopy(
  automation: {
    followPromptMessage?: string | null;
    followPromptButtonLabel?: string | null;
  },
  commenterName?: string | null
): FollowCopy {
  const name = commenterName?.replace(/^@/, "").trim() || "du";
  return {
    text: renderMessageWithoutLink({
      message: automation.followPromptMessage?.trim() || FOLLOW_PROMPT_FALLBACK,
      commenterName: name,
    }),
    button: (automation.followPromptButtonLabel?.trim() || FOLLOW_BUTTON_FALLBACK).slice(0, 20),
  };
}

/** `followcheck:<automationId>` and the opening-DM form `followcheck:<automationId>:open`. */
export function parseFollowCheckPayload(payload: string): string | null {
  if (!payload.startsWith("followcheck:")) return null;
  const automationId = payload.slice("followcheck:".length).split(":")[0]?.trim() ?? "";
  return automationId || null;
}

/** One gift DM per person per campaign. The same key the queue worker uses. */
export function revealCommentId(userId: string): string {
  return `reveal:${userId}`;
}

export function followGatePreviewNote(input: {
  prompt: string;
  button: string;
  dmText: string;
  publicReply: string | null;
}): string {
  const body = `Zuerst folgen, dann die Nachricht. Aufforderung: ${input.prompt} Schaltfläche: ${input.button}. Nach dem Follow oder bei unklarem Status: ${input.dmText}`;
  return input.publicReply ? `${body}\nÖffentliche Antwort danach: ${input.publicReply}` : body;
}

export function describePlannedReply(planned: {
  automationName: string;
  dmText: string;
  publicReply: string | null;
  requireFollow?: boolean;
  followPrompt?: string | null;
  followPromptButton?: string | null;
}): string {
  const reply = planned.publicReply ? ` Öffentliche Antwort: ${planned.publicReply}` : "";
  if (planned.requireFollow) {
    return `Kampagne «${planned.automationName}». Zuerst folgen, dann die Nachricht. Aufforderung: ${planned.followPrompt} Schaltfläche: ${planned.followPromptButton}. Nach dem Follow oder bei unklarem Status: ${planned.dmText}${reply}`;
  }
  return `Kampagne «${planned.automationName}». Direktnachricht: ${planned.dmText}${reply}`;
}
