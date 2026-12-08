import { zernioApiKeyFromEnv, instagramProviderMode } from "@/lib/env";
import { prisma } from "@/lib/db/client";
import { processInstagramWebhook } from "@/lib/queue/process-webhook";
import { zernioRequest } from "@/lib/zernio/client";
import { normalizeZernioEvent } from "@/lib/zernio/normalize-event";

type RemoteComment = {
  id?: string;
  text?: string;
  message?: string;
  createdAt?: string;
  createdTime?: string;
  from?: { id?: string; username?: string };
  author?: { id?: string; username?: string; isOwnAccount?: boolean };
};

function commentsOf(payload: unknown): RemoteComment[] {
  if (!payload || typeof payload !== "object") return [];
  const record = payload as { comments?: RemoteComment[]; data?: RemoteComment[] };
  return record.comments ?? record.data ?? [];
}

function postsOf(payload: unknown): Array<{ id?: string; platform?: string }> {
  if (!payload || typeof payload !== "object") return [];
  const record = payload as { data?: Array<{ id?: string; platform?: string }>; posts?: Array<{ id?: string; platform?: string }> };
  return record.data ?? record.posts ?? [];
}

/** Reads recent comments and enqueues them. It does not send a message. */
export async function pollZernioComments(): Promise<{ scanned: number; enqueued: number }> {
  if (instagramProviderMode() !== "zernio") return { scanned: 0, enqueued: 0 };
  const apiKey = zernioApiKeyFromEnv();
  if (!apiKey) return { scanned: 0, enqueued: 0 };
  const accounts = await prisma.instagramAccount.findMany({
    where: { provider: "ZERNIO", zernioAccountId: { not: null }, explicitlyLinked: true },
  });
  let scanned = 0;
  let enqueued = 0;
  for (const account of accounts) {
    if (!account.zernioAccountId) continue;
    const listed = await zernioRequest<unknown>({
      apiKey,
      path: `/inbox/comments?accountId=${encodeURIComponent(account.zernioAccountId)}&limit=10&sortBy=date&sortOrder=desc`,
    });
    for (const post of postsOf(listed)) {
      if (!post.id || (post.platform && post.platform !== "instagram")) continue;
      const thread = await zernioRequest<unknown>({
        apiKey,
        path: `/inbox/comments/${encodeURIComponent(post.id)}?accountId=${encodeURIComponent(account.zernioAccountId)}&limit=20`,
      });
      for (const comment of commentsOf(thread)) {
        if (!comment.id) continue;
        scanned += 1;
        const author = comment.author ?? comment.from;
        if (!author?.id) continue;
        const timestamp = comment.createdAt ?? comment.createdTime ?? new Date(0).toISOString();
        const normalized = normalizeZernioEvent({
          account,
          payload: {
            id: `poll:${comment.id}`,
            event: "comment.received",
            timestamp,
            account: { id: account.zernioAccountId, platform: "instagram" },
            comment: {
              id: comment.id,
              platformPostId: post.id,
              text: comment.text ?? comment.message ?? "",
              author,
            },
          },
        });
        if (!normalized) continue;
        await processInstagramWebhook({
          payload: normalized,
          provider: "ZERNIO",
          workspaceId: account.workspaceId,
          source: "POLLING",
        });
        enqueued += 1;
      }
    }
  }
  return { scanned, enqueued };
}
