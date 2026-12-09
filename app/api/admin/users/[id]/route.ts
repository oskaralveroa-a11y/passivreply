import { NextResponse } from "next/server";
import { requirePlatformAdmin } from "@/lib/admin/access";
import { deleteUserSchema } from "@/lib/admin/manage-users";
import { removePlatformUser } from "@/lib/admin/delete-platform-user";
import { updatePlatformUser } from "@/lib/admin/update-platform-user";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteProps = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: RouteProps) {
  const access = await requirePlatformAdmin();
  if (!access.ok) {
    return NextResponse.json(
      { success: false, error: access.status === 401 ? "Unauthorized" : "Forbidden" },
      { status: access.status }
    );
  }
  const { id } = await params;
  const result = await updatePlatformUser({
    actorUserId: access.userId,
    targetUserId: id,
    body: await request.json().catch(() => null),
  });
  if (!result.ok) {
    return NextResponse.json({ success: false, error: result.error }, { status: result.status });
  }
  return NextResponse.json({ success: true });
}

export async function DELETE(request: Request, { params }: RouteProps) {
  const access = await requirePlatformAdmin();
  if (!access.ok) {
    return NextResponse.json(
      { success: false, error: access.status === 401 ? "Unauthorized" : "Forbidden" },
      { status: access.status }
    );
  }
  const parsed = deleteUserSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: "Eingabe ungültig." }, { status: 400 });
  }
  const { id } = await params;
  const result = await removePlatformUser({
    actorUserId: access.userId,
    targetUserId: id,
    confirmEmail: parsed.data.confirmEmail,
    force: Boolean(parsed.data.force),
  });
  if (!result.ok) {
    return NextResponse.json(
      { success: false, error: result.error, orphans: result.orphans ?? [] },
      { status: result.status }
    );
  }
  return NextResponse.json({ success: true, data: result });
}
