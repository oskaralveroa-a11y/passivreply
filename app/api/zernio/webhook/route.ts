import { after, NextResponse } from "next/server";
import { processingMode } from "@/lib/processing-mode";
import { prisma } from "@/lib/db/client";
import { normalizeZernioEvent, verifyZernioSignature } from "@/lib/zernio/normalize-event";
import { processInstagramWebhook } from "@/lib/queue/process-webhook";

export const runtime = "nodejs";
export const maxDuration = 60;

const INLINE_TIMEOUT_MS = 25_000;

export async function POST(request: Request) {
  const secret = process.env.ZERNIO_WEBHOOK_SECRET?.trim();
  if (!secret) {
    return NextResponse.json({ error: "Webhook secret is not configured" }, { status: 503 });
  }
  const rawBody = await request.text();
  const signature = request.headers.get("x-zernio-signature");
  if (!verifyZernioSignature({ rawBody, signature, secret })) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }
  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (
    payload &&
    typeof payload === "object" &&
    "test" in payload &&
    (payload as { test?: unknown }).test === true
  ) {
    return NextResponse.json({ success: true, test: true });
  }
  const accountId =
    payload &&
    typeof payload === "object" &&
    "account" in payload &&
    payload.account &&
    typeof payload.account === "object" &&
    "id" in payload.account &&
    typeof payload.account.id === "string"
      ? payload.account.id
      : "";
  if (!accountId) return NextResponse.json({ success: true, ignored: true });
  const account = await prisma.instagramAccount.findFirst({
    where: { provider: "ZERNIO", zernioAccountId: accountId, explicitlyLinked: true },
  });
  // No row means the Zernio account was never linked to a workspace.
  if (!account) return NextResponse.json({ success: true, ignored: true });
  const normalized = normalizeZernioEvent({ payload, account });
  if (!normalized) return NextResponse.json({ success: true, ignored: true });
  const run = () =>
    processInstagramWebhook({
      payload: normalized,
      provider: "ZERNIO",
      workspaceId: account.workspaceId,
    });
  if (processingMode() === "inline") {
    after(() => {
      const timer = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error("inline timeout")), INLINE_TIMEOUT_MS);
      });
      return Promise.race([run(), timer]).catch((error: unknown) => {
        console.error(
          "inline zernio processing failed",
          error instanceof Error ? error.name : "error"
        );
      });
    });
    return NextResponse.json({ success: true });
  }
  try {
    await run();
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Webhook processing failed; retry delivery." }, { status: 500 });
  }
}
