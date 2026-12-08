import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { getBaseUrl, instagramProviderMode, zernioApiKeyFromEnv } from "@/lib/env";
import { canManageWorkspace, getCurrentWorkspaceContext } from "@/lib/workspace-access";
import { linkedAccountWrite, listZernioInstagramAccounts, unlinkAccountPatch } from "@/lib/zernio/platform-accounts";

export const runtime = "nodejs";

export async function GET() {
  const context = await getCurrentWorkspaceContext();
  if (!context) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  const mode = instagramProviderMode();
  if (mode !== "zernio") {
    return NextResponse.json({ success: true, data: { mode, accounts: [], webhookUrl: null } });
  }
  const apiKey = zernioApiKeyFromEnv();
  if (!apiKey) {
    return NextResponse.json({
      success: true,
      data: { mode, accounts: [], webhookUrl: null, error: "ZERNIO_API_KEY fehlt" },
    });
  }
  const remote = await listZernioInstagramAccounts(apiKey);
  const linked = await prisma.instagramAccount.findMany({
    where: { workspaceId: context.workspaceId, provider: "ZERNIO" },
    select: { zernioAccountId: true, explicitlyLinked: true },
  });
  const linkedIds = new Set(
    linked.filter((row) => row.explicitlyLinked).map((row) => row.zernioAccountId)
  );
  return NextResponse.json({
    success: true,
    data: {
      mode,
      webhookUrl: new URL("/api/zernio/webhook", getBaseUrl()).toString(),
      accounts: remote.map((account) => ({ ...account, linked: linkedIds.has(account.id) })),
    },
  });
}

export async function POST(request: Request) {
  const context = await getCurrentWorkspaceContext();
  if (!context) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  if (!canManageWorkspace(context.role)) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }
  if (instagramProviderMode() !== "zernio") {
    return NextResponse.json({ success: false, error: "Instagram provider is meta" }, { status: 409 });
  }
  const apiKey = zernioApiKeyFromEnv();
  if (!apiKey) return NextResponse.json({ success: false, error: "ZERNIO_API_KEY fehlt" }, { status: 503 });
  const body = await request.json().catch(() => null);
  const accountId = typeof body?.accountId === "string" ? body.accountId : "";
  const remote = (await listZernioInstagramAccounts(apiKey)).find((account) => account.id === accountId);
  if (!remote) return NextResponse.json({ success: false, error: "Account not found" }, { status: 404 });
  const taken = await prisma.instagramAccount.findUnique({ where: { instagramId: remote.instagramId } });
  if (taken && (taken.workspaceId !== context.workspaceId || taken.provider !== "ZERNIO")) {
    return NextResponse.json({ success: false, error: "Account is already connected another way" }, { status: 409 });
  }
  const data = linkedAccountWrite(remote);
  const saved = taken
    ? await prisma.instagramAccount.update({ where: { id: taken.id }, data })
    : await prisma.instagramAccount.create({ data: { ...data, workspaceId: context.workspaceId } });
  if (saved.accessToken !== "") {
    return NextResponse.json({ success: false, error: "Refusing to store a token" }, { status: 500 });
  }
  return NextResponse.json({
    success: true,
    data: { id: saved.id, username: saved.username, zernioAccountId: saved.zernioAccountId },
  });
}

export async function DELETE(request: Request) {
  const context = await getCurrentWorkspaceContext();
  if (!context) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  if (!canManageWorkspace(context.role)) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  const accountId = typeof body?.accountId === "string" ? body.accountId : "";
  if (!accountId) return NextResponse.json({ success: false, error: "Invalid account" }, { status: 400 });
  const updated = await prisma.instagramAccount.updateMany({
    where: {
      workspaceId: context.workspaceId,
      provider: "ZERNIO",
      zernioAccountId: accountId,
    },
    data: unlinkAccountPatch(),
  });
  return NextResponse.json({ success: true, data: { unlinked: updated.count } });
}
