import { NextRequest, NextResponse } from "next/server";
import { pollZernioComments } from "@/lib/zernio/poll-comments";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET || process.env.NEXTAUTH_SECRET;
  if (request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }
  const result = await pollZernioComments();
  return NextResponse.json({ success: true, data: result });
}
