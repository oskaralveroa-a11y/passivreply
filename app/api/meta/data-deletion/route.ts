import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { getBaseUrl } from "@/lib/env";
import { newConfirmationCode, parseMetaSignedRequest } from "@/lib/meta/data-deletion";

export const runtime = "nodejs";

/**
 * Meta Data Deletion Request callback.
 * https://developers.facebook.com/docs/development/create-an-app/app-dashboard/data-deletion-callback
 *
 * POST body: application/x-www-form-urlencoded signed_request
 * Response: { url, confirmation_code }
 */
export async function POST(request: NextRequest) {
  const form = await request.formData().catch(() => null);
  const signed = form?.get("signed_request");
  if (typeof signed !== "string" || !signed.includes(".")) {
    return NextResponse.json({ error: "signed_request required" }, { status: 400 });
  }

  const secrets = [process.env.INSTAGRAM_APP_SECRET, process.env.FACEBOOK_APP_SECRET].filter(
    (value): value is string => Boolean(value)
  );
  if (secrets.length === 0) {
    return NextResponse.json({ error: "App secret is not configured" }, { status: 500 });
  }

  const payload = parseMetaSignedRequest(signed, secrets);
  if (!payload?.user_id) {
    return NextResponse.json({ error: "Invalid signed request" }, { status: 401 });
  }

  const confirmationCode = newConfirmationCode();
  const userId = payload.user_id;

  const accounts = await prisma.instagramAccount.findMany({
    where: { instagramId: userId },
    select: { id: true, workspaceId: true },
  });

  await prisma.$transaction(async (tx) => {
    if (accounts.length > 0) {
      await tx.instagramAccount.deleteMany({ where: { instagramId: userId } });
      await tx.contact.deleteMany({
        where: {
          instagramUserId: userId,
          workspaceId: { in: accounts.map((account) => account.workspaceId) },
        },
      });
    }
    await tx.dataDeletionRequest.create({
      data: {
        confirmationCode,
        providerUserId: userId,
        status: "COMPLETED",
        completedAt: new Date(),
        detail:
          accounts.length > 0
            ? "Connected Instagram account, its campaigns and matching contacts were deleted. Backups, if any, follow the operator retention window (proposed: 30 days for raw events)."
            : "No matching Instagram account was stored. Nothing further to delete.",
      },
    });
    await tx.auditLog.create({
      data: {
        action: "meta.data_deletion",
        targetType: "instagram_user",
        targetId: userId,
        metadata: { accounts: accounts.length, confirmationCode },
      },
    });
  });

  const url = `${getBaseUrl()}/data-deletion?code=${encodeURIComponent(confirmationCode)}`;
  return NextResponse.json({ url, confirmation_code: confirmationCode });
}
