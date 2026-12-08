import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db/client", () => ({
  prisma: {
    zernioConnection: { findUnique: vi.fn() },
    instagramAccount: { findFirst: vi.fn(), findMany: vi.fn() },
  },
}));
vi.mock("@/lib/queue/process-webhook", () => ({
  processInstagramWebhook: vi.fn(),
}));
vi.mock("@/lib/zernio/client", () => ({
  zernioRequest: vi.fn(),
}));

import { prisma } from "@/lib/db/client";
import { createInstagramContext } from "@/lib/instagram/context";
import { processInstagramWebhook } from "@/lib/queue/process-webhook";
import { zernioRequest } from "@/lib/zernio/client";
import { linkedAccountWrite, parseInstagramAccounts } from "@/lib/zernio/platform-accounts";
import { pollZernioComments } from "@/lib/zernio/poll-comments";
import { POST } from "@/app/api/zernio/webhook/route";

const account = {
  id: "row",
  workspaceId: "ws",
  instagramId: "ig1",
  username: "passivstrategie",
  zernioAccountId: "za1",
  provider: "ZERNIO" as const,
};

describe("Zernio platform mode", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.INSTAGRAM_PROVIDER;
    delete process.env.ZERNIO_API_KEY;
    delete process.env.ZERNIO_WEBHOOK_SECRET;
  });

  it("keeps the Meta credential lookup unless the provider is zernio", async () => {
    vi.mocked(prisma.zernioConnection.findUnique).mockResolvedValue({ apiKey: "stored" } as never);
    await expect(
      createInstagramContext({
        provider: "ZERNIO",
        metaLogin: "INSTAGRAM",
        workspaceId: "ws",
        zernioAccountId: "za1",
        instagramId: "ig1",
        accessToken: "",
      })
    ).rejects.toThrow();
    expect(prisma.zernioConnection.findUnique).toHaveBeenCalled();
  });

  it("uses the environment key and stores no Instagram token", async () => {
    process.env.INSTAGRAM_PROVIDER = "zernio";
    process.env.ZERNIO_API_KEY = "env-key";
    await expect(
      createInstagramContext({
        provider: "ZERNIO",
        metaLogin: "INSTAGRAM",
        workspaceId: "ws",
        zernioAccountId: "za1",
        instagramId: "ig1",
        accessToken: "not-a-token",
      })
    ).resolves.toMatchObject({ provider: "ZERNIO", apiKey: "env-key", accountId: "za1" });
    expect(prisma.zernioConnection.findUnique).not.toHaveBeenCalled();
    const listed = parseInstagramAccounts({
      accounts: [{ _id: "za1", platform: "instagram", username: "@passivstrategie", platformUserId: "ig1", picture: "https://cdn.example/a.jpg" }],
    });
    expect(linkedAccountWrite(listed[0]).accessToken).toBe("");
    expect(linkedAccountWrite(listed[0]).explicitlyLinked).toBe(true);
    expect(linkedAccountWrite(listed[0]).profilePictureUrl).toBe("https://cdn.example/a.jpg");
  });

  it("rejects a webhook with a bad signature and enqueues a valid comment", async () => {
    process.env.ZERNIO_WEBHOOK_SECRET = "secret";
    const rawBody = JSON.stringify({
      id: "evt1",
      event: "comment.received",
      timestamp: "2026-12-08T12:00:00.000Z",
      account: { id: "za1", platform: "instagram" },
      comment: { id: "c1", platformPostId: "post1", text: "START", author: { id: "person", username: "reader" } },
    });
    const bad = await POST(new Request("https://preview.example/api/zernio/webhook", {
      method: "POST",
      body: rawBody,
      headers: { "x-zernio-signature": "ab" },
    }));
    expect(bad.status).toBe(401);
    expect(processInstagramWebhook).not.toHaveBeenCalled();

    vi.mocked(prisma.instagramAccount.findFirst).mockResolvedValue(account as never);
    const signature = createHmac("sha256", "secret").update(rawBody).digest("hex");
    const ok = await POST(new Request("https://preview.example/api/zernio/webhook", {
      method: "POST",
      body: rawBody,
      headers: { "x-zernio-signature": signature },
    }));
    expect(ok.status).toBe(200);
    expect(processInstagramWebhook).toHaveBeenCalledWith(expect.objectContaining({
      provider: "ZERNIO",
      workspaceId: "ws",
    }));
  });

  it("polls comments into the queue and does not call a send endpoint", async () => {
    process.env.INSTAGRAM_PROVIDER = "zernio";
    process.env.ZERNIO_API_KEY = "env-key";
    vi.mocked(prisma.instagramAccount.findMany).mockResolvedValue([account] as never);
    vi.mocked(zernioRequest)
      .mockResolvedValueOnce({ data: [{ id: "post1", platform: "instagram" }] })
      .mockResolvedValueOnce({ comments: [{ id: "c1", text: "START", createdAt: "2026-12-08T12:00:00.000Z", author: { id: "person" } }] });
    await expect(pollZernioComments()).resolves.toEqual({ scanned: 1, enqueued: 1 });
    expect(zernioRequest).not.toHaveBeenCalledWith(expect.objectContaining({
      path: expect.stringContaining("private-reply"),
    }));
    expect(processInstagramWebhook).toHaveBeenCalledWith(expect.objectContaining({ source: "POLLING" }));
  });
});
